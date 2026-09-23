import React, { useEffect, useState, useRef } from "react";
import {
  View, Text, Image, StyleSheet, ScrollView,
  TouchableOpacity, Platform,
  Animated, Easing, StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Path } from "react-native-svg";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import NotificationBell from './NotificationBell';

const { width } = require("react-native").Dimensions.get("window");
const CART_KEY = "@cart_orders";

// ─── Fonts (aligned with Shop / Login / Splash) ───────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

// ─── Brand palette (aligned with Shop / Login / Splash — cream + green + gold) ─
const T = {
  green900: '#2c5c16', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833', green400: '#7fc94f',
  green200: '#bfe3a0', green100: '#dcefc9', green50:  '#f1f8e8',
  teal800:  '#a9822c', teal700:  '#c0983a', teal600:  '#d4a63c',
  teal200:  '#eedaab', teal100:  '#f6ecd2', teal50:   '#fbf3df',
  yellow: '#d4a63c', yellowBg: '#fbf3df',
  gold: '#d4a63c',   goldBg:   '#fbf3df',
  white:    '#FFFFFF',
  bg:       '#FFFFFF', border:   'rgba(44,92,22,0.14)',
  ink:      '#2c5c16', textDark: '#2c5c16',
  muted:    'rgba(44,92,22,0.62)', mutedLt:  'rgba(44,92,22,0.38)',
};

function WaveLayer() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(a1, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true })).start();
    Animated.loop(Animated.timing(a2, { toValue: 1, duration: 5200, easing: Easing.linear, useNativeDriver: true })).start();
  }, []);
  const tx1 = a1.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const tx2 = a2.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const W = width * 3, H = 60;
  const mkW = (yB, amp) =>
    `M0,${yB} ` +
    Array.from({ length: 12 }, (_, i) => {
      const x0 = (i / 12) * W, x1 = ((i + 0.5) / 12) * W, x2 = ((i + 1) / 12) * W;
      return `C${x0 + W / 24},${yB - amp} ${x1 - W / 24},${yB + amp} ${x2},${yB}`;
    }).join(" ") + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow: "hidden", height: H, position: "absolute", left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx1 }] }}>
        <Svg width={W} height={H}><Path d={mkW(24, 10)} fill="rgba(255,255,255,0.20)" /></Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx2 }] }}>
        <Svg width={W} height={H}><Path d={mkW(32, 7)} fill="rgba(255,255,255,0.12)" /></Svg>
      </Animated.View>
    </View>
  );
}

function Pollen({ x, delay, dur }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(a, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const ty = a.interpolate({ inputRange: [0, 1], outputRange: [0, -80] });
  const op = a.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.5, 0.2, 0] });
  const sc = a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1, 0.2] });
  return (
    <Animated.View style={{
      position: "absolute", left: x, bottom: 16,
      width: 5, height: 5, borderRadius: 2.5,
      backgroundColor: "rgba(255,255,255,0.6)",
      transform: [{ translateY: ty }, { scale: sc }], opacity: op,
    }} />
  );
}

