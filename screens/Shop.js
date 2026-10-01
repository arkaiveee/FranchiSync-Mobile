import React, { useState, useEffect, useRef } from 'react';
import { apiFetch } from "../api/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Dimensions,
  FlatList,
  StatusBar,
  Modal,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, Pattern, Circle, Rect } from 'react-native-svg';
import { useDrawer } from '../components/DrawerContext';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

const { width, height } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const GRID_GAP = 10;
const CARD_WIDTH = (width - 36 - GRID_GAP) / COLUMN_COUNT;

// ─── Fonts ────────────────────────────────────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

const SORT_OPTIONS = [
  { key: 'default', label: 'Default' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'name_asc', label: 'Name A-Z' },
  { key: 'stock_asc', label: 'Stock: Low to High' },
  { key: 'stock_desc', label: 'Stock: High to Low' }, // ← add this
];

// ─── Palette — same light, flat, green-tinted look as the Dashboard ──────────
const T = {
  green900: '#1f4310', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833',
  green200: '#bfe3a0', green100: '#dcefc9', green50: '#f1f8e8',
  action: '#4b8a26',
  activeBg: '#EAF3DC', activeBorder: '#a9d07a',
  teal700: '#c0983a', teal600: '#d4a63c', teal50: '#fbf3df',
  white: '#FFFFFF',
  page: '#F6F9F2',
  chip: '#F3F6F0',
  border: 'rgba(44,92,22,0.13)',
  border2: 'rgba(44,92,22,0.22)',
  ink: '#141c16',
  gray: '#6b7768',
  grayLt: '#9aa596',
  red: '#c0392b', redBg: '#fdf1f0',
  orange: '#d97706', orangeBg: '#fff7ed',
};

// ─── Category → icon mapping ──────────────────────────────────────────────────
// Assumes items may carry a `category` field (e.g. "beverage", "utensils").
// Falls back to matching keywords in the item name when no category is set,
// so this keeps working even if the API doesn't send a category field.
const CATEGORY_ICON_RULES = [
  { test: /beverage|drink|juice|soda|coffee|tea\b|water|syrup/, icon: 'cafe-outline' },
  { test: /utensil|spoon|fork|knife|cutlery|tong|ladle/, icon: 'restaurant-outline' },
  { test: /cup|tumbler|glass|mug|straw/, icon: 'cafe-outline' },
  { test: /plate|tray|bowl|container|box|packaging|bag|wrap|foil/, icon: 'cube-outline' },
  { test: /napkin|tissue|paper\b/, icon: 'newspaper-outline' },
  { test: /clean|soap|sanitiz|detergent|alcohol|disinfect/, icon: 'sparkles-outline' },
  { test: /uniform|apron|shirt|cap|glove/, icon: 'shirt-outline' },
  { test: /equipment|machine|fryer|oven|grill|mixer|blender/, icon: 'construct-outline' },
  { test: /meat|chicken|beef|pork|fish|seafood/, icon: 'nutrition-outline' },
  { test: /vegetable|fruit|produce/, icon: 'leaf-outline' },
  { test: /sauce|condiment|seasoning|spice/, icon: 'flask-outline' },
  { test: /bread|bun|pastry|dough/, icon: 'restaurant-outline' },
];

function getFifoMethod(brand, perishable) {
  const isPharma = (brand || "").toLowerCase().includes("ipharma");
  if (isPharma || perishable) {
    return { method: "FEFO", label: "Earliest expiry used first" };
  }
  return { method: "FIFO", label: "Oldest received batch used first" };
}

function sortBatchesByMethod(batches, brand, perishable) {
  const { method } = getFifoMethod(brand, perishable);
  return [...batches].sort((a, b) => {
    if (method === "FEFO") {
      const da = a.exp_date ? new Date(a.exp_date).getTime() : Infinity;
      const db = b.exp_date ? new Date(b.exp_date).getTime() : Infinity;
      return da - db;
    }
    const da = new Date(a.supply_date || a.mfg_date || a.created_at || 0).getTime();
    const db = new Date(b.supply_date || b.mfg_date || b.created_at || 0).getTime();
    return da - db;
  });
}

function fmtBatchDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getCategoryIcon(item) {
  const source = `${item?.category || ''} ${item?.name || ''}`.toLowerCase();
  for (const rule of CATEGORY_ICON_RULES) {
    if (rule.test.test(source)) return rule.icon;
  }
  return 'pricetag-outline';
}

