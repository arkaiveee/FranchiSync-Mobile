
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
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

const { width, height } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const CARD_MARGIN = 8;
const CARD_WIDTH = (width - (16 * 2) - (CARD_MARGIN * 2)) / COLUMN_COUNT;

// ─── Fonts (aligned with Login / Splash) ──────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

const SORT_OPTIONS = [
  { key: 'default', label: 'Default' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'name_asc', label: 'Name A-Z' },
];

const LOGO = "iFranchise_logo.png";

// ─── Brand palette (aligned with Login / Splash — cream + green + gold) ──────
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

function WaveLayer() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(a1, { toValue:1, duration:7000, easing:Easing.linear, useNativeDriver:true })).start();
    Animated.loop(Animated.timing(a2, { toValue:1, duration:5200, easing:Easing.linear, useNativeDriver:true })).start();
  }, []);
  const tx1 = a1.interpolate({ inputRange:[0,1], outputRange:[0,-width*2] });
  const tx2 = a2.interpolate({ inputRange:[0,1], outputRange:[0,-width*2] });
  const W = width * 3, H = 60;
  const mkW = (yB, amp) => `M0,${yB} ` + Array.from({ length:12 }, (_,i) => {
    const x0=(i/12)*W, x1=((i+.5)/12)*W, x2=((i+1)/12)*W;
    return `C${x0+W/24},${yB-amp} ${x1-W/24},${yB+amp} ${x2},${yB}`;
  }).join(' ') + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow:'hidden', height:H, position:'absolute', left:0, right:0, bottom:0 }} pointerEvents="none">
      <Animated.View style={{ position:'absolute', transform:[{translateX:tx1}] }}>
        <Svg width={W} height={H}><Path d={mkW(24,10)} fill="rgba(255,255,255,0.20)"/></Svg>
      </Animated.View>
      <Animated.View style={{ position:'absolute', transform:[{translateX:tx2}] }}>
        <Svg width={W} height={H}><Path d={mkW(32,7)} fill="rgba(255,255,255,0.12)"/></Svg>
      </Animated.View>
    </View>
  );
}

// ─── Rising pollen dots ───────────────────────────────────────────────────────
function Pollen({ x, delay, dur }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(a, { toValue:1, duration:dur, easing:Easing.linear, useNativeDriver:true }),
      Animated.timing(a, { toValue:0, duration:0, useNativeDriver:true }),
    ])).start();
  }, []);
  const ty = a.interpolate({ inputRange:[0,1], outputRange:[0,-80] });
  const op = a.interpolate({ inputRange:[0,.1,.8,1], outputRange:[0,.5,.2,0] });
  const sc = a.interpolate({ inputRange:[0,.5,1], outputRange:[.5,1,.2] });
  return (
    <Animated.View style={{
      position:'absolute', left:x, bottom:16,
      width:5, height:5, borderRadius:2.5,
      backgroundColor:'rgba(255,255,255,0.6)',
      transform:[{translateY:ty},{scale:sc}], opacity:op,
    }}/>
  );
}

// ─── Pulse ring ───────────────────────────────────────────────────────────────
function PulseRing({ color }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue:1, duration:1000, easing:Easing.out(Easing.quad), useNativeDriver:true }),
      Animated.timing(a, { toValue:0, duration:0, useNativeDriver:true }),
      Animated.delay(500),
    ])).start();
  }, []);
  const sc = a.interpolate({ inputRange:[0,1], outputRange:[1,2.8] });
  const op = a.interpolate({ inputRange:[0,1], outputRange:[.6,0] });
  return (
    <View style={{ width:10, height:10, alignItems:'center', justifyContent:'center' }}>
      <Animated.View style={{ position:'absolute', width:10, height:10, borderRadius:5, backgroundColor:color, transform:[{scale:sc}], opacity:op }}/>
      <View style={{ width:7, height:7, borderRadius:3.5, backgroundColor:color }}/>
    </View>
  );
}

