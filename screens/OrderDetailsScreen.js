import React, { useEffect, useState, useRef } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Platform, StatusBar, ActivityIndicator, Animated, Easing,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/api";
import Svg, { Path } from "react-native-svg";

const { width } = Dimensions.get("window");
const MONO = Platform.OS === "ios" ? "Courier New" : "monospace";

const T = {
  green900: "#1B5E20", green800: "#2E7D32", green700: "#388E3C",
  green600: "#43A047", green500: "#4CAF50",
  green200: "#A5D6A7", green100: "#C8E6C9", green50: "#E8F5E9",
  teal800: "#00695C", teal600: "#00897B",
  teal100: "#B2DFDB", teal50: "#E0F2F1",
  gold1: "#C9A84C", gold2: "#B8973A", gold3: "#D4B86A",
  white: "#FFFFFF",
  bg: "#F0FAF4", border: "#D1EEDD",
  ink: "#0D2B1E", textDark: "#1A3A2A",
  muted: "#5A7A65", mutedLt: "#8AAD96", mutedXlt: "#94A3B8",
  blue: "#3B82F6", blueBg: "#EFF6FF",
  orange: "#F59E0B", orangeBg: "#FFFBEB",
  red: "#EF4444", redBg: "#FFF1F1",
  purple: "#8B5CF6", purpleBg: "#F5F3FF",
};

const STATUS_CONFIG = {
  pending:   { label: "To Ship",    color: T.orange,   bg: T.orangeBg, icon: "time-outline",             step: 0 },
  accepted:  { label: "To Ship",    color: T.orange,   bg: T.orangeBg, icon: "cube-outline",              step: 0 },
  shipping:  { label: "To Receive", color: T.blue,      bg: T.blueBg,   icon: "bicycle-outline",           step: 1 },
  received:  { label: "Delivered",  color: T.green600, bg: T.green50,  icon: "checkmark-circle-outline",  step: 2 },
  rejected:  { label: "Cancelled",  color: T.red,       bg: T.redBg,    icon: "close-circle-outline",      step: -1 },
};

// ── Wave Layer ─────────────────────────────────────────────────
function WaveLayer() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(a1, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true })).start();
    Animated.loop(Animated.timing(a2, { toValue: 1, duration: 5200, easing: Easing.linear, useNativeDriver: true })).start();
  }, []);
  const tx1 = a1.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const tx2 = a2.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const W = width * 3, H = 70;
  const mkW = (yB, amp) => `M0,${yB} ` + Array.from({ length: 12 }, (_, i) => {
    const x0 = (i / 12) * W, x1 = ((i + 0.5) / 12) * W, x2 = ((i + 1) / 12) * W;
    return `C${x0 + W / 24},${yB - amp} ${x1 - W / 24},${yB + amp} ${x2},${yB}`;
  }).join(" ") + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow: "hidden", height: H, position: "absolute", left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx1 }] }}>
        <Svg width={W} height={H}><Path d={mkW(28, 12)} fill="rgba(255,255,255,0.18)" /></Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx2 }] }}>
        <Svg width={W} height={H}><Path d={mkW(38, 8)} fill="rgba(255,255,255,0.10)" /></Svg>
      </Animated.View>
    </View>
  );
}

// ── Pollen ─────────────────────────────────────────────────────
function Pollen({ x, delay, dur }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(a, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])).start();
  }, []);
  const ty = a.interpolate({ inputRange: [0, 1], outputRange: [0, -80] });
  const op = a.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.4, 0.15, 0] });
  const sc = a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1, 0.2] });
  return (
    <Animated.View style={{
      position: "absolute", left: x, bottom: 20,
      width: 5, height: 5, borderRadius: 2.5,
      backgroundColor: "rgba(255,255,255,0.55)",
      transform: [{ translateY: ty }, { scale: sc }], opacity: op,
    }} />
  );
}

// ── Section Label ──────────────────────────────────────────────
function SectionLabel({ label }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <LinearGradient colors={[T.teal600, T.green500]} style={{ width: 4, height: 16, borderRadius: 2 }} />
      <Text style={{ fontSize: 12, fontWeight: "800", color: T.textDark, letterSpacing: 0.8, textTransform: "uppercase", fontFamily: MONO }}>{label}</Text>
    </View>
  );
}

// ── Progress Tracker ───────────────────────────────────────────
function OrderProgress({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  if (status === "cancelled") {
    return (
      <View style={[s.progressWrap, { backgroundColor: T.redBg, borderColor: "#FECACA" }]}>
        <Ionicons name="close-circle" size={20} color={T.red} />
        <Text style={[s.progressCancelTxt]}>This order was cancelled.</Text>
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
                done    && { backgroundColor: T.green800, borderColor: T.green800 },
                current && { borderColor: T.green800 },
              ]}>
                <Ionicons
                  name={done ? "checkmark" : st.icon}
                  size={14}
                  color={done ? T.white : T.mutedXlt}
                />
              </View>
              <Text style={[s.progressLabel, done && { color: T.green800, fontWeight: "700" }]}>
                {st.label}
              </Text>
            </View>
            {i < steps.length - 1 && (
              <View style={[s.progressLine, cfg.step > i && { backgroundColor: T.green800 }]} />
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
      <Text style={[s.receiptLabel, bold && { fontWeight: "800", color: T.textDark }]}>{label}</Text>
      <Text style={[
        s.receiptValue,
        bold  && { fontWeight: "900", color: T.ink },
        large && { fontSize: 16 },
        color && { color },
      ]}>{value}</Text>
    </View>
  );
}

function OrderCard({ order, onPress }) {
  const cfg    = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const fadeAn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAn, { toValue: 1, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{ opacity: fadeAn }}>
      <TouchableOpacity style={s.orderCard} activeOpacity={0.75} onPress={() => onPress(order)}>
        {/* color bar */}
        <View style={[s.orderCardBar, { backgroundColor: cfg.color }]} />
        <View style={{ flex: 1, paddingLeft: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <Text style={s.orderCardId}>Order #{order.id}</Text>
            <View style={[s.statusChip, { backgroundColor: cfg.bg }]}>
              <Ionicons name={cfg.icon} size={11} color={cfg.color} style={{ marginRight: 4 }} />
              <Text style={[s.statusChipTxt, { color: cfg.color }]}>{cfg.label}</Text>
            </View>
          </View>
          <Text style={s.orderCardBranch}>{order.branch} · {order.brand}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
            <Text style={s.orderCardDate}>{new Date(order.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}</Text>
            <Text style={s.orderCardTotal}>₱{parseFloat(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={16} color={T.mutedXlt} style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Order Detail Modal ─────────────────────────────────────────
function OrderDetailView({ order, onClose }) {
  const cfg   = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const items = Array.isArray(order.items)
    ? order.items
    : (typeof order.items === "string" ? JSON.parse(order.items) : []);

  const subtotal = items.reduce((sum, it) => sum + (parseFloat(it.price) * parseInt(it.qty || 1)), 0);
  const date     = new Date(order.created_at);

  const [markingReceived, setMarkingReceived] = useState(false); // NEW

  const handleMarkReceived = async () => {
    setMarkingReceived(true); // NEW
    try {
      const userId = await AsyncStorage.getItem("userId");
      await apiFetch(`/orders/${order.id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: "received",
          performed_by: order.user_name,
          performed_by_role: "Franchisee", // or pull the actual logged-in role
        }),
      });
      onClose(); // or update local state + refetch
    } catch (e) {
      console.log("Mark received failed:", e);
    } finally {
      setMarkingReceived(false); // NEW
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} showsVerticalScrollIndicator={false}>

      {/* ── Header ── */}
      <LinearGradient
        colors={["#C9A84C", "#B8973A", "#D4B86A"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={s.detailHeader}
      >
        <WaveLayer />
        {[20, 70, 130, 190, 250].map((x, i) => (
          <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
        ))}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={onClose} style={s.backBtn}>
            <Ionicons name="arrow-back" size={20} color={T.white} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.detailEyebrow}>IFRANCHISE</Text>
            <Text style={s.detailTitle}>Order #{order.id}</Text>
            <Text style={s.detailSub}>{order.branch} · {order.brand}</Text>
          </View>
          <View style={[s.statusChip, { backgroundColor: "rgba(255,255,255,0.25)", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" }]}>
            <Ionicons name={cfg.icon} size={11} color={T.white} style={{ marginRight: 4 }} />
            <Text style={[s.statusChipTxt, { color: T.white }]}>{cfg.label}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={{ padding: 20, gap: 16 }}>

        {/* ── Progress ── */}
        <View style={s.card}>
          <SectionLabel label="Order Status" />
          <View style={{ marginTop: 16 }}>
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
        </View>

        {/* ── Delivery Info ── */}
        <View style={s.card}>
          <SectionLabel label="Delivery Info" />
          <View style={{ marginTop: 12, gap: 8 }}>
            <View style={s.infoRow}>
              <Ionicons name="location-outline" size={14} color={T.teal600} />
              <Text style={s.infoTxt}>{order.address || "No address provided"}</Text>
            </View>
            <View style={s.infoRow}>
              <Ionicons name="call-outline" size={14} color={T.teal600} />
              <Text style={s.infoTxt}>{order.phone || "No phone provided"}</Text>
            </View>
            <View style={s.infoRow}>
              <Ionicons name="calendar-outline" size={14} color={T.teal600} />
              <Text style={s.infoTxt}>
                Placed on {date.toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </Text>
            </View>
            <View style={s.infoRow}>
              <Ionicons name="time-outline" size={14} color={T.teal600} />
              <Text style={s.infoTxt}>
                {date.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Receipt ── */}
        <View style={s.card}>
          {/* receipt header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <SectionLabel label="Receipt" />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: T.green50, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: T.green100 }}>
              <Ionicons name="receipt-outline" size={12} color={T.green800} />
              <Text style={{ fontSize: 10, fontWeight: "800", color: T.green800, fontFamily: MONO }}>OFFICIAL</Text>
            </View>
          </View>

          {/* store info */}
          <View style={s.receiptHeader}>
            <Text style={s.receiptStoreName}>iFranchise</Text>
            <Text style={s.receiptStoreSub}>{order.branch} · {order.brand}</Text>
            <Text style={s.receiptStoreSub}>Order #{order.id}</Text>
            <Text style={s.receiptStoreSub}>{date.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" })} {date.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}</Text>
          </View>

          {/* divider */}
          <View style={s.receiptDividerDash} />

          {/* items */}
          <View style={{ gap: 6, marginBottom: 12 }}>
            {items.map((item, i) => {
              const qty      = parseInt(item.qty || 1);
              const price    = parseFloat(item.price || 0);
              const lineTotal = price * qty;
              return (
                <View key={i} style={s.receiptItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.receiptItemName}>{item.name}</Text>
                    {item.unit && (
                      <Text style={s.receiptItemUnit}>{item.unit}</Text>
                    )}
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={s.receiptItemQty}>x{qty} @ ₱{price.toFixed(2)}</Text>
                    <Text style={s.receiptItemTotal}>₱{lineTotal.toLocaleString("en-PH", { minimumFractionDigits: 2 })}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* divider */}
          <View style={s.receiptDividerDash} />

          {/* totals */}
          <View style={{ gap: 4, marginTop: 8 }}>
            <ReceiptRow label="Subtotal" value={`₱${subtotal.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`} />
            <ReceiptRow label="Delivery Fee" value="₱0.00" color={T.green600} />
            <View style={[s.receiptDividerDash, { marginVertical: 6 }]} />
            <ReceiptRow
              label="TOTAL"
              value={`₱${parseFloat(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`}
              bold large
            />
          </View>

          {/* footer */}
          <View style={s.receiptFooter}>
            <Text style={s.receiptFooterTxt}>Thank you for your order!</Text>
            <Text style={s.receiptFooterSub}>iFranchise Mobile Shop</Text>
          </View>
        </View>

      </View>
    </ScrollView>
  );
}

// ── Main Screen ────────────────────────────────────────────────
export default function OrderDetailsScreen({ navigation, route }) {
  const [orders, setOrders]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [filter, setFilter]           = useState(route?.params?.status || "all");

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
      // backend returns all orders; filter by user_id client-side if needed
      // or add ?userId param to your /orders endpoint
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

  if (selectedOrder) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar barStyle="light-content" backgroundColor={T.gold2} />
        <OrderDetailView order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      </View>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={T.gold2} />

      {/* ── Header ── */}
      <LinearGradient
        colors={["#C9A84C", "#B8973A", "#D4B86A"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={s.header}
      >
        <WaveLayer />
        {[28, 75, 130, 188, 248, 305].map((x, i) => (
          <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
        ))}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={20} color={T.white} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.detailEyebrow}>IFRANCHISE</Text>
            <Text style={s.detailTitle}>My Orders</Text>
            <Text style={s.detailSub}>{filtered.length} order{filtered.length !== 1 ? "s" : ""}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Filter tabs ── */}
      <View style={s.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 12 }}>
          {FILTERS.map(f => (
            <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)} activeOpacity={0.8}>
              {filter === f.key ? (
                <LinearGradient colors={[T.green800, T.teal600]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.filterOn}>
                  <Text style={s.filterOnTxt}>{f.label}</Text>
                </LinearGradient>
              ) : (
                <View style={s.filterOff}>
                  <Text style={s.filterOffTxt}>{f.label}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── List ── */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={T.teal600} />
          <Text style={{ marginTop: 12, fontSize: 12, color: T.muted, fontFamily: MONO }}>Loading orders…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.emptyWrap}>
          <View style={s.emptyIconWrap}>
            <Ionicons name="cube-outline" size={36} color={T.border} />
          </View>
          <Text style={s.emptyTitle}>No orders yet</Text>
          <Text style={s.emptySub}>Your orders will appear here{"\n"}once you place them.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, gap: 10 }}
          refreshing={loading}
          onRefresh={loadOrders}
        >
          {filtered.map(order => (
            <OrderCard key={order.id} order={order} onPress={setSelectedOrder} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },

  header: {
    paddingTop: Platform.OS === "ios" ? 54 : 32,
    paddingBottom: 30, paddingHorizontal: 22, overflow: "hidden",
  },
  receiveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.green800, borderRadius: 14, paddingVertical: 12, marginTop: 12,
  },
receiveBtnTxt: { color: T.white, fontWeight: "800", fontSize: 13 },
  detailHeader: {
    paddingTop: Platform.OS === "ios" ? 54 : 32,
    paddingBottom: 30, paddingHorizontal: 22, overflow: "hidden",
  },
  detailEyebrow: { fontSize: 9, fontWeight: "700", color: "rgba(255,255,255,0.65)", letterSpacing: 2.5, fontFamily: MONO },
  detailTitle:   { fontSize: 20, fontWeight: "900", color: T.white, letterSpacing: -0.4, marginTop: 1 },
  detailSub:     { fontSize: 11, color: "rgba(255,255,255,0.75)", fontFamily: MONO, marginTop: 2 },

  backBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.3)",
  },

  filterWrap:    { backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border },
  filterOn:      { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20 },
  filterOnTxt:   { fontSize: 11.5, fontWeight: "800", color: T.white, fontFamily: MONO },
  filterOff:     { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, backgroundColor: T.green50, borderWidth: 1, borderColor: T.green100 },
  filterOffTxt:  { fontSize: 11.5, fontWeight: "600", color: T.muted, fontFamily: MONO },

  // order list card
  orderCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: T.white, borderRadius: 16,
    borderWidth: 1, borderColor: T.border,
    padding: 14, overflow: "hidden",
    shadowColor: T.green800, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  orderCardBar:    { width: 4, height: "100%", borderRadius: 2, position: "absolute", left: 0, top: 0, bottom: 0 },
  orderCardId:     { fontSize: 13, fontWeight: "800", color: T.ink },
  orderCardBranch: { fontSize: 11, color: T.muted, fontFamily: MONO },
  orderCardDate:   { fontSize: 10, color: T.mutedXlt, fontFamily: MONO },
  orderCardTotal:  { fontSize: 14, fontWeight: "900", color: T.green800 },

  statusChip:    { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusChipTxt: { fontSize: 10, fontWeight: "800", fontFamily: MONO },

  // detail card
  card: {
    backgroundColor: T.white, borderRadius: 20,
    borderWidth: 1, borderColor: T.border, padding: 16,
    shadowColor: T.green800, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07, shadowRadius: 10, elevation: 3,
  },

  // progress
  progressWrap:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4, paddingVertical: 8, gap: 4 },
  progressStep:      { alignItems: "center", gap: 6, flex: 1 },
  progressCircle:    { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: T.border, backgroundColor: T.white, alignItems: "center", justifyContent: "center" },
  progressLine:      { flex: 1, height: 2, backgroundColor: T.border, marginBottom: 20 },
  progressLabel:     { fontSize: 10, color: T.mutedXlt, fontFamily: MONO, textAlign: "center" },
  progressCancelTxt: { fontSize: 13, fontWeight: "700", color: T.red, marginLeft: 8 },

  // delivery info
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  infoTxt: { fontSize: 13, color: T.textDark, flex: 1, lineHeight: 18 },

  // receipt
  receiptHeader:     { alignItems: "center", paddingVertical: 12 },
  receiptStoreName:  { fontSize: 18, fontWeight: "900", color: T.ink, letterSpacing: -0.3 },
  receiptStoreSub:   { fontSize: 11, color: T.muted, fontFamily: MONO, marginTop: 2 },
  receiptDividerDash:{ borderBottomWidth: 1, borderBottomColor: T.border, borderStyle: "dashed", marginVertical: 4 },

  receiptItemRow:    { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  receiptItemName:   { fontSize: 13, fontWeight: "700", color: T.textDark, flex: 1 },
  receiptItemUnit:   { fontSize: 10, color: T.muted, fontFamily: MONO },
  receiptItemQty:    { fontSize: 11, color: T.muted, fontFamily: MONO, textAlign: "right" },
  receiptItemTotal:  { fontSize: 13, fontWeight: "800", color: T.ink, textAlign: "right" },

  receiptRow:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 2 },
  receiptLabel: { fontSize: 13, color: T.muted },
  receiptValue: { fontSize: 13, color: T.ink, fontWeight: "700", fontFamily: MONO },

  receiptFooter:    { alignItems: "center", paddingTop: 16, gap: 2 },
  receiptFooterTxt: { fontSize: 12, fontWeight: "700", color: T.muted },
  receiptFooterSub: { fontSize: 10, color: T.mutedXlt, fontFamily: MONO },

  // empty state
  emptyWrap:     { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  emptyIconWrap: { width: 72, height: 72, borderRadius: 22, backgroundColor: T.green50, borderWidth: 1.5, borderColor: T.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  emptyTitle:    { fontSize: 15, fontWeight: "800", color: T.textDark, marginBottom: 8 },
  emptySub:      { fontSize: 12, color: T.muted, textAlign: "center", lineHeight: 18 },
});