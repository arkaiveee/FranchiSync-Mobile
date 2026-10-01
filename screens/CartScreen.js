import React, { useEffect, useState, useRef } from "react";
import {
  View, Text, Image, StyleSheet, ScrollView,
  TouchableOpacity, Platform,
  Animated, Easing, StatusBar, Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Defs, Pattern, Circle, Rect } from "react-native-svg";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import NotificationBell from './NotificationBell';

const CART_KEY = "@cart_orders";

// ─── Fonts ────────────────────────────────────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

// ─── Palette — same light, flat, green-tinted look as the Dashboard ──────────
const T = {
  green900: '#1f4310', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833',
  green200: '#bfe3a0', green100: '#dcefc9', green50: '#f1f8e8',
  action: '#4b8a26',
  activeBg: '#EAF3DC', activeBorder: '#a9d07a',
  white: '#FFFFFF',
  page: '#F6F9F2',
  chip: '#F3F6F0',
  border: 'rgba(44,92,22,0.13)',
  border2: 'rgba(44,92,22,0.22)',
  ink: '#141c16',
  muted: '#6b7768',
  mutedLt: '#9aa596',
  red: '#E53935', redBg: '#FFF5F5', redBorder: '#FFCDD2',
};

// ─── Small building blocks ────────────────────────────────────────────────────
function IconChip({ name, color = T.ink, bg = T.chip, size = 34 }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size * 0.3,
        backgroundColor: bg, borderWidth: 1, borderColor: `${color}30`,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

// Green bar + icon + title — same card heading as the Dashboard
function SectionHead({ icon, title, sub, right }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
      <View style={s.headBar} />
      {icon ? <Ionicons name={icon} size={17} color={T.action} style={{ marginRight: 7 }} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={s.headTitle}>{title}</Text>
        {sub ? <Text style={s.headSub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

function Checkbox({ on, size = 22 }) {
  return (
    <View style={{
      width: size, height: size, borderRadius: 7, borderWidth: 1.5,
      borderColor: on ? T.action : T.border2,
      backgroundColor: on ? T.action : T.white,
      alignItems: 'center', justifyContent: 'center',
    }}>
      {on && <Ionicons name="checkmark" size={size * 0.62} color={T.white} />}
    </View>
  );
}

// ── CartItem ──────────────────────────────────────────────────────────────────
function CartItem({ item, onRemove, onQty, selected, onToggle }) {
  const op = useRef(new Animated.Value(0)).current;
  const tx = useRef(new Animated.Value(20)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(tx, { toValue: 0, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity: op, transform: [{ translateX: tx }] }}>
      <TouchableOpacity activeOpacity={0.85} onPress={onToggle}>
        <View style={[s.cartItem, selected && s.cartItemOn]}>
          <View style={{ justifyContent: 'center' }}>
            <Checkbox on={selected} />
          </View>

          <View style={s.itemThumb}>
            {item.image_url
              ? <Image source={{ uri: item.image_url }} style={{ width: '100%', height: '100%', borderRadius: 11 }} resizeMode="contain" />
              : <Ionicons name="cube-outline" size={20} color={T.action} />}
          </View>

          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.itemName} numberOfLines={2}>{item.name}</Text>
                <Text style={s.itemUnit}>Unit: {item.unit}</Text>
              </View>
              <TouchableOpacity style={s.deleteBtn} onPress={(e) => { e.stopPropagation?.(); onRemove(item.id); }}>
                <Ionicons name="trash-outline" size={14} color={T.red} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={s.itemPrice}>₱ {Number(item.price || 0).toFixed(2)}</Text>
                <Text style={s.lineTotal}>Line: ₱ {(Number(item.price || 0) * item.quantity).toFixed(2)}</Text>
              </View>
              <View style={s.stepper}>
                <TouchableOpacity style={s.stepBtn} onPress={(e) => { e.stopPropagation?.(); onQty(item.id, -1); }}>
                  <Ionicons name="remove" size={15} color={T.green800} />
                </TouchableOpacity>
                <Text style={s.qtyVal}>{item.quantity}</Text>
                <TouchableOpacity style={s.stepBtn} onPress={(e) => { e.stopPropagation?.(); onQty(item.id, 1); }}>
                  <Ionicons name="add" size={15} color={T.green800} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function CartScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState({});

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // Smooth entrance for content — presentation only
  const bodyAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(bodyAnim, {
      toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, []);

  useEffect(() => {
    const loadCart = async () => {
      try {
        const saved = await AsyncStorage.getItem(CART_KEY);
        setItems(saved ? JSON.parse(saved) : []);
      } catch (e) {
        console.log("Failed to load cart:", e);
      }
    };
    const unsubscribe = navigation.addListener("focus", loadCart);
    loadCart();
    return unsubscribe;
  }, [navigation]);

  const saveCart = async (updated) => {
    setItems(updated);
    try {
      await AsyncStorage.setItem(CART_KEY, JSON.stringify(updated));
    } catch (e) {
      console.log("Failed to save cart:", e);
    }
  };

  const updateQuantity = (id, delta) => {
    const updated = items.map((item) =>
      item.id === id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item
    );
    saveCart(updated);
  };

  const removeItem = (id) => {
    const updated = items.filter((item) => item.id !== id);
    setSelected(prev => { const n = { ...prev }; delete n[id]; return n; });
    saveCart(updated);
  };

  const toggleSelect = (id) => {
    setSelected(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const allSelected = items.length > 0 && items.every(i => selected[i.id]);
  const toggleAll = () => {
    if (allSelected) setSelected({});
    else setSelected(Object.fromEntries(items.map(i => [i.id, true])));
  };

  const selectedItems = items.filter(i => selected[i.id]);
  const total = selectedItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0
  );

  if (!fontsLoaded) return null;

  const topPad = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 12;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Faint dot grid behind everything, same as the Dashboard */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <Circle cx="1.5" cy="1.5" r="1" fill="rgba(44,92,22,0.07)" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dots)" />
      </Svg>

      {/* ── TOP BAR ── */}
      <View style={[s.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity style={s.sqBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
          <Ionicons name="chevron-back" size={18} color={T.ink} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={s.pageTitle}>My Cart</Text>
          <Text style={s.pageSub}>
            {items.length} {items.length === 1 ? 'item' : 'items'} in your basket
          </Text>
        </View>

        {/* Dark chip keeps NotificationBell's white icon readable on the white bar */}
        <View style={s.bellWrap}>
          <NotificationBell />
        </View>
      </View>

      {/* ── ITEMS ── */}
      <Animated.View
        style={{
          flex: 1,
          opacity: bodyAnim,
          transform: [{ translateY: bodyAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 24 }}
        >
          {items.length > 0 && (
            <View style={s.callout}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="pulse" size={16} color={T.action} />
                <Text style={s.calloutTitle}>Pick what to check out</Text>
              </View>
              <Text style={s.calloutBody}>
                Tick the items you want to order now. Anything unticked stays in your basket.
              </Text>
            </View>
          )}

          <View style={{ marginTop: items.length > 0 ? 18 : 0 }}>
            <SectionHead
              icon="basket-outline"
              title="Order basket"
              sub={selectedItems.length > 0 ? `${selectedItems.length} selected` : 'Nothing selected yet'}
              right={
                items.length > 0 ? (
                  <TouchableOpacity onPress={toggleAll} style={s.selectAll} activeOpacity={0.8}>
                    <Checkbox on={allSelected} size={18} />
                    <Text style={s.selectAllTxt}>Select all</Text>
                  </TouchableOpacity>
                ) : null
              }
            />
          </View>

          {items.length === 0 ? (
            <View style={s.emptyBox}>
              <IconChip name="cart-outline" size={52} color={T.mutedLt} />
              <Text style={s.emptyTitle}>Basket is empty</Text>
              <Text style={s.emptySub}>Add items from the Franchise Supply Store.</Text>
            </View>
          ) : (
            items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onRemove={removeItem}
                onQty={updateQuantity}
                selected={!!selected[item.id]}
                onToggle={() => toggleSelect(item.id)}
              />
            ))
          )}
        </ScrollView>
      </Animated.View>

      {/* ── BOTTOM SUMMARY ── */}
      <View style={s.bottomBar}>
        <View style={s.totalRow}>
          <View>
            <Text style={s.totalLabel}>Total</Text>
            <Text style={s.totalSub}>
              {selectedItems.length > 0
                ? `${selectedItems.length} item${selectedItems.length !== 1 ? 's' : ''} selected`
                : 'No items selected'}
            </Text>
          </View>
          <Text style={s.totalAmt}>₱ {total.toFixed(2)}</Text>
        </View>

        <TouchableOpacity
          style={[s.checkoutBtn, selectedItems.length === 0 && { opacity: 0.4 }]}
          activeOpacity={0.88}
          disabled={selectedItems.length === 0}
          onPress={() => navigation.navigate("Checkout", { total, items: selectedItems })}
        >
          <Ionicons name="checkmark-circle-outline" size={18} color={T.white} style={{ marginRight: 8 }} />
          <Text style={s.checkoutTxt}>
            Check Out{selectedItems.length > 0 ? ` (${selectedItems.length})` : ""}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.page },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 18, paddingBottom: 12,
    backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border,
  },
  sqBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.white,
    borderWidth: 1, borderColor: T.border2, alignItems: 'center', justifyContent: 'center',
  },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -.5, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },
  bellWrap: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.green800,
    alignItems: 'center', justifyContent: 'center', overflow: 'visible',
  },

  // Headings
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },
  selectAll: {
    flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: T.white,
    borderRadius: 10, borderWidth: 1, borderColor: T.border2, paddingHorizontal: 10, paddingVertical: 6,
  },
  selectAllTxt: { fontSize: 11.5, color: T.ink, fontFamily: BOLD },

  callout: {
    backgroundColor: T.white, borderRadius: 14, borderWidth: 1, borderColor: T.border,
    borderLeftWidth: 4, borderLeftColor: T.action, paddingVertical: 13, paddingHorizontal: 14,
  },
  calloutTitle: { flex: 1, fontSize: 13.5, color: T.ink, fontFamily: BOLD },
  calloutBody: { fontSize: 11.5, color: T.muted, marginTop: 5, lineHeight: 17, fontFamily: MONO },

  // Cart item
  cartItem: {
    flexDirection: 'row', backgroundColor: T.white, borderRadius: 14,
    padding: 12, marginBottom: 10, borderWidth: 1, borderColor: T.border, gap: 11,
  },
  cartItemOn: { borderColor: T.activeBorder, backgroundColor: '#F8FCF3' },
  itemThumb: {
    width: 48, height: 48, borderRadius: 13, backgroundColor: T.green50,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: T.green100,
  },
  itemName: { fontSize: 13.5, color: T.ink, lineHeight: 18, fontFamily: BOLD },
  itemUnit: { fontSize: 10.5, color: T.muted, fontFamily: MONO, marginTop: 2 },
  itemPrice: { fontSize: 15, color: T.ink, letterSpacing: -.3, fontFamily: BOLD },
  lineTotal: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },
  deleteBtn: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: T.redBg,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: T.redBorder,
  },
  stepper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: T.chip,
    borderRadius: 12, borderWidth: 1, borderColor: T.border, padding: 3,
  },
  stepBtn: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: T.white,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: T.border2,
  },
  qtyVal: { fontSize: 14, color: T.ink, marginHorizontal: 12, fontFamily: BOLD },

  // Empty
  emptyBox: {
    alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 6,
    backgroundColor: T.white, borderRadius: 14, borderWidth: 1, borderColor: T.border,
  },
  emptyTitle: { fontSize: 15, color: T.ink, marginTop: 8, fontFamily: BOLD },
  emptySub: { fontSize: 12, color: T.muted, textAlign: 'center', lineHeight: 18, fontFamily: MONO },

  // Bottom bar
  bottomBar: {
    backgroundColor: T.white, paddingHorizontal: 18, paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    borderTopWidth: 1, borderTopColor: T.border,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  totalLabel: { fontSize: 13, color: T.ink, fontFamily: BOLD },
  totalSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },
  totalAmt: { fontSize: 24, color: T.ink, letterSpacing: -.6, fontFamily: BOLD },
  checkoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.action, borderRadius: 14, paddingVertical: 15,
  },
  checkoutTxt: { color: T.white, fontSize: 14, fontFamily: BOLD },
});