// ─── Section Label ────────────────────────────────────────────────────────────
function SectionLabel({ label, sub }) {
  return (
    <View style={{ marginBottom:12 }}>
      <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
        <LinearGradient colors={[T.green700, T.teal600]} style={{ width:4, height:14, borderRadius:2 }}/>
        <Text style={{ fontSize:11, color:T.textDark, letterSpacing:.6, textTransform:'uppercase', fontFamily:BOLD }}>{label}</Text>
      </View>
      {sub ? <Text style={{ fontSize:10.5, color:T.muted, marginTop:3, marginLeft:12, fontFamily:MONO }}>{sub}</Text> : null}
    </View>
  );
}

// ─── Animated product card (subtle press feedback) ────────────────────────────
function ProductCard({ item, onPress }) {
  const icon = getCategoryIcon(item);
  const hasStockInfo = item.stock !== null && item.stock !== undefined;
  const isOut = hasStockInfo && item.stock <= 0;
  const isLow = hasStockInfo && !isOut && item.stock < item.min_stock;
  const pct = hasStockInfo && item.min_stock > 0
    ? Math.min(100, Math.round((item.stock / (item.min_stock * 2)) * 100))
    : hasStockInfo && item.stock > 0 ? 100 : 0;

  return (
    <Pressable
      onPress={isOut ? undefined : onPress}
      disabled={isOut}
      style={({ pressed }) => [
        styles.productCard,
        pressed && styles.productCardPressed,
        isOut && { opacity: 0.55 },
      ]}
    >
      <View style={styles.productInfo}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={styles.nameIconCircleSm}>
            <Ionicons name={icon} size={14} color={T.green700} />
          </View>
          <Text style={[styles.productName, { flex: 1 }]} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        <Text style={styles.productUnit}>
          {item.brand ? item.brand : "No brand"}
        </Text>
        <Text style={styles.productPrice}>
          ₱ {Number(item.price || 0).toFixed(2)}
        </Text>

        {hasStockInfo && (
  <>
    <Text
      style={{
        fontSize: 9.5,
        color: isOut ? "#c0392b" : isLow ? "#d97706" : T.mutedLt,
        fontFamily: BOLD,
        marginTop: 6,
      }}
    >
      Stock: {item.stock}
    </Text>
    <View
      style={{
        height: 4,
        backgroundColor: T.green50,
        borderRadius: 4,
        overflow: "hidden",
        marginTop: 3,
      }}
    >
      <View
        style={{
          width: `${pct}%`,
          height: "100%",
          backgroundColor: isOut ? "#c0392b" : isLow ? "#d97706" : T.green600,
        }}
      />
    </View>
            {(isLow || isOut) && (
              <View
                style={{
                  alignSelf: "flex-start",
                  marginTop: 4,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 10,
                  backgroundColor: isOut ? "#fdf1f0" : "#fff7ed",
                }}
              >
                <Text style={{ fontSize: 8.5, fontFamily: BOLD, color: isOut ? "#c0392b" : "#d97706" }}>
                  {isOut ? "OUT OF STOCK" : "REORDER SOON"}
                </Text>
              </View>
            )}
          </>
        )}

        {!isOut && (
          <View style={styles.actionPrompt}>
            <Text style={styles.actionText}>Order Now</Text>
            <Ionicons name="chevron-forward" size={11} color={T.green600} />
          </View>
        )}
      </View>
    </Pressable>
  );
}
// ─── Main component ───────────────────────────────────────────────────────────
export default function Shop({ navigation, route }) {
  const [selectedCategory, setSelectedCategory] = useState(1);
  const [inventory, setInventory] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [orders, setOrders] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [tempQty, setTempQty] = useState(1);
  const [batchInfo, setBatchInfo] = useState(null);
const [batchLoading, setBatchLoading] = useState(false);
  const [brand, setBrand] = useState("");
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('default');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // Smooth entrance for header + content — presentation only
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
   
    if (!userBrand) {
      console.log("No brand on cached user — refusing to load shop items");
      setInventory([]);
      return;
    }

    const res = await fetch(
  `${API_BASE_URL}/shop-items?brand=${encodeURIComponent(userBrand)}&shop=${encodeURIComponent(userBranchName)}`,
);    const data = await res.json();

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

  const filteredInventory = inventory
    .filter(item => item.is_visible !== false)
    .filter(item => item.name?.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (sortOption === 'price_asc')  return Number(a.price || 0) - Number(b.price || 0);
      if (sortOption === 'price_desc') return Number(b.price || 0) - Number(a.price || 0);
       if (sortOption === "name_asc" || sortOption === "default")
    return (a.name || "").localeCompare(b.name || "");
      return 0;
    });

  const currentSortLabel = SORT_OPTIONS.find(o => o.key === sortOption)?.label || 'Default';

  if (!fontsLoaded) return null;

  const headerTopPad = Platform.OS === 'ios' ? 74 : (StatusBar.currentHeight || 24) + 34;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent"/>

      {/* ══════════════════════════════
          GRADIENT HEADER — flush with the very top edge
      ══════════════════════════════ */}
      <Animated.View
        style={{
          opacity: headerAnim,
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
        }}
      >
        <LinearGradient
          colors={['#2c5c16', '#3b791e', '#509820']}
          start={{x:0, y:0}} end={{x:1, y:1}}
          style={[styles.header, { paddingTop: headerTopPad }]}
        >
          <WaveLayer/>
          {[24,68,120,175,232,286].map((x,i) => (
            <Pollen key={i} x={x} delay={i*440} dur={2400+i*320}/>
          ))}

          <View style={styles.headerTop}>
  <TouchableOpacity
    style={styles.backBtn}
    onPress={() => navigation.goBack()}
    activeOpacity={0.8}
  >
    <Ionicons name="chevron-back" size={19} color={T.white} />
  </TouchableOpacity>

  <View style={{ flex: 1 }}>
    <Text style={styles.eyebrow}>{brand ? brand.toUpperCase() : "IFRANCHISE"}</Text>
    <Text style={styles.headerTitle}>Franchise Supply Store</Text>
  </View>

  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <TouchableOpacity
      style={styles.iconBtn}
      onPress={() => navigation.navigate('Notifications')}
      activeOpacity={0.8}
    >
      <Ionicons name="notifications-outline" size={17} color={T.white} />
      {unreadCount > 0 && (
        <View style={styles.cartBadge}>
          <Text style={styles.cartBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
        </View>
      )}
    </TouchableOpacity>

    <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("Cart", { CART_KEY })} activeOpacity={0.8}>
      <Ionicons name="cart-outline" size={17} color={T.white}/>
      {orders.length > 0 && (
        <View style={styles.cartBadge}>
          <Text style={styles.cartBadgeText}>{orders.length}</Text>
        </View>
      )}
    </TouchableOpacity>
  </View>
</View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════════════════════════
          CONTENT
      ══════════════════════════════ */}
      <Animated.View
        style={{
          flex: 1,
          opacity: bodyAnim,
          transform: [{ translateY: bodyAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }}
      >
        {loadingProducts ? (
          <ActivityIndicator size="large" color={T.green800} style={{ marginTop:50 }}/>
        ) : (
          <FlatList
            data={filteredInventory}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id.toString()}
            numColumns={COLUMN_COUNT}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.gridContainer}
            ListHeaderComponent={
              <View style={[styles.categorySection, { zIndex: 20 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {/* Search bar */}
                  <View style={{
                    flex: 1, flexDirection: 'row', alignItems: 'center',
                    backgroundColor: T.white, borderRadius: 13,
                    borderWidth: 1, borderColor: T.border,
                    paddingHorizontal: 12,
                    shadowColor: T.green800, shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
                  }}>
                    <Ionicons name="search-outline" size={15} color={T.mutedLt} style={{ marginRight: 8 }} />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Search items..."
                      placeholderTextColor={T.mutedLt}
                      style={{
                        flex: 1, paddingVertical: 9,
                        fontSize: 12.5, color: T.ink, fontFamily: MONO,
                      }}
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={15} color={T.mutedLt} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Sort dropdown button */}
                  <TouchableOpacity
                    onPress={() => setSortMenuOpen(prev => !prev)}
                    activeOpacity={0.8}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: 4,
                      backgroundColor: T.white, borderRadius: 13,
                      borderWidth: 1, borderColor: T.border,
                      paddingHorizontal: 11, paddingVertical: 10,
                      shadowColor: T.green800, shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
                    }}
                  >
                    <Ionicons name="swap-vertical-outline" size={15} color={T.green800} />
                    <Ionicons name={sortMenuOpen ? 'chevron-up' : 'chevron-down'} size={13} color={T.mutedLt} />
                  </TouchableOpacity>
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
          <View style={{
            position: 'absolute', top: headerTopPad + 128, right: 16, width: 180,
            backgroundColor: T.white, borderRadius: 12, borderWidth: 1, borderColor: T.border,
            shadowColor: T.green800, shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.15, shadowRadius: 14, elevation: 12,
            overflow: 'hidden',
          }}>
            {SORT_OPTIONS.map((opt, i) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => { setSortOption(opt.key); setSortMenuOpen(false); }}
                style={{
                  paddingHorizontal: 13, paddingVertical: 11,
                  borderTopWidth: i === 0 ? 0 : 1, borderTopColor: T.green50,
                  backgroundColor: sortOption === opt.key ? T.green50 : T.white,
                }}
              >
                <Text style={{
                  fontSize: 12, fontFamily: sortOption === opt.key ? BOLD : MONO,
                  color: sortOption === opt.key ? T.green800 : T.muted,
                }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {/* ══════════════════════════════
          PRODUCT DETAIL MODAL
      ══════════════════════════════ */}
      <Modal visible={!!selectedItem} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal accent bar */}
            <LinearGradient
              colors={[T.green800, T.teal600]}
              start={{x:0,y:0}} end={{x:1,y:0}}
              style={styles.modalAccentBar}
            />

            <TouchableOpacity style={styles.closeModal} onPress={() => setSelectedItem(null)}>
              <View style={styles.closeBtn}>
                <Ionicons name="close" size={15} color={T.muted}/>
              </View>
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Product name + badge */}
              <View style={{ flexDirection:'row', alignItems:'flex-start', gap:10, marginBottom:6 }}>
                <View style={{ flex:1, flexDirection:'row', alignItems:'center', gap:8 }}>
                  <View style={styles.nameIconCircle}>
                    <Ionicons name={getCategoryIcon(selectedItem)} size={16} color={T.green700} />
                  </View>
                  <View style={{ flex: 1 }}>
  <Text style={styles.modalName}>{selectedItem?.name}</Text>
  <Text style={styles.modalUnit}>{selectedItem?.unit}</Text>
  {selectedItem?.stock !== null && selectedItem?.stock !== undefined && (
    <Text
      style={{
        fontSize: 11.5,
        fontFamily: BOLD,
        marginTop: 4,
        color:
          selectedItem.stock <= 0
            ? "#c0392b"
            : selectedItem.stock < selectedItem.min_stock
              ? "#d97706"
              : T.green700,
      }}
    >
      Stock: {selectedItem.stock}
    </Text>
  )}
</View>
                </View>
                <View style={styles.priceBadge}>
                  <Text style={styles.priceBadgeTxt}>₱ {Number(selectedItem?.price || 0).toFixed(2)}</Text>
                </View>
              </View>

              <View style={styles.divider}/>

              {selectedItem?.branchIngredientId && (
  <View style={styles.guideBox}>
    {batchLoading ? (
      <Text style={styles.guideText}>Loading batch info…</Text>
    ) : batchInfo?.next ? (
      <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
          <View style={styles.guideIcon}>
            <Ionicons name="layers-outline" size={13} color={T.teal700} />
          </View>
          <Text style={styles.guideTitle}>
            {batchInfo.method} QUEUE · {batchInfo.totalBatches} active batch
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
                    <Ionicons name="remove" size={16} color={T.green800}/>
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{tempQty}</Text>
                  <TouchableOpacity onPress={() => setTempQty(tempQty + 1)} style={styles.stepBtn}>
                    <Ionicons name="add" size={16} color={T.green800}/>
                  </TouchableOpacity>
                </View>
              </View>

              {/* CTA */}
              <TouchableOpacity style={styles.submitBtn} onPress={handleAdd} activeOpacity={0.85}>
                <LinearGradient
                  colors={[T.green800, T.teal600]}
                  start={{x:0,y:0}} end={{x:1,y:0}}
                  style={styles.gradientBtn}
                >
                  <Ionicons name="basket-outline" size={17} color={T.white} style={{ marginRight:8 }}/>
                  <Text style={styles.submitBtnText}>Add to Order Basket</Text>
                </LinearGradient>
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
  root: { flex:1, backgroundColor:T.bg },

  // Header — full-bleed, flush with the top edge (fixes the misaligned wave)
  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  headerTop:   { flexDirection:'row', justifyContent:'space-between', alignItems:'flex-start' },
  eyebrow:     { fontSize:9, color:'rgba(255,255,255,0.65)', letterSpacing:2.2, fontFamily:BOLD },
  headerTitle: { fontSize:20, color:T.white, letterSpacing:-.4, marginTop:3, fontFamily:BOLD },

  liveChip: { flexDirection:'row', alignItems:'center', gap:7, backgroundColor:'rgba(255,255,255,0.18)', borderRadius:20, paddingHorizontal:11, paddingVertical:6, borderWidth:1, borderColor:'rgba(255,255,255,0.3)' },
  liveTxt:  { fontSize:9, color:T.yellow, letterSpacing:1.4, fontFamily:BOLD },
  iconBtn:  { width:36, height:36, borderRadius:11, backgroundColor:'rgba(255,255,255,0.18)', alignItems:'center', justifyContent:'center', borderWidth:1, borderColor:'rgba(255,255,255,0.25)' },

  cartBadge:     { position:'absolute', top:-4, right:-4, backgroundColor:'#d32f2f', borderRadius:9, minWidth:16, height:16, justifyContent:'center', alignItems:'center', borderWidth:2, borderColor:T.white },
  cartBadgeText: { color:T.white, fontSize:8.5, fontFamily:BOLD },

  // Category section
  categorySection: { paddingHorizontal:16, paddingTop:18, paddingBottom:6 },

  // Tabs — match HomeScreen preset tabs
  tab:      { paddingHorizontal:16, paddingVertical:7, borderRadius:20, backgroundColor:T.green50, borderWidth:1, borderColor:T.green100 },
  tabOn:    { paddingHorizontal:16, paddingVertical:7, borderRadius:20 },
  tabTxt:   { fontSize:11, color:T.muted, fontFamily:MONO },
  tabOnTxt: { fontSize:11, color:T.white, fontFamily:BOLD },

  // Grid
  gridContainer: { paddingHorizontal:10, paddingBottom:24 },

  // Product card — white card, cream-tinted shadow
  productCard: {
    width: CARD_WIDTH,
    margin: CARD_MARGIN,
    backgroundColor: T.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width:0, height:3 },
    shadowOpacity: .06,
    shadowRadius: 7,
    elevation: 3,
    overflow: 'hidden',
  },
  productCardPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
  imageWrapper: { height:108, justifyContent:'center', alignItems:'center', backgroundColor:T.white, padding:8 },
  iconCircle: {
    width: 68, height: 68, borderRadius: 20,
    backgroundColor: T.green50,
    borderWidth: 1, borderColor: T.green100,
    alignItems: 'center', justifyContent: 'center',
  },
  nameIconCircleSm: {
    width: 26, height: 26, borderRadius: 8,
    backgroundColor: T.green50,
    borderWidth: 1, borderColor: T.green100,
    alignItems: 'center', justifyContent: 'center',
  },
  productInfo:  { padding:12 },
  productName:  { fontSize:13, color:T.ink, fontFamily:BOLD },
  productUnit:  { fontSize:10, color:T.mutedLt, marginTop:2, fontFamily:MONO },
  productPrice: { marginTop:6, color:T.green800, fontSize:14, fontFamily:BOLD },
  actionPrompt: { flexDirection:'row', alignItems:'center', marginTop:8, gap:3 },
  actionText:   { fontSize:10.5, color:T.green600, fontFamily:BOLD },

  // Modal
  modalOverlay:  { flex:1, backgroundColor:'rgba(15,54,34,0.55)', justifyContent:'flex-end' },
  modalContent:  { backgroundColor:T.white, borderTopLeftRadius:28, borderTopRightRadius:28, padding:20, maxHeight:height*0.88, overflow:'hidden' },
  modalAccentBar:{ height:3, borderRadius:2, marginBottom:18 },
  closeModal:    { alignSelf:'flex-end', marginBottom:10 },
  closeBtn:      { width:30, height:30, borderRadius:10, backgroundColor:T.green50, borderWidth:1, borderColor:T.border, alignItems:'center', justifyContent:'center' },
  modalIconWrapper: { alignItems:'center', justifyContent:'center', marginBottom:18 },
  modalIconCircle: {
    width: 110, height: 110, borderRadius: 32,
    backgroundColor: T.green50,
    borderWidth: 1, borderColor: T.green100,
    alignItems: 'center', justifyContent: 'center',
  },
  nameIconCircle: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: T.green50,
    borderWidth: 1, borderColor: T.green100,
    alignItems: 'center', justifyContent: 'center',
  },
  modalName:     { fontSize:19, color:T.ink, letterSpacing:-.3, fontFamily:BOLD },
  modalUnit:     { fontSize:11, color:T.mutedLt, fontFamily:MONO, marginTop:3 },

  priceBadge:    { backgroundColor:T.green50, borderRadius:12, paddingHorizontal:11, paddingVertical:7, borderWidth:1, borderColor:T.green100 },
  priceBadgeTxt: { fontSize:14, color:T.green800, fontFamily:BOLD },

  divider: { height:1, backgroundColor:T.border, marginVertical:16 },

  sectionHeading: { fontSize:11, color:T.textDark, letterSpacing:.5, textTransform:'uppercase', fontFamily:BOLD },
  bodyText:       { fontSize:12.5, color:T.muted, lineHeight:19, fontFamily:MONO },

  // Guide box — styled like InsightCard rows
  guideBox:  { backgroundColor:T.white, borderRadius:15, paddingHorizontal:13, paddingVertical:13, marginVertical:12, borderWidth:1, borderColor:T.border },
  guideIcon: { width:24, height:24, borderRadius:8, backgroundColor:T.teal50, alignItems:'center', justifyContent:'center' },
  guideTitle:{ fontSize:11, color:T.textDark, letterSpacing:.4, fontFamily:BOLD },
  guideText: { fontSize:12, color:T.muted, lineHeight:18, fontFamily:MONO },

  // Stock row
  stockRow:  { flexDirection:'row', alignItems:'center', gap:10 },
  stockIcon: { width:26, height:26, borderRadius:8, backgroundColor:T.green50, alignItems:'center', justifyContent:'center', borderWidth:1, borderColor:T.green100 },
  stockLabel:{ fontSize:11, color:T.muted, fontFamily:BOLD, flex:1 },
  stockVal:  { fontSize:13, color:T.green800, fontFamily:BOLD },

  // Qty stepper
  counterRow: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:20 },
  qtyLabel:   { fontSize:12, color:T.textDark, fontFamily:BOLD, textTransform:'uppercase', letterSpacing:.5 },
  stepper:    { flexDirection:'row', alignItems:'center', backgroundColor:T.green50, borderRadius:13, borderWidth:1, borderColor:T.green100, padding:4 },
  stepBtn:    { width:32, height:32, backgroundColor:T.white, borderRadius:9, justifyContent:'center', alignItems:'center', borderWidth:1, borderColor:T.border },
  qtyValue:   { fontSize:16, color:T.green800, marginHorizontal:14, fontFamily:BOLD },

  // Submit button
  submitBtn:     { borderRadius:15, overflow:'hidden' },
  gradientBtn:   { paddingVertical:16, alignItems:'center', flexDirection:'row', justifyContent:'center' },
  submitBtnText: { color:T.white, fontSize:14, letterSpacing:.3, fontFamily:BOLD },
    backBtn: {
    width: 36, height: 36, borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
    marginRight: 10,
  },
});