// ── CartItem — restyled with Shop's card/border/shadow treatment ──────────────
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
        <View style={[s.cartItem, selected && { borderColor: T.teal600, borderWidth: 2 }]}>
          {/* Checkbox */}
          <View style={{ justifyContent: "center", paddingRight: 4 }}>
            <View style={{
              width: 22, height: 22, borderRadius: 6,
              borderWidth: 2,
              borderColor: selected ? T.teal600 : T.border,
              backgroundColor: selected ? T.teal600 : T.white,
              alignItems: "center", justifyContent: "center",
            }}>
              {selected && <Ionicons name="checkmark" size={13} color={T.white} />}
            </View>
          </View>

          {/* Icon thumb */}
          <View style={s.itemThumb}>
            {item.image_url
              ? <Image source={{ uri: item.image_url }} style={{ width: '100%', height: '100%', borderRadius: 14 }} resizeMode="contain" />
              : <Ionicons name="cube-outline" size={22} color={T.green600} />
            }
          </View>

          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.itemName}>{item.name}</Text>
                <Text style={s.itemUnit}>Unit: {item.unit}</Text>
              </View>
              <TouchableOpacity style={s.deleteBtn} onPress={(e) => { e.stopPropagation?.(); onRemove(item.id); }}>
                <Ionicons name="trash-outline" size={14} color="#E53935" />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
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

  // Smooth entrance for header — presentation only, matches Shop's stagger
  const headerAnim = useRef(new Animated.Value(0)).current;
  const bodyAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.stagger(90, [
      Animated.timing(headerAnim, {
        toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(bodyAnim, {
        toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
    ]).start();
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

  const headerTopPad = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 14;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ══════════════════════════════
          GRADIENT HEADER — flush with the very top edge, matches Shop
      ══════════════════════════════ */}
      <Animated.View
        style={{
          opacity: headerAnim,
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
        }}
      >
        <LinearGradient
          colors={['#2c5c16', '#3b791e', '#509820']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[s.header, { paddingTop: headerTopPad }]}
        >
          <WaveLayer />
          {[28, 75, 130, 188, 248, 305].map((x, i) => (
            <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
          ))}
          <View style={s.headerTop}>
            <TouchableOpacity style={s.iconBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={17} color={T.white} />
            </TouchableOpacity>
            <View>
              <Text style={s.eyebrow}>IFRANCHISE</Text>
              <Text style={s.headerTitle}>My Cart</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
  <View style={s.countChip}>
    <Text style={s.countTxt}>{items.length} {items.length === 1 ? 'item' : 'items'}</Text>
  </View>
  <NotificationBell />
</View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════════════════════════
          ITEMS
      ══════════════════════════════ */}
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
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 20 }}
        >
          {/* Section label + Select All */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <LinearGradient colors={[T.green700, T.teal600]} style={{ width: 4, height: 14, borderRadius: 2 }} />
              <Text style={s.sectionLabel}>Order Basket</Text>
            </View>
            {items.length > 0 && (
              <TouchableOpacity onPress={toggleAll} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{
                  width: 20, height: 20, borderRadius: 5,
                  borderWidth: 2,
                  borderColor: allSelected ? T.teal600 : T.border,
                  backgroundColor: allSelected ? T.teal600 : T.white,
                  alignItems: "center", justifyContent: "center",
                }}>
                  {allSelected && <Ionicons name="checkmark" size={12} color={T.white} />}
                </View>
                <Text style={s.selectAllTxt}>Select All</Text>
              </TouchableOpacity>
            )}
          </View>

          {items.length === 0 ? (
            <View style={s.emptyBox}>
              <View style={s.emptyIcon}>
                <Ionicons name="cart-outline" size={28} color={T.mutedLt} />
              </View>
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

      {/* ══════════════════════════════
          BOTTOM SUMMARY
      ══════════════════════════════ */}
      <View style={s.bottomCard}>
        <LinearGradient
          colors={[T.green800, T.teal600]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ height: 3, borderRadius: 2, marginBottom: 18 }}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <LinearGradient colors={[T.green700, T.teal600]} style={{ width: 4, height: 14, borderRadius: 2 }} />
          <Text style={s.sectionLabel}>Order Summary</Text>
        </View>
        <View style={s.totalRow}>
          <Text style={s.totalLabel}>
            Total{selectedItems.length > 0 ? ` (${selectedItems.length} item${selectedItems.length !== 1 ? "s" : ""})` : ""}
          </Text>
          <Text style={s.totalAmt}>₱ {total.toFixed(2)}</Text>
        </View>

        <TouchableOpacity
          style={[s.checkoutBtn, selectedItems.length === 0 && { opacity: 0.4 }]}
          activeOpacity={0.88}
          disabled={selectedItems.length === 0}
          onPress={() => navigation.navigate("Checkout", { total, items: selectedItems })}
        >
          <LinearGradient
            colors={[T.green800, T.teal600]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={s.checkoutGrad}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color={T.white} style={{ marginRight: 8 }} />
            <Text style={s.checkoutTxt}>
              Check Out{selectedItems.length > 0 ? ` (${selectedItems.length})` : ""}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },

  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  eyebrow: { fontSize: 9, color: "rgba(255,255,255,0.65)", letterSpacing: 2.2, fontFamily: BOLD },
  headerTitle: { fontSize: 20, color: T.white, letterSpacing: -0.4, marginTop: 3, fontFamily: BOLD },

  iconBtn: {
    width: 36, height: 36, borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.25)",
  },
  countChip: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6,
    borderWidth: 1, borderColor: "rgba(255,255,255,0.3)",
  },
  countTxt: { fontSize: 9, color: T.yellow, letterSpacing: 1.2, fontFamily: BOLD },

  sectionLabel: { fontSize: 11, color: T.textDark, letterSpacing: 0.6, textTransform: "uppercase", fontFamily: BOLD },
  selectAllTxt: { fontSize: 11, color: T.muted, fontFamily: BOLD },

  cartItem: {
    flexDirection: "row", backgroundColor: T.white, borderRadius: 16,
    padding: 14, marginBottom: 12, borderWidth: 1, borderColor: T.border,
    shadowColor: T.green800, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06, shadowRadius: 7, elevation: 3, gap: 12,
  },
  itemThumb: {
    width: 52, height: 52, borderRadius: 14, backgroundColor: T.green50,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: T.green100,
  },
  itemName: { fontSize: 14, color: T.ink, letterSpacing: -0.2, fontFamily: BOLD },
  itemUnit: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },
  itemPrice: { fontSize: 15, color: T.green800, fontFamily: BOLD },
  lineTotal: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },
  deleteBtn: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: "#FFF5F5",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#FFCDD2",
  },
  stepper: {
    flexDirection: "row", alignItems: "center", backgroundColor: T.green50,
    borderRadius: 13, borderWidth: 1, borderColor: T.green100, padding: 4,
  },
  stepBtn: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: T.white,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: T.border,
  },
  qtyVal: { fontSize: 15, color: T.green800, marginHorizontal: 14, fontFamily: BOLD },

  emptyBox: { alignItems: "center", paddingVertical: 52 },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: T.green50,
    alignItems: "center", justifyContent: "center", marginBottom: 16,
    borderWidth: 1, borderColor: T.green100,
  },
  emptyTitle: { fontSize: 16, color: T.textDark, marginBottom: 6, fontFamily: BOLD },
  emptySub: { fontSize: 13, color: T.muted, textAlign: "center", lineHeight: 20, fontFamily: MONO },

  bottomCard: {
    backgroundColor: T.white, paddingHorizontal: 22, paddingTop: 4,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    shadowColor: T.green800, shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 8,
  },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  totalLabel: { fontSize: 12, color: T.muted, fontFamily: MONO, textTransform: "uppercase", letterSpacing: 0.6 },
  totalAmt: { fontSize: 26, color: T.green800, letterSpacing: -0.5, fontFamily: BOLD },

  checkoutBtn: { borderRadius: 15, overflow: "hidden" },
  checkoutGrad: { paddingVertical: 16, alignItems: "center", flexDirection: "row", justifyContent: "center" },
  checkoutTxt: { color: T.white, fontSize: 14, letterSpacing: 0.3, fontFamily: BOLD },
});