import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Platform,
  StatusBar,
  ActivityIndicator,
  Animated,
  Easing,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Defs, Pattern, Circle, Rect } from "react-native-svg";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { apiFetch } from "../api/api";

const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

// ─── Palette — same light, flat, green-tinted look as the Announcements screen ──
const T = {
  green900: "#1f4310", green800: "#2c5c16", green700: "#2c5c16",
  green600: "#5aa628", green500: "#66b833",
  green200: "#bfe3a0", green100: "#dcefc9", green50: "#f1f8e8",
  action: "#4b8a26",
  activeBg: "#EAF3DC", activeBorder: "#a9d07a",
  gold: "#d4a63c", goldDark: "#b9822a", goldBg: "#fbf3df", goldBorder: "#efd9a0",
  white: "#FFFFFF",
  page: "#F6F9F2",
  chip: "#F3F6F0",
  border: "rgba(44,92,22,0.13)",
  border2: "rgba(44,92,22,0.22)",
  ink: "#141c16",
  muted: "#6b7768",
  mutedLt: "#9aa596",
  // status accents (kept distinct from the green brand palette on purpose)
  blue: "#3B82F6", blueBg: "#EFF6FF",
  orange: "#c9871f", orangeBg: "#FBF3DF",
  red: "#c0392b", redBg: "#FBEAE8",
};

const STATUS_CONFIG = {
  pending:   { label: "To Ship",    color: T.orange, bg: T.orangeBg, icon: "time-outline",             step: 0 },
  accepted:  { label: "To Ship",    color: T.orange, bg: T.orangeBg, icon: "cube-outline",             step: 0 },
  shipping:  { label: "To Receive", color: T.blue,   bg: T.blueBg,   icon: "bicycle-outline",          step: 1 },
  received:  { label: "Delivered",  color: T.action, bg: T.green50,  icon: "checkmark-circle-outline", step: 2 },
  rejected:  { label: "Cancelled",  color: T.red,    bg: T.redBg,    icon: "close-circle-outline",     step: -1 },
};