// Stock state helpers (same rules the cards used before)
const stockState = (item) => {
  const hasStockInfo = item.stock !== null && item.stock !== undefined;
  const isOut = hasStockInfo && item.stock <= 0;
  const isLow = hasStockInfo && !isOut && item.stock < item.min_stock;
  return { hasStockInfo, isOut, isLow };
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
function SectionHead({ icon, title, sub }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
      <View style={styles.headBar} />
      {icon ? <Ionicons name={icon} size={17} color={T.action} style={{ marginRight: 7 }} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.headTitle}>{title}</Text>
        {sub ? <Text style={styles.headSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

// ─── Product card ─────────────────────────────────────────────────────────────
function ProductCard({ item, onPress }) {
  const icon = getCategoryIcon(item);
  const { hasStockInfo, isOut, isLow } = stockState(item);
  const pct = hasStockInfo && item.min_stock > 0
    ? Math.min(100, Math.round((item.stock / (item.min_stock * 2)) * 100))
    : hasStockInfo && item.stock > 0 ? 100 : 0;
  const statusColor = isOut ? T.red : isLow ? T.orange : T.green600;

  return (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.card,
      pressed && styles.cardPressed,
    ]}
  >
    <View style={styles.cardTop}>
      <IconChip name={icon} size={32} color={T.action} bg={T.green50} />
      {(isLow || isOut) && (
        <View style={[styles.statusPill, { backgroundColor: isOut ? T.redBg : T.orangeBg }]}>
          <Text style={[styles.statusPillTxt, { color: statusColor }]}>
            {isOut ? 'Out of stock' : 'Reorder soon'}
          </Text>
        </View>
      )}
    </View>

    <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
    <Text style={styles.cardBrand} numberOfLines={1}>{item.brand ? item.brand : 'No brand'}</Text>
    <Text style={styles.cardPrice}>
  ₱ {Number(item.price || 0).toFixed(2)}
  {item.unit ? <Text style={styles.cardUnit}> / {item.unit}</Text> : null}
</Text>

    {hasStockInfo && (
      <View style={{ marginTop: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.stockLbl}>Stock</Text>
          <Text style={[styles.stockVal, { color: statusColor }]}>
  {item.stock}{item.unit ? ` ${item.unit}` : ''}
</Text>
        </View>
        <View style={styles.track}>
          <View style={{ width: `${pct}%`, height: '100%', backgroundColor: statusColor, borderRadius: 3 }} />
        </View>
      </View>
    )}

    <View style={styles.orderBtn}>
      <Text style={styles.orderBtnTxt}>Order now</Text>
      <Ionicons name="chevron-forward" size={12} color={T.action} />
    </View>
  </Pressable>
);
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Shop({ navigation, route }) {
  const { openDrawer } = useDrawer();
  const [inventory, setInventory] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [orders, setOrders] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [tempQty, setTempQty] = useState(1);
  const [batchInfo, setBatchInfo] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [brand, setBrand] = useState("");
const [branch, setBranch] = useState("");
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('default');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortAnchor, setSortAnchor] = useState({ y: 0, h: 0 });
  const [stockFilter, setStockFilter] = useState('all'); // all | low | out
  const [unreadCount, setUnreadCount] = useState(0);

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

  const CART_KEY = "@cart_orders";

  useFocusEffect(
    React.useCallback(() => {
      const loadUnread = async () => {
        try {
          const userId = await AsyncStorage.getItem('userId');
          if (!userId) return;
          const notifs = await apiFetch(`/notifications?userId=${userId}`, { method: 'GET' });
          if (Array.isArray(notifs)) {
            setUnreadCount(notifs.filter(n => !n.is_read).length);
          }
        } catch (e) {
          console.log('loadUnread error:', e);
        }
      };
      loadUnread();
    }, [])
  );

  useFocusEffect(
    React.useCallback(() => {
      const loadCart = async () => {
        try {
          const saved = await AsyncStorage.getItem(CART_KEY);
          if (saved) setOrders(JSON.parse(saved));
        } catch (e) {
          console.log("Failed to load cart:", e);
        }
      };
      loadCart();
    }, [])
  );

  useFocusEffect(
    React.useCallback(() => {
      const loadProducts = async () => {
        try {
          setLoadingProducts(true);
          const userStr = await AsyncStorage.getItem("@user");
          const user = userStr ? JSON.parse(userStr) : null;
          const userBrand = user?.brand || "";
          setBrand(userBrand);
          const userBranchName = user?.branch || "";
setBranch(userBranchName);

          if (!userBrand) {
            console.log("No brand on cached user — refusing to load shop items");
            setInventory([]);
            return;
          }

          const res = await fetch(
            `${API_BASE_URL}/shop-items?brand=${encodeURIComponent(userBrand)}&shop=${encodeURIComponent(userBranchName)}`,
          );
          const data = await res.json();

          if (!res.ok || !Array.isArray(data)) {
            console.log("shop-items error:", data?.error || data);
            setInventory([]);
            return;
          }

          const ingRes = await fetch(
            `${API_BASE_URL}/ingredients?brand=${encodeURIComponent(userBrand)}&branch=${encodeURIComponent(userBranchName)}`,
          );
          const ingredients = await ingRes.json();

          const stockByName = {};
          if (Array.isArray(ingredients)) {
            ingredients.forEach((ing) => {
              const key = (ing.name || "").trim().toLowerCase();
              stockByName[key] = {
                stock: Number(ing.stock || 0),
                min_stock: Number(ing.min_stock || 0),
                branchIngredientId: ing.id,
                perishable: !!ing.perishable,
              };
            });
          }

          const merged = data.map((item) => {
            const key = (item.name || "").trim().toLowerCase();
            const branchInfo = stockByName[key];
            return {
              ...item,
              stock: branchInfo?.stock ?? null,
              min_stock: branchInfo?.min_stock ?? null,
              branchIngredientId: branchInfo?.branchIngredientId ?? null,
              perishable: branchInfo?.perishable ?? false,
            };
          });

          const unmatched = data.filter(
            (item) => !stockByName[(item.name || "").trim().toLowerCase()],
          );
          console.log(
            "Unmatched shop items (no stock found in Casimiro):",
            unmatched.map((i) => i.name),
          );
          console.log("Casimiro ingredient names available:", Object.keys(stockByName));

          const branchCarries = merged.filter((item) => item.stock !== null);
          setInventory(branchCarries);
        } catch (e) {
          console.log("loadProducts error:", e);
          setInventory([]);
        } finally {
          setLoadingProducts(false);
        }
      };
      loadProducts();
    }, [])
  );

  const handleAdd = async () => {
    const updatedOrders = (() => {
      const existing = orders.find(o => o.id === selectedItem.id);
      if (existing) {
        return orders.map(o =>
          o.id === selectedItem.id ? { ...o, quantity: o.quantity + tempQty } : o
        );
      } else {
        return [...orders, { ...selectedItem, quantity: tempQty }];
      }
    })();
    setOrders(updatedOrders);
    try {
      await AsyncStorage.setItem(CART_KEY, JSON.stringify(updatedOrders));
    } catch (e) {
      console.log("Failed to save cart:", e);
    }
    setSelectedItem(null);
  };

  useEffect(() => {
    if (!selectedItem?.branchIngredientId) {
      setBatchInfo(null);
      return;
    }
    let cancelled = false;
    setBatchLoading(true);
    fetch(`${API_BASE_URL}/ingredient-batches?ingredient_id=${selectedItem.branchIngredientId}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const activeBatches = Array.isArray(d) ? d.filter((b) => Number(b.stock) > 0) : [];
        const { method, label } = getFifoMethod(selectedItem.brand, selectedItem.perishable);
        const sorted = sortBatchesByMethod(activeBatches, selectedItem.brand, selectedItem.perishable);
        setBatchInfo({ method, label, totalBatches: sorted.length, next: sorted[0] || null });
        setBatchLoading(false);
      })
      .catch(() => {
        if (!cancelled) setBatchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedItem?.branchIngredientId]);

  useEffect(() => {
    const targetName = route?.params?.openItemName;
    if (!targetName || inventory.length === 0) return;

    const match = inventory.find(
      (item) =>
        (item.name || "").trim().toLowerCase() ===
        targetName.trim().toLowerCase()
    );

    if (match) {
      setSelectedItem(match);
      setTempQty(1);
    }

    navigation.setParams({ openItemName: undefined });
  }, [route?.params?.openItemName, inventory]);

  const renderProduct = ({ item }) => (
    <ProductCard item={item} onPress={() => { setSelectedItem(item); setTempQty(1); }} />
  );

  const visibleInventory = inventory.filter(item => item.is_visible !== false);
  const lowCount = visibleInventory.filter(i => stockState(i).isLow).length;
  const outCount = visibleInventory.filter(i => stockState(i).isOut).length;

  const filteredInventory = visibleInventory
    .filter(item => item.name?.toLowerCase().includes(searchQuery.toLowerCase()))
    .filter(item => {
      if (stockFilter === 'low') return stockState(item).isLow;
      if (stockFilter === 'out') return stockState(item).isOut;
      return true;
    })
    .sort((a, b) => {
  if (sortOption === 'price_asc') return Number(a.price || 0) - Number(b.price || 0);
  if (sortOption === 'price_desc') return Number(b.price || 0) - Number(a.price || 0);
  if (sortOption === 'stock_asc') {
  const aStock = a.stock ?? Infinity;
  const bStock = b.stock ?? Infinity;
  return aStock - bStock;
}
if (sortOption === 'stock_desc') {             
  const aStock = a.stock ?? -Infinity;
  const bStock = b.stock ?? -Infinity;
  return bStock - aStock;
}
  if (sortOption === "name_asc" || sortOption === "default")
    return (a.name || "").localeCompare(b.name || "");
  return 0;
});

  const currentSortLabel = SORT_OPTIONS.find(o => o.key === sortOption)?.label || 'Default';

  if (!fontsLoaded) return null;

  const topPad = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 12;

  const filterTabs = [
    { key: 'all', label: 'All items', value: visibleInventory.length, color: T.action },
    { key: 'low', label: 'Reorder soon', value: lowCount, color: T.orange },
    { key: 'out', label: 'Out of stock', value: outCount, color: T.red },
  ];

  const modalStock = selectedItem?.stock;
  const modalStockColor =
    modalStock <= 0 ? T.red : modalStock < selectedItem?.min_stock ? T.orange : T.green700;
  const subtotal = Number(selectedItem?.price || 0) * tempQty;

  return (
    <View style={styles.root}>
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
      <View style={[styles.topBar, { paddingTop: topPad }]}>
       <TouchableOpacity
  onPress={openDrawer}
  activeOpacity={0.6}
  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
  style={{ paddingVertical: 4, paddingRight: 4 }}
>
  <Ionicons name="menu" size={26} color={T.ink} />
</TouchableOpacity>

       <View style={{ flex: 1, marginHorizontal: 12 }}>
  <Text style={styles.pageTitle} numberOfLines={1}>{brand || 'Franchise Supply Store'}</Text>
  <Text style={styles.pageSub} numberOfLines={1}>{branch || 'Branch'}</Text>
</View>

        

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
  <TouchableOpacity
    style={styles.sqBtn}
    onPress={() => navigation.navigate("Cart", { CART_KEY })}
    activeOpacity={0.8}
  >
    <Ionicons name="cart-outline" size={17} color={T.ink} />
    {orders.length > 0 && (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{orders.length}</Text>
      </View>
    )}
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.bellWrap}
    onPress={() => navigation.navigate('Notifications')}
    activeOpacity={0.8}
  >
    <Ionicons name="notifications-outline" size={17} color={T.white} />
    {unreadCount > 0 && (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
      </View>
    )}
  </TouchableOpacity>
</View>
      </View>

      {/* ── SEARCH + SORT ── */}
      <View
        style={styles.searchRow}
        onLayout={(e) => setSortAnchor({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
      >
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={15} color={T.grayLt} style={{ marginRight: 8 }} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search items..."
            placeholderTextColor={T.grayLt}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={15} color={T.grayLt} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          onPress={() => setSortMenuOpen(prev => !prev)}
          activeOpacity={0.8}
          style={[styles.sortBtn, sortOption !== 'default' && { borderColor: T.action }]}
        >
          <Ionicons name="swap-vertical-outline" size={15} color={T.action} />
          <Ionicons name={sortMenuOpen ? 'chevron-up' : 'chevron-down'} size={13} color={T.grayLt} />
        </TouchableOpacity>
      </View>

      {/* ── CONTENT ── */}
      <Animated.View
        style={{
          flex: 1,
          opacity: bodyAnim,
          transform: [{ translateY: bodyAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }}
      >
        {loadingProducts ? (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <ActivityIndicator size="large" color={T.action} />
            <Text style={{ fontSize: 12, color: T.gray, marginTop: 10, fontFamily: MONO }}>Loading items…</Text>
          </View>
        ) : (
          <FlatList
            data={filteredInventory}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id.toString()}
            numColumns={COLUMN_COUNT}
            columnWrapperStyle={{ gap: GRID_GAP, paddingHorizontal: 18 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 110 }}
            ListHeaderComponent={
              <View style={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: 4 }}>
                {/* Stock summary — tap a tile to filter the grid */}
                <View style={styles.strip}>
                  {filterTabs.map((t, i) => {
                    const on = stockFilter === t.key;
                    return (
                      <React.Fragment key={t.key}>
                        <Pressable
                          onPress={() => setStockFilter(t.key)}
                          style={[styles.stripItem, on && styles.stripItemOn]}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                            <View style={[styles.dot, { backgroundColor: t.color }]} />
                            <Text style={[styles.stripLbl, on && { color: T.green800 }]} numberOfLines={1}>{t.label}</Text>
                          </View>
                          <Text style={styles.stripVal}>{t.value}</Text>
                        </Pressable>
                        {i < filterTabs.length - 1 && <View style={styles.vDiv} />}
                      </React.Fragment>
                    );
                  })}
                </View>

                <View style={{ marginTop: 18 }}>
                  <SectionHead
                    icon="storefront-outline"
                    title="Available items"
                    sub={`${filteredInventory.length} item${filteredInventory.length !== 1 ? 's' : ''} · sorted by ${currentSortLabel.toLowerCase()}`}
                  />
                </View>
              </View>
            }
            ListEmptyComponent={
              <View style={{ paddingHorizontal: 18 }}>
                <View style={styles.emptyCard}>
                  <IconChip name="cube-outline" size={48} color={T.grayLt} />
                  <Text style={styles.emptyTitle}>No items found</Text>
                  <Text style={styles.emptySub}>
                    {searchQuery || stockFilter !== 'all'
                      ? 'Try a different search or clear the stock filter.'
                      : 'Items your branch carries will show up here.'}
                  </Text>
                </View>
              </View>
            }
          />
        )}
      </Animated.View>

      {/* Sort dropdown overlay — renders above the product grid */}
      {sortMenuOpen && (
        <>
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={() => setSortMenuOpen(false)}
          />
          <View style={[styles.sortMenu, { top: sortAnchor.y + sortAnchor.h - 6 }]}>
            {SORT_OPTIONS.map((opt, i) => {
              const on = sortOption === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => { setSortOption(opt.key); setSortMenuOpen(false); }}
                  style={[
                    styles.sortItem,
                    i > 0 && { borderTopWidth: 1, borderTopColor: T.green50 },
                    on && { backgroundColor: T.green50 },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontFamily: on ? BOLD : MONO, color: on ? T.green800 : T.gray }}>
                    {opt.label}
                  </Text>
                  {on && <Ionicons name="checkmark" size={14} color={T.action} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}

      {/* ── PRODUCT DETAIL SHEET ── */}
      <Modal
        visible={!!selectedItem}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.grabber} />

            <TouchableOpacity style={styles.closeModal} onPress={() => setSelectedItem(null)}>
              <View style={styles.closeBtn}>
                <Ionicons name="close" size={15} color={T.gray} />
              </View>
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Product name + price */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <IconChip name={getCategoryIcon(selectedItem)} size={40} color={T.action} bg={T.green50} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalName}>{selectedItem?.name}</Text>
                    <Text style={styles.modalUnit}>{selectedItem?.unit}</Text>
                  </View>
                </View>
                <View style={styles.priceBadge}>
                  <Text style={styles.priceBadgeTxt}>₱ {Number(selectedItem?.price || 0).toFixed(2)}</Text>
                </View>
              </View>

              {selectedItem?.stock !== null && selectedItem?.stock !== undefined && (
                <View style={styles.stockBox}>
                  <Text style={styles.stockBoxLbl}>Stock on hand</Text>
                  <Text style={[styles.stockBoxVal, { color: modalStockColor }]}>
  {selectedItem.stock}{selectedItem.unit ? ` ${selectedItem.unit}` : ''}
</Text>
                </View>
              )}

              {selectedItem?.branchIngredientId && (
                <View style={styles.guideBox}>
                  {batchLoading ? (
                    <Text style={styles.guideText}>Loading batch info…</Text>
                  ) : batchInfo?.next ? (
                    <>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                        <Ionicons name="layers-outline" size={15} color={T.action} />
                        <Text style={styles.guideTitle}>
                          {batchInfo.method} queue · {batchInfo.totalBatches} active batch
                          {batchInfo.totalBatches === 1 ? "" : "es"}
                        </Text>
                      </View>
                      <Text style={styles.guideText}>
                        Next batch arrived {fmtBatchDate(batchInfo.next.supply_date)}
                        {batchInfo.next.exp_date ? ` · expires ${fmtBatchDate(batchInfo.next.exp_date)}` : ""}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.guideText}>No batch records for this branch yet.</Text>
                  )}
                </View>
              )}

              {/* Qty stepper */}
              <View style={styles.counterRow}>
                <Text style={styles.qtyLabel}>Quantity</Text>
                <View style={styles.stepper}>
                  <TouchableOpacity onPress={() => setTempQty(Math.max(1, tempQty - 1))} style={styles.stepBtn}>
                    <Ionicons name="remove" size={16} color={T.green800} />
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{tempQty}</Text>
                  <TouchableOpacity onPress={() => setTempQty(tempQty + 1)} style={styles.stepBtn}>
                    <Ionicons name="add" size={16} color={T.green800} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.subtotalRow}>
                <Text style={styles.subtotalLbl}>Subtotal</Text>
                <Text style={styles.subtotalVal}>₱ {subtotal.toFixed(2)}</Text>
              </View>

              {/* CTA */}
              <TouchableOpacity style={styles.submitBtn} onPress={handleAdd} activeOpacity={0.85}>
                <Ionicons name="basket-outline" size={17} color={T.white} style={{ marginRight: 8 }} />
                <Text style={styles.submitBtnText}>Add to Order Basket</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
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
  bellWrap: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.green800,
    alignItems: 'center', justifyContent: 'center',
  },
  pageTitle: { fontSize: 18, color: T.ink, letterSpacing: -.4, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.gray, marginTop: 1, fontFamily: MONO },
  badge: {
    position: 'absolute', top: -5, right: -5, backgroundColor: '#d32f2f',
    borderRadius: 9, minWidth: 16, height: 16, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 4, borderWidth: 1.5, borderColor: T.white,
  },
  badgeText: { color: T.white, fontSize: 8.5, fontFamily: BOLD },

  // Search + sort
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: T.white,
    borderRadius: 12, borderWidth: 1, borderColor: T.border2, paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 12.5, color: T.ink, fontFamily: MONO },
  sortBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.white,
    borderRadius: 12, borderWidth: 1, borderColor: T.border2, paddingHorizontal: 11, paddingVertical: 10,
  },
  sortMenu: {
    position: 'absolute', right: 18, width: 190, backgroundColor: T.white,
    borderRadius: 12, borderWidth: 1, borderColor: T.border2, overflow: 'hidden',
    shadowColor: T.green900, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 12, elevation: 12,
  },
  sortItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 13, paddingVertical: 12,
  },

  // Section heading
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.gray, marginTop: 1, fontFamily: MONO },

  // Stock summary strip (doubles as a filter)
  strip: {
    flexDirection: 'row', alignItems: 'stretch', backgroundColor: T.white,
    borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 4,
  },
  stripItem: { flex: 1, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  stripItemOn: { backgroundColor: T.activeBg, borderColor: T.activeBorder },
  stripLbl: { fontSize: 10, color: T.gray, fontFamily: MONO, flexShrink: 1 },
  stripVal: { fontSize: 20, color: T.ink, letterSpacing: -.5, fontFamily: BOLD },
  dot: { width: 6, height: 6, borderRadius: 3 },
  vDiv: { width: 1, backgroundColor: T.green100, marginVertical: 10 },

  // Product card
  card: {
    width: CARD_WIDTH, marginBottom: GRID_GAP, backgroundColor: T.white,
    borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 12,
  },
  cardPressed: { transform: [{ scale: 0.97 }], opacity: 0.92 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  statusPill: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, flexShrink: 1, marginLeft: 6 },
  statusPillTxt: { fontSize: 9, fontFamily: BOLD },
  cardName: { fontSize: 13, color: T.ink, lineHeight: 17, minHeight: 34, fontFamily: BOLD },
  cardBrand: { fontSize: 10.5, color: T.grayLt, marginTop: 2, fontFamily: MONO },
  cardPrice: { marginTop: 8, color: T.ink, fontSize: 16, letterSpacing: -.3, fontFamily: BOLD },
  cardUnit: { fontSize: 10.5, color: T.grayLt, letterSpacing: 0, fontFamily: MONO },
  stockLbl: { fontSize: 10, color: T.gray, fontFamily: MONO },
  stockVal: { fontSize: 11, fontFamily: BOLD },
  track: { height: 5, backgroundColor: T.green50, borderRadius: 3, overflow: 'hidden' },
  orderBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 12,
    paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: T.activeBorder, backgroundColor: T.green50,
  },
  orderBtnTxt: { fontSize: 11.5, color: T.action, fontFamily: BOLD },

  // Empty
  emptyCard: {
    alignItems: 'center', backgroundColor: T.white, borderRadius: 14,
    borderWidth: 1, borderColor: T.border, paddingVertical: 34, paddingHorizontal: 24, gap: 6,
  },
  emptyTitle: { fontSize: 14, color: T.ink, marginTop: 6, fontFamily: BOLD },
  emptySub: { fontSize: 11.5, color: T.gray, textAlign: 'center', lineHeight: 17, fontFamily: MONO },

  // Modal sheet
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,30,10,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: T.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28, maxHeight: height * 0.88,
  },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: T.border2, marginBottom: 6 },
  closeModal: { alignSelf: 'flex-end', marginBottom: 8 },
  closeBtn: {
    width: 30, height: 30, borderRadius: 10, backgroundColor: T.white,
    borderWidth: 1, borderColor: T.border2, alignItems: 'center', justifyContent: 'center',
  },
  modalName: { fontSize: 18, color: T.ink, letterSpacing: -.3, fontFamily: BOLD },
  modalUnit: { fontSize: 11, color: T.gray, fontFamily: MONO, marginTop: 2 },
  priceBadge: {
    backgroundColor: T.green50, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 7,
    borderWidth: 1, borderColor: T.green100,
  },
  priceBadgeTxt: { fontSize: 14, color: T.green800, fontFamily: BOLD },

  stockBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 16, paddingVertical: 12, paddingHorizontal: 14,
    borderRadius: 12, borderWidth: 1, borderColor: T.border, backgroundColor: T.chip,
  },
  stockBoxLbl: { fontSize: 12, color: T.gray, fontFamily: MONO },
  stockBoxVal: { fontSize: 16, fontFamily: BOLD },

  guideBox: {
    backgroundColor: T.white, borderRadius: 12, borderWidth: 1, borderColor: T.border,
    borderLeftWidth: 4, borderLeftColor: T.action, paddingVertical: 12, paddingHorizontal: 14, marginTop: 12,
  },
  guideTitle: { fontSize: 12.5, color: T.ink, fontFamily: BOLD },
  guideText: { fontSize: 12, color: T.gray, lineHeight: 18, fontFamily: MONO },

  // Qty stepper
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 },
  qtyLabel: { fontSize: 13, color: T.ink, fontFamily: BOLD },
  stepper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: T.chip,
    borderRadius: 12, borderWidth: 1, borderColor: T.border, padding: 4,
  },
  stepBtn: {
    width: 32, height: 32, backgroundColor: T.white, borderRadius: 9,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.border2,
  },
  qtyValue: { fontSize: 16, color: T.ink, marginHorizontal: 16, fontFamily: BOLD },

  subtotalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 16, marginBottom: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: T.green100,
  },
  subtotalLbl: { fontSize: 12, color: T.gray, fontFamily: MONO },
  subtotalVal: { fontSize: 18, color: T.ink, letterSpacing: -.3, fontFamily: BOLD },

  // Submit button
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.action, borderRadius: 14, paddingVertical: 15,
  },
  submitBtnText: { color: T.white, fontSize: 14, fontFamily: BOLD },
});