// ─── Small building blocks (shared visual language) ──────────────────────────
function IconChip({ name, color = T.ink, bg = T.chip, size = 34 }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size * 0.3,
        backgroundColor: bg, borderWidth: 1, borderColor: `${color}30`,
        alignItems: "center", justifyContent: "center",
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

function SectionHead({ icon, title, sub }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
      <View style={s.headBar} />
      {icon ? <Ionicons name={icon} size={17} color={T.action} style={{ marginRight: 7 }} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={s.headTitle}>{title}</Text>
        {sub ? <Text style={s.headSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function DotGrid() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
          <Circle cx="1.5" cy="1.5" r="1" fill="rgba(44,92,22,0.07)" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#dots)" />
    </Svg>
  );
}

// ─── Progress Tracker ─────────────────────────────────────────────────────────
function OrderProgress({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  if (status === "rejected") {
    return (
      <View style={[s.progressWrap, { backgroundColor: T.redBg, borderWidth: 1, borderColor: T.goldBorder }]}>
        <Ionicons name="close-circle" size={20} color={T.red} />
        <Text style={s.progressCancelTxt}>This order was cancelled.</Text>
      </View>
    );
  }

  const steps = [
    { label: "Order Placed", icon: "receipt-outline",          step: 0 },
    { label: "To Receive",   icon: "bicycle-outline",          step: 1 },
    { label: "Delivered",    icon: "checkmark-circle-outline", step: 2 },
  ];

  return (
    <View style={s.progressWrap}>
      {steps.map((st, i) => {
        const done    = cfg.step >= st.step;
        const current = cfg.step === st.step;
        return (
          <React.Fragment key={st.step}>
            <View style={s.progressStep}>
              <View style={[
                s.progressCircle,
                done    && { backgroundColor: T.action, borderColor: T.action },
                current && { borderColor: T.action },
              ]}>
                <Ionicons
                  name={done ? "checkmark" : st.icon}
                  size={14}
                  color={done ? T.white : T.mutedLt}
                />
              </View>
              <Text style={[s.progressLabel, done && { color: T.action, fontFamily: BOLD }]}>
                {st.label}
              </Text>
            </View>
            {i < steps.length - 1 && (
              <View style={[s.progressLine, cfg.step > i && { backgroundColor: T.action }]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

function ReceiptRow({ label, value, bold, large, color }) {
  return (
    <View style={s.receiptRow}>
      <Text style={[s.receiptLabel, bold && { fontFamily: BOLD, color: T.ink }]}>{label}</Text>
      <Text style={[
        s.receiptValue,
        bold  && { fontFamily: BOLD, color: T.ink },
        large && { fontSize: 16 },
        color && { color },
      ]}>{value}</Text>
    </View>
  );
}

// ─── Order list card ──────────────────────────────────────────────────────────
function OrderCard({ order, onPress, delay }) {
  const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const op = useRef(new Animated.Value(0)).current;
  const tx = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue: 1, duration: 340, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(tx, { toValue: 0, duration: 340, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity: op, transform: [{ translateX: tx }] }}>
      <Pressable onPress={() => onPress(order)} style={({ pressed }) => [pressed && s.cardPressed]}>
        <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: cfg.color }]}>
          <View style={s.cardHeader}>
            <IconChip name={cfg.icon} color={cfg.color} bg={cfg.bg} size={40} />
            <View style={{ flex: 1, marginLeft: 11 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={s.cardTitle}>Order #{order.id}</Text>
                <View style={[s.statusChip, { backgroundColor: cfg.bg }]}>
                  <Text style={[s.statusChipTxt, { color: cfg.color }]}>{cfg.label}</Text>
                </View>
              </View>
              <Text style={s.cardDate}>{order.branch} · {order.brand}</Text>
            </View>
          </View>

          <View style={s.orderCardFooterRow}>
            <Text style={s.orderCardDate}>
              {new Date(order.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
            </Text>
            <Text style={s.orderCardTotal}>₱{parseFloat(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</Text>
          </View>

          <View style={s.hintRow}>
            <Text style={s.hintTxt}>Tap to view details</Text>
            <Ionicons name="chevron-forward" size={12} color={T.mutedLt} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ─── Order Detail View ────────────────────────────────────────────────────────
function OrderDetailView({ order, onClose }) {
  const cfg   = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const items = Array.isArray(order.items)
    ? order.items
    : (typeof order.items === "string" ? JSON.parse(order.items) : []);

  const subtotal = items.reduce((sum, it) => sum + (parseFloat(it.price) * parseInt(it.qty || 1)), 0);
  const date     = new Date(order.created_at);

  const [markingReceived, setMarkingReceived] = useState(false);

  const handleMarkReceived = async () => {
    setMarkingReceived(true);
    try {
      await apiFetch(`/orders/${order.id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: "received",
          performed_by: order.user_name,
          performed_by_role: "Franchisee",
        }),
      });
      onClose();
    } catch (e) {
      console.log("Mark received failed:", e);
    } finally {
      setMarkingReceived(false);
    }
  };

  const topPad = Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 12;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <DotGrid />

      {/* ── Top bar ── */}
      <View style={[s.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity style={s.sqBtn} onPress={onClose} activeOpacity={0.8}>
          <Ionicons name="chevron-back" size={18} color={T.ink} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={s.pageTitle}>Order #{order.id}</Text>
          <Text style={s.pageSub} numberOfLines={1}>{order.branch} · {order.brand}</Text>
        </View>

        <View style={[s.statusChip, { backgroundColor: cfg.bg }]}>
          <Ionicons name={cfg.icon} size={11} color={cfg.color} style={{ marginRight: 4 }} />
          <Text style={[s.statusChipTxt, { color: cfg.color }]}>{cfg.label}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}>

        {/* ── Progress ── */}
        <View style={s.card}>
          <SectionHead icon="navigate-outline" title="Order Status" />
          <OrderProgress status={order.status} />
          {order.status === "shipping" && (
            <TouchableOpacity
              onPress={handleMarkReceived}
              style={[s.receiveBtn, markingReceived && { opacity: 0.7 }]}
              activeOpacity={0.85}
              disabled={markingReceived}
            >
              {markingReceived ? (
                <ActivityIndicator size="small" color={T.white} />
              ) : (
                <Ionicons name="checkmark-circle" size={16} color={T.white} />
              )}
              <Text style={s.receiveBtnTxt}>
                {markingReceived ? "Marking as Received…" : "Mark as Received"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Delivery Info ── */}
        <View style={s.card}>
          <SectionHead icon="location-outline" title="Delivery Info" />
          <View style={{ gap: 10 }}>
            <View style={s.infoRow}>
              <IconChip name="location-outline" color={T.action} bg={T.green50} size={28} />
              <Text style={s.infoTxt}>{order.address || "No address provided"}</Text>
            </View>
            <View style={s.infoRow}>
              <IconChip name="call-outline" color={T.action} bg={T.green50} size={28} />
              <Text style={s.infoTxt}>{order.phone || "No phone provided"}</Text>
            </View>
            <View style={s.infoRow}>
              <IconChip name="calendar-outline" color={T.action} bg={T.green50} size={28} />
              <Text style={s.infoTxt}>
                Placed on {date.toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </Text>
            </View>
            <View style={s.infoRow}>
              <IconChip name="time-outline" color={T.action} bg={T.green50} size={28} />
              <Text style={s.infoTxt}>
                {date.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Receipt ── */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <SectionHead icon="receipt-outline" title="Receipt" />
            <View style={s.officeBadge}>
              <Ionicons name="checkmark-circle-outline" size={12} color={T.action} />
              <Text style={s.officeBadgeTxt}>OFFICIAL</Text>
            </View>
          </View>

          <View style={s.receiptHeader}>
            <Text style={s.receiptStoreName}>iFranchise</Text>
            <Text style={s.receiptStoreSub}>{order.branch} · {order.brand}</Text>
            <Text style={s.receiptStoreSub}>Order #{order.id}</Text>
            <Text style={s.receiptStoreSub}>
              {date.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" })} {date.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}
            </Text>
          </View>

          <View style={s.receiptDividerDash} />

          <View style={{ gap: 6, marginBottom: 12 }}>
            {items.map((item, i) => {
              const qty       = parseInt(item.qty || 1);
              const price     = parseFloat(item.price || 0);
              const lineTotal = price * qty;
              return (
                <View key={i} style={s.receiptItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.receiptItemName}>{item.name}</Text>
                    {item.unit && <Text style={s.receiptItemUnit}>{item.unit}</Text>}
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={s.receiptItemQty}>x{qty} @ ₱{price.toFixed(2)}</Text>
                    <Text style={s.receiptItemTotal}>₱{lineTotal.toLocaleString("en-PH", { minimumFractionDigits: 2 })}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={s.receiptDividerDash} />

          <View style={{ gap: 4, marginTop: 8 }}>
            <ReceiptRow label="Subtotal" value={`₱${subtotal.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`} />
            <ReceiptRow label="Delivery Fee" value="₱0.00" color={T.action} />
            <View style={[s.receiptDividerDash, { marginVertical: 6 }]} />
            <ReceiptRow
              label="TOTAL"
              value={`₱${parseFloat(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`}
              bold large
            />
          </View>

          <View style={s.receiptFooter}>
            <Text style={s.receiptFooterTxt}>Thank you for your order!</Text>
            <Text style={s.receiptFooterSub}>iFranchise Mobile Shop</Text>
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function OrderDetailsScreen({ navigation, route }) {
  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [filter, setFilter]     = useState(route?.params?.status || "all");

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  const FILTERS = [
    { key: "all",       label: "All"        },
    { key: "toShip",    label: "To Ship"    },
    { key: "toReceive", label: "To Receive" },
    { key: "completed", label: "Delivered"  },
  ];

  const FILTER_TO_STATUSES = {
    all:       null,
    toShip:    ["pending", "accepted"],
    toReceive: ["shipping"],
    completed: ["received"],
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const userId = route?.params?.userId || await AsyncStorage.getItem("userId");
      if (!userId) return;
      const data = await apiFetch(`/orders?userId=${userId}`, { method: "GET" });
      setOrders(Array.isArray(data) ? data : []);
    } catch (e) {
      console.log("loadOrders error:", e);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    const unsubscribe = navigation.addListener("focus", loadOrders);
    return unsubscribe;
  }, [navigation]);

  const filtered = orders.filter(o => {
    const statusVals = FILTER_TO_STATUSES[filter];
    if (!statusVals) return true;
    return statusVals.includes(o.status);
  });

  const countFor = (key) => {
    const statusVals = FILTER_TO_STATUSES[key];
    if (!statusVals) return orders.length;
    return orders.filter(o => statusVals.includes(o.status)).length;
  };

  if (!fontsLoaded) return null;

  if (selectedOrder) {
    return <OrderDetailView order={selectedOrder} onClose={() => setSelectedOrder(null)} />;
  }

  const topPad = Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 12;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <DotGrid />

      {/* ── Top bar ── */}
      <View style={[s.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity style={s.sqBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
          <Ionicons name="chevron-back" size={18} color={T.ink} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={s.pageTitle}>My Orders</Text>
          <Text style={s.pageSub} numberOfLines={1}>
            {filtered.length} order{filtered.length !== 1 ? "s" : ""}
          </Text>
        </View>
      </View>

      {/* ── Filter chips ── */}
      <View style={s.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
          {FILTERS.map((f) => {
            const on = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key)}
                activeOpacity={0.8}
                style={[s.chipBtn, on && s.chipBtnOn]}
              >
                <Text style={[s.chipTxt, on && s.chipTxtOn]}>{f.label}</Text>
                <View style={[s.chipCount, on && s.chipCountOn]}>
                  <Text style={[s.chipCountTxt, on && { color: T.white }]}>{countFor(f.key)}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── List ── */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={T.action} />
          <Text style={{ marginTop: 12, fontSize: 12, color: T.muted, fontFamily: MONO }}>Loading orders…</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 }}
          refreshing={loading}
          onRefresh={loadOrders}
        >
          <SectionHead icon="cube-outline" title="Order history" sub={`${filtered.length} item${filtered.length !== 1 ? "s" : ""}`} />

          {filtered.length === 0 ? (
            <View style={s.emptyCard}>
              <IconChip name="cube-outline" size={48} color={T.mutedLt} />
              <Text style={s.emptyTitle}>No orders yet</Text>
              <Text style={s.emptySubtitle}>Your orders will appear here once you place them.</Text>
            </View>
          ) : (
            filtered.map((order, i) => (
              <OrderCard key={order.id} order={order} onPress={setSelectedOrder} delay={i * 70} />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.page },

  // Top bar
  topBar: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 18, paddingBottom: 12,
    backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border,
  },
  sqBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.white,
    borderWidth: 1, borderColor: T.border2, alignItems: "center", justifyContent: "center",
  },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -0.5, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Filter chips
  filterWrap: { paddingVertical: 12, backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border },
  chipBtn: {
    flexDirection: "row", alignItems: "center", gap: 7,
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: 12,
    backgroundColor: T.white, borderWidth: 1, borderColor: T.border2,
  },
  chipBtnOn: { backgroundColor: T.action, borderColor: T.action },
  chipTxt: { fontSize: 12, color: T.muted, fontFamily: MONO },
  chipTxtOn: { color: T.white, fontFamily: BOLD },
  chipCount: { minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: T.chip, alignItems: "center" },
  chipCountOn: { backgroundColor: "rgba(255,255,255,0.25)" },
  chipCountTxt: { fontSize: 10, color: T.green800, fontFamily: BOLD },

  // Headings
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -0.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Card (shared list + detail)
  card: {
    backgroundColor: T.white, borderRadius: 14, marginBottom: 10,
    borderWidth: 1, borderColor: T.border, padding: 14, overflow: "hidden",
  },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: 13.5, color: T.ink, fontFamily: BOLD },
  cardDate: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },

  orderCardFooterRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: T.green50,
  },
  orderCardDate:  { fontSize: 10, color: T.mutedLt, fontFamily: MONO },
  orderCardTotal: { fontSize: 14, color: T.action, fontFamily: BOLD },

  hintRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 9, paddingTop: 9, borderTopWidth: 1, borderTopColor: T.green50,
  },
  hintTxt: { fontSize: 10.5, color: T.mutedLt, fontFamily: MONO },

  statusChip:    { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusChipTxt: { fontSize: 10, fontFamily: BOLD },

  officeBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: T.green50, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20, borderWidth: 1, borderColor: T.green100,
  },
  officeBadgeTxt: { fontSize: 10, color: T.action, fontFamily: BOLD },

  // Mark as received
  receiveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.action, borderRadius: 14, paddingVertical: 12, marginTop: 4,
  },
  receiveBtnTxt: { color: T.white, fontFamily: BOLD, fontSize: 13 },

  // Progress
  progressWrap: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4, paddingVertical: 8, gap: 4 },
  progressStep: { alignItems: "center", gap: 6, flex: 1 },
  progressCircle: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: T.border2, backgroundColor: T.white, alignItems: "center", justifyContent: "center" },
  progressLine: { flex: 1, height: 2, backgroundColor: T.border2, marginBottom: 20 },
  progressLabel: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, textAlign: "center" },
  progressCancelTxt: { fontSize: 13, color: T.red, marginLeft: 8, fontFamily: BOLD },

  // Delivery info
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoTxt: { fontSize: 13, color: T.ink, flex: 1, lineHeight: 18, fontFamily: MONO },

  // Receipt
  receiptHeader: { alignItems: "center", paddingVertical: 12 },
  receiptStoreName: { fontSize: 18, color: T.ink, letterSpacing: -0.3, fontFamily: BOLD },
  receiptStoreSub: { fontSize: 11, color: T.muted, fontFamily: MONO, marginTop: 2 },
  receiptDividerDash: { borderBottomWidth: 1, borderBottomColor: T.border2, borderStyle: "dashed", marginVertical: 4 },

  receiptItemRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  receiptItemName: { fontSize: 13, color: T.ink, flex: 1, fontFamily: BOLD },
  receiptItemUnit: { fontSize: 10, color: T.muted, fontFamily: MONO },
  receiptItemQty: { fontSize: 11, color: T.muted, fontFamily: MONO, textAlign: "right" },
  receiptItemTotal: { fontSize: 13, color: T.ink, textAlign: "right", fontFamily: BOLD },

  receiptRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 2 },
  receiptLabel: { fontSize: 13, color: T.muted, fontFamily: MONO },
  receiptValue: { fontSize: 13, color: T.ink, fontFamily: BOLD },

  receiptFooter: { alignItems: "center", paddingTop: 16, gap: 2 },
  receiptFooterTxt: { fontSize: 12, color: T.muted, fontFamily: BOLD },
  receiptFooterSub: { fontSize: 10, color: T.mutedLt, fontFamily: MONO },

  // Empty state
  emptyCard: {
    alignItems: "center", backgroundColor: T.white, borderRadius: 14,
    borderWidth: 1, borderColor: T.border, paddingVertical: 34, paddingHorizontal: 24, gap: 6,
  },
  emptyTitle: { fontSize: 14, color: T.ink, marginTop: 6, fontFamily: BOLD },
  emptySubtitle: { fontSize: 11.5, color: T.muted, fontFamily: MONO, textAlign: "center", lineHeight: 17 },
});