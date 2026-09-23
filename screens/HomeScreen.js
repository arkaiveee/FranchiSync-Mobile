import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Dimensions, Animated, Easing, Platform, StatusBar,
  TextInput, ActivityIndicator, FlatList, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path, Line, Rect, Text as SvgText, G,
} from 'react-native-svg';
import LoginNotificationBanner, { useLoginNotification } from "./Loginnotificationbanner";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../api/api';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";

const { width } = Dimensions.get('window');

// ─── Fonts ─────────────────────────────────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

// ─── Brand palette (aligned with Login / Splash / Shop / Announcements) ──────
const T = {
  green900: '#2c5c16', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833', green400: '#7fc94f',
  green200: '#bfe3a0', green100: '#dcefc9', green50:  '#f1f8e8',
  teal800:  '#a9822c', teal700:  '#c0983a', teal600:  '#d4a63c',
  teal200:  '#eedaab', teal100:  '#f6ecd2', teal50:   '#fbf3df',
  yellow: '#d4a63c', yellowBg: '#fbf3df',
  gold: '#d4a63c',   goldBg:   '#fbf3df',
  blue: '#3B82F6',   blueBg:   '#EFF6FF',
  orange: '#b45309', orangeBg: '#FFFBEB',
  red: '#dc2626',    redBg:    '#FEF2F2',
  purple: '#8B5CF6', purpleBg: '#F5F3FF',
  white:    '#FFFFFF', offWhite: '#F8FFFE',
  bg:       '#FFFFFF', border:   'rgba(44,92,22,0.14)', border2:  'rgba(44,92,22,0.22)',
  ink:      '#2c5c16', textDark: '#2c5c16', textMid:  '#3b791e',
  muted:    'rgba(44,92,22,0.62)', mutedLt:  'rgba(44,92,22,0.38)', mutedXlt: 'rgba(44,92,22,0.3)',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtPeso = (n) =>
  '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Whole-number peso, e.g. ₱1,234 — no cents, no floating-point mess
const fmtWhole = (n) => '₱' + Math.round(Number(n) || 0).toLocaleString('en-PH');
// Plain rounded magnitude for chart axis labels — no currency symbol, whole numbers only
const fmtAxis = (n) => {
  const r = Math.round(Number(n) || 0);
  if (r >= 1_000_000) return (r / 1_000_000).toFixed(1) + 'M';
  if (r >= 1_000) return Math.round(r / 1000) + 'k';
  return String(r);
};
const fmtShort = fmtAxis;

// ─── Pollen / WaveLayer ───────────────────────────────────────────────────────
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
  const op = a.interpolate({ inputRange: [0, .1, .8, 1], outputRange: [0, .5, .2, 0] });
  const sc = a.interpolate({ inputRange: [0, .5, 1], outputRange: [.5, 1, .2] });
  return <Animated.View style={{ position: 'absolute', left: x, bottom: 16, width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(255,255,255,0.6)', transform: [{ translateY: ty }, { scale: sc }], opacity: op }} />;
}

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
    `M0,${yB} ` + Array.from({ length: 12 }, (_, i) => {
      const x0 = (i / 12) * W, x1 = ((i + .5) / 12) * W, x2 = ((i + 1) / 12) * W;
      return `C${x0 + W / 24},${yB - amp} ${x1 - W / 24},${yB + amp} ${x2},${yB}`;
    }).join(' ') + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow: 'hidden', height: H, position: 'absolute', left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Animated.View style={{ position: 'absolute', transform: [{ translateX: tx1 }] }}>
        <Svg width={W} height={H}><Path d={mkW(24, 10)} fill="rgba(255,255,255,0.20)" /></Svg>
      </Animated.View>
      <Animated.View style={{ position: 'absolute', transform: [{ translateX: tx2 }] }}>
        <Svg width={W} height={H}><Path d={mkW(32, 7)} fill="rgba(255,255,255,0.12)" /></Svg>
      </Animated.View>
    </View>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, icon, accentColor, bgColor, delay = 0, loading = false }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{ flex: 1, opacity: anim, transform: [{ scale: anim }] }}>
      <View style={[kS.card, { borderColor: accentColor + '40' }]}>
        <View style={[kS.icon, { backgroundColor: bgColor || accentColor + '18', borderColor: accentColor + '35' }]}>
          <Ionicons name={icon} size={15} color={accentColor} />
        </View>
        <Text style={kS.lbl}>{label}</Text>
        {loading
          ? <ActivityIndicator size="small" color={accentColor} style={{ marginTop: 4 }} />
          : <Text style={[kS.val, { color: accentColor }]}>{value}</Text>}
        {sub ? <Text style={kS.sub}>{sub}</Text> : null}
      </View>
    </Animated.View>
  );
}
const kS = StyleSheet.create({
  card: { backgroundColor: T.white, borderRadius: 16, padding: 13, borderWidth: 1.2, alignItems: 'flex-start', shadowColor: T.green800, shadowOffset: { width: 0, height: 3 }, shadowOpacity: .06, shadowRadius: 7, elevation: 3 },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 9 },
  lbl:  { fontSize: 9, color: T.mutedLt, letterSpacing: .8, textTransform: 'uppercase', marginBottom: 4, fontFamily: BOLD },
  val:  { fontSize: 16, letterSpacing: -.4, fontFamily: BOLD },
  sub:  { fontSize: 9.5, color: T.muted, marginTop: 3, fontFamily: MONO },
});

// ─── Section Label ────────────────────────────────────────────────────────────
function SectionLabel({ label, sub, action, actionLabel }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <LinearGradient colors={[T.green700, T.teal600]} style={{ width: 4, height: 14, borderRadius: 2 }} />
          <Text style={{ fontSize: 11.5, color: T.textDark, letterSpacing: .6, textTransform: 'uppercase', fontFamily: BOLD }}>{label}</Text>
        </View>
        {action && (
          <TouchableOpacity onPress={action}>
            <Text style={{ fontSize: 11, color: T.green700, fontFamily: BOLD }}>{actionLabel}</Text>
          </TouchableOpacity>
        )}
      </View>
      {sub ? <Text style={{ fontSize: 10.5, color: T.muted, marginTop: 3, marginLeft: 12, fontFamily: MONO }}>{sub}</Text> : null}
    </View>
  );
}

// ─── Insight bullet (shared by Sales Trend / Prescriptive / Sales vs Stock) ──
function InsightBullet({ icon, color, bg, text }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: bg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 }}>
      <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: T.white, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
        <Ionicons name={icon} size={12} color={color} />
      </View>
      <Text style={{ flex: 1, fontSize: 12, color: T.textDark, lineHeight: 17, fontFamily: MONO }}>{text}</Text>
    </View>
  );
}

const REC_STYLE = {
  success: { color: T.green600, bg: T.green50, icon: 'trending-up' },
  warning: { color: T.orange,   bg: T.orangeBg, icon: 'alert-circle' },
  info:    { color: T.teal800,  bg: T.teal50,   icon: 'information-circle' },
};

// ─── Preset tabs (used across chart-backed sections) ─────────────────────────
const PRESETS = [
  { key: 'day', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const cS = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', marginTop: 14, backgroundColor: T.green50, borderRadius: 13, paddingVertical: 11, borderWidth: 1, borderColor: T.green100 },
  item:  { flex: 1, alignItems: 'center' },
  div:   { width: 1, height: 26, backgroundColor: T.green100 },
  lbl:   { fontSize: 8, color: T.mutedLt, letterSpacing: .8, marginBottom: 4, fontFamily: BOLD, textTransform: 'uppercase' },
  val:   { fontSize: 11.5, fontFamily: BOLD },
});

// ─── Transaction Row ──────────────────────────────────────────────────────────
function TxRow({ tx }) {
  const payColor = tx.payment_method === 'Cash' ? T.green700 : tx.payment_method === 'GCash' ? T.blue : T.purple;
  const payBg    = tx.payment_method === 'Cash' ? T.green50  : tx.payment_method === 'GCash' ? T.blueBg : T.purpleBg;
  return (
    <View style={txS.row}>
      <View style={{ flex: 1 }}>
        <Text style={txS.id}>#{tx.id}</Text>
        <Text style={txS.date}>{new Date(tx.created_at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
        <Text style={txS.cashier}>{tx.cashier} · {(tx.items || []).length} item(s)</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Text style={txS.total}>{fmtPeso(tx.total)}</Text>
        <View style={[txS.badge, { backgroundColor: payBg }]}>
          <Text style={[txS.badgeTxt, { color: payColor }]}>{tx.payment_method}</Text>
        </View>
      </View>
    </View>
  );
}
const txS = StyleSheet.create({
  row:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: T.green50 },
  id:       { fontSize: 10.5, color: T.mutedXlt, fontFamily: MONO },
  date:     { fontSize: 10.5, color: T.muted, marginTop: 2, fontFamily: MONO },
  cashier:  { fontSize: 11.5, color: T.textDark, marginTop: 2, fontFamily: BOLD },
  total:    { fontSize: 14, color: T.green700, fontFamily: BOLD },
  badge:    { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3 },
  badgeTxt: { fontSize: 9.5, fontFamily: BOLD },
});

// ─── Main HomeScreen ──────────────────────────────────────────────────────────
export default function HomeScreen({ navigation }) {
  const today = new Date();

  const { bannerNotif, clearBanner, fetchAndShow } = useLoginNotification();
  const [unreadCount, setUnreadCount] = useState(0);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // Smooth header entrance — presentation only
  const headerAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, []);

  // ── User ──
  const [user, setUser] = useState(null);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const userId = await AsyncStorage.getItem('userId');
        if (!userId) return;
         const userStr = await AsyncStorage.getItem('@user');
      const cachedUser = userStr ? JSON.parse(userStr) : null;
      setBrand(cachedUser?.brand || "");

      fetchAndShow(userId);
      const data = await apiFetch(`/api/users/${userId}`, { method: 'GET' });
      setUser(data);

        const notifs = await apiFetch(`/notifications?userId=${userId}`, { method: 'GET' });
        if (Array.isArray(notifs)) {
          setUnreadCount(notifs.filter(n => !n.is_read).length);
        }
      } catch (e) {
        console.log('loadUser error:', e);
      }
    };
    loadUser();
  }, []);
  const userBranch = (user?.branch || '').trim();
  const [brand, setBrand] = useState("");

  // ── Transactions ──
  const [transactions, setTransactions] = useState([]);
  const fetchTransactions = useCallback(async () => {
    try {
      const d = await apiFetch('/transactions', { method: 'GET' });
      setTransactions(Array.isArray(d) ? d : []);
    } catch {}
  }, []);
  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  // ── Date preset ──
  const [preset, setPreset] = useState('month');

  // ── Server KPIs ──
  const [kpiData,    setKpiData]    = useState(null);
  const [kpiLoading, setKpiLoading] = useState(false);
  const fetchKpis = useCallback(async () => {
    if (!userBranch) return;
    setKpiLoading(true);
    try {
      const params = new URLSearchParams({ preset, branch: userBranch });
      const data = await apiFetch(`/dashboard/stats?${params}`, { method: 'GET' });
      if (!data.error) setKpiData(data);
    } catch {}
    setKpiLoading(false);
  }, [preset, userBranch]);
  useEffect(() => { fetchKpis(); }, [fetchKpis]);

  // ── Branch-filtered transactions ──
  const myTransactions = useMemo(() =>
    transactions.filter(tx =>
      (tx.branch || '').trim().toLowerCase() === userBranch.toLowerCase()
    ), [transactions, userBranch]);

  // ── Today quick stats ──
  const todayStr     = today.toISOString().slice(0, 10);
  const todaySales   = myTransactions.filter(tx => (tx.created_at || '').startsWith(todayStr));
  const todayRevenue = todaySales.reduce((s, tx) => s + Number(tx.total || 0), 0);
  const avgOrder     = todaySales.length ? todayRevenue / todaySales.length : 0;

  // ── Chart derived (Sales Trend) ──
  const chartData = useMemo(() => {
    const now = new Date();
    const filtered = myTransactions.filter(tx => {
      const d = new Date(tx.created_at);
      if (preset === 'day')   return d.toDateString() === now.toDateString();
      if (preset === 'week') {
        const start = new Date(now); start.setDate(now.getDate() - now.getDay()); start.setHours(0, 0, 0, 0);
        const end   = new Date(start); end.setDate(start.getDate() + 6); end.setHours(23, 59, 59, 999);
        return d >= start && d <= end;
      }
      if (preset === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      if (preset === 'year')  return d.getFullYear() === now.getFullYear();
      return true;
    });
    const grouped = {};
    filtered.forEach(tx => {
      const d = new Date(tx.created_at);
      let label;
      if (preset === 'day')   label = `${d.getHours()}:00`;
      if (preset === 'week')  label = d.toLocaleDateString('en-US', { weekday: 'short' });
      if (preset === 'month') label = `${d.getDate()}`;
      if (preset === 'year')  label = d.toLocaleDateString('en-US', { month: 'short' });
      grouped[label] = (grouped[label] || 0) + Number(tx.total || 0);
    });
    const labels = Object.keys(grouped);
    const values = labels.map(l => grouped[l]);
    return { labels, values };
  }, [myTransactions, preset]);

  const { labels, values } = chartData;
  const total    = values.reduce((a, b) => a + b, 0);
  const avg      = values.length ? Math.round(total / values.length) : 0;
  const low      = values.length ? Math.min(...values) : 0;
  const peak     = values.length ? Math.max(...values) : 0;
  const peakIdx  = values.indexOf(peak);
  const peakLbl  = labels[peakIdx] || '—';
  const pct      = values.length > 1 && values[0] > 0
    ? (((values[values.length - 1] - values[0]) / values[0]) * 100).toFixed(1) : '0.0';
  const trending = Number(pct) >= 0;

  const presetLabel = { day: 'Today', week: 'This Week', month: 'This Month', year: 'This Year' }[preset];

  // ─── Chart geometry — bar chart, chosen over a line here because each
  // interval (day/date/month) is a discrete bucket, not a continuous
  // measurement, so a bar per interval reads its exact value far more
  // clearly than a line implies a trend *between* buckets. ─────────────────
  const CW    = width - 64;
  const CH    = 190;
  const PL    = 40, PR = 8, PT = 34, PB = 28;
  const plotW = CW - PL - PR;
  const plotH = CH - PT - PB;
  const maxV  = peak > 0 ? peak * 1.15 : 1;

  const bars = useMemo(() => {
    const n = Math.max(values.length, 1);
    const slot = plotW / n;
    const barW = Math.max(10, Math.min(28, slot * 0.55));
    return values.map((v, i) => {
      const barH = Math.max(3, (v / maxV) * plotH);
      return {
        x: PL + i * slot + (slot - barW) / 2,
        y: PT + plotH - barH,
        width: barW,
        height: barH,
        centerX: PL + i * slot + slot / 2,
        v: Math.round(v),
        label: labels[i],
        slotX: PL + i * slot,
        slotW: slot,
      };
    });
  }, [values, labels, maxV, plotH, plotW, PL, PT]);

  // Clean 3-line reference grid: 0 / mid / max, whole numbers only
  const yTicks = useMemo(() =>
    [0, 0.5, 1].map(t => ({ y: PT + plotH - t * plotH, label: fmtAxis(t * maxV) })),
    [maxV, PT, plotH]
  );
  const step = labels.length > 8 ? 3 : labels.length > 5 ? 2 : 1;

  // Tap a bar to inspect it — defaults to the peak bar so there's always
  // a clear callout on screen without the user needing to tap anything.
  const [selectedIdx, setSelectedIdx] = useState(null);
  useEffect(() => { setSelectedIdx(null); }, [preset, userBranch]);
  const activeIdx = selectedIdx != null && bars[selectedIdx] ? selectedIdx : peakIdx;
  const activeBar = bars[activeIdx];

  // ── Sales Trend "Key Observations" — mirrors the web Sales Trend Analysis bullets ──
  const trendInsights = useMemo(() => {
    if (total <= 0) return [];
    const list = [
      {
        icon: 'stats-chart', color: T.green700, bg: T.green50,
        text: `Total revenue for ${presetLabel} is ${fmtPeso(total)} at ${userBranch || 'this branch'}.`,
      },
      {
        icon: 'flash', color: T.gold, bg: T.goldBg,
        text: `Peak revenue of ${fmtPeso(peak)} was recorded on ${peakLbl}, ${fmtPeso(Math.max(peak - avg, 0))} above the period average.`,
      },
      {
        icon: trending ? 'arrow-up' : 'arrow-down', color: trending ? T.green600 : T.red, bg: trending ? T.green50 : T.redBg,
        text: `Revenue is trending ${trending ? 'upward' : 'downward'} at ${trending ? '+' : ''}${pct}% from the start to the end of this period.`,
      },
    ];
    if (avg > 0) {
      list.push({
        icon: 'bar-chart', color: T.blue, bg: T.blueBg,
        text: `Average revenue per interval is ${fmtPeso(avg)} across ${labels.length} data point${labels.length !== 1 ? 's' : ''}.`,
      });
    }
    if (low < avg * 0.5 && low > 0) {
      list.push({
        icon: 'alert-circle', color: T.orange, bg: T.orangeBg,
        text: `The lowest interval was ${fmtPeso(low)} — well below average, worth a closer look.`,
      });
    }
    return list;
  }, [total, peak, avg, low, peakLbl, pct, trending, presetLabel, userBranch, labels.length]);

  // ── Prescriptive Analysis (real AI backend, insights only — no chart) ──
  const [analysis, setAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [lastRun, setLastRun] = useState(null);

  const runAIAnalysis = async () => {
    if (!myTransactions.length) { setAiError('No transaction data available.'); return; }
    setAiLoading(true);
    setAiError(null);
    try {
      const data = await apiFetch('/ai/dashboard-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactions: myTransactions,
          preset,
          filterLabel: userBranch || 'My Branch',
        }),
      });
      if (data.success) {
        setAnalysis(data.analysis);
        setLastRun(new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }));
      } else {
        setAiError(data.error || 'Analysis failed.');
      }
    } catch (e) {
      setAiError('Could not reach the AI service.');
    } finally {
      setAiLoading(false);
    }
  };

  // ── Sales vs Stock (live data, insights only — no chart) ──
  const [stockData, setStockData] = useState(null);
  const [ingredients, setIngredients] = useState([]);
  const [stockLoading, setStockLoading] = useState(false);

  const fetchStockAnalytics = useCallback(async () => {
    if (!userBranch) return;
    setStockLoading(true);
    try {
      const params = new URLSearchParams({ preset, branch: userBranch });
      const [analytics, ingr] = await Promise.all([
        apiFetch(`/dashboard/product-analytics?${params}`, { method: 'GET' }),
        apiFetch('/ingredients', { method: 'GET' }),
      ]);
      setStockData(analytics && !analytics.error ? analytics : null);
      setIngredients(Array.isArray(ingr) ? ingr : []);
    } catch (e) {
      console.log('stock analytics error:', e);
    } finally {
      setStockLoading(false);
    }
  }, [preset, userBranch]);
  useEffect(() => { fetchStockAnalytics(); }, [fetchStockAnalytics]);

  const stockInsights = useMemo(() => {
    if (!stockData) return null;
    const norm = v => String(v || '').trim().toLowerCase();
    const top10 = Array.isArray(stockData.top10) ? stockData.top10 : [];
    const fast  = Array.isArray(stockData.fastMoving) ? stockData.fastMoving : [];
    const slow  = Array.isArray(stockData.slowMoving) ? stockData.slowMoving : [];
    const totalSKUs = stockData.totalProducts ?? 0;

    const list = [];
    if (totalSKUs > 0) {
      list.push({
        icon: 'layers', color: T.green700, bg: T.green50,
        text: `${totalSKUs} product${totalSKUs !== 1 ? 's' : ''} tracked this ${presetLabel.toLowerCase()} — ${fast.length} fast mover${fast.length !== 1 ? 's' : ''}, ${slow.length} slow mover${slow.length !== 1 ? 's' : ''}.`,
      });
    }
    if (top10[0]) {
      list.push({
        icon: 'trophy', color: T.gold, bg: T.goldBg,
        text: `${top10[0].name} is the top seller, generating ${fmtPeso(top10[0].totalRevenue)} in revenue this period.`,
      });
    }

    const critical = [];
    [...top10, ...fast, ...slow].forEach(p => {
      const inv = ingredients.find(i => norm(i?.name) === norm(p?.name) && (!userBranch || i?.branch === userBranch));
      if (inv) {
        const stock = Number(inv.stock ?? 0);
        const reorder = Number(inv.min_stock ?? 0);
        if (stock <= reorder && !critical.includes(p.name)) critical.push(p.name);
      }
    });
    if (critical.length) {
      list.push({
        icon: 'warning', color: T.red, bg: T.redBg,
        text: `${critical.slice(0, 3).join(', ')}${critical.length > 3 ? ` and ${critical.length - 3} more` : ''} ${critical.length === 1 ? 'is' : 'are'} at or below reorder point — restock soon.`,
      });
    } else if (totalSKUs > 0) {
      list.push({
        icon: 'checkmark-circle', color: T.green600, bg: T.green50,
        text: 'No products are currently at critical stock levels.',
      });
    }
    if (slow.length > 0) {
      list.push({
        icon: 'trending-down', color: T.orange, bg: T.orangeBg,
        text: `${slow.length} product${slow.length !== 1 ? 's are' : ' is'} moving slowly — consider a promo or reduced reordering.`,
      });
    }
    return list;
  }, [stockData, ingredients, presetLabel, userBranch]);

  const [txExpanded, setTxExpanded] = useState(true);
  const chevronAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(chevronAnim, {
      toValue: txExpanded ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [txExpanded]);
  const chevronRotate = chevronAnim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });

  if (!fontsLoaded) return null;

  const headerTopPad = Platform.OS === 'ios' ? 74 : (StatusBar.currentHeight || 24) + 34;

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <LoginNotificationBanner
        notification={bannerNotif}
        onDismiss={clearBanner}
        onPress={() => {
          clearBanner();
          setUnreadCount(prev => Math.max(0, prev - 1));
          navigation.navigate('Notifications', { highlightId: bannerNotif.id });
        }}
      />

      {/* ── Header — full-bleed, flush with the top edge, aligned with Shop/Announcements ── */}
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
          {[24, 68, 120, 175, 232, 286].map((x, i) => (
            <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
          ))}
          <View style={s.headerTop}>
            <View>
             <Text style={s.eyebrow}>{brand ? brand.toUpperCase() : "IFRANCHISE"}</Text>
              <Text style={s.headerTitle}>Welcome back</Text>
              {user ? (
                <Text style={s.headerSub}>
                  {user.firstName
                    ? `${user.firstName} ${user.lastName}`.trim()
                    : user.name || '—'} · {user.branch || '—'}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={s.iconBtn}
              activeOpacity={0.8}
              onPress={() => {
                setUnreadCount(prev => Math.max(0, prev - 1));
                navigation?.navigate('Notifications');
              }}
            >
              <Ionicons name="notifications-outline" size={17} color={T.white} />
              {unreadCount > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </Animated.View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>

        {/* ── KPI Cards (Today + Monthly) ── */}
        <View style={s.section}>
          <SectionLabel label="Today's Snapshot" />
          <View style={{ flexDirection: 'row', gap: 9, marginBottom: 9 }}>
            <KpiCard label="Today's Revenue"    value={fmtPeso(todayRevenue)}  icon="cash-outline"         accentColor={T.green700} bgColor={T.green50}  delay={0}   sub={`${todaySales.length} transactions`} />
            <KpiCard label="Avg Order Value"    value={fmtPeso(avgOrder)}      icon="receipt-outline"      accentColor={T.orange}   bgColor={T.orangeBg} delay={70}  sub="Today per transaction" />
          </View>
          <View style={{ flexDirection: 'row', gap: 9 }}>
            <KpiCard label="Monthly Revenue"    value={kpiLoading ? '…' : fmtPeso(kpiData?.salesRevenue ?? 0)} icon="bar-chart-outline"   accentColor={T.green800} bgColor={T.green50}  delay={140} loading={kpiLoading} sub={presetLabel} />
            <KpiCard label="Monthly Profit"     value={kpiLoading ? '…' : fmtPeso(kpiData?.salesProfit ?? 0)}  icon="trending-up-outline" accentColor={T.blue}     bgColor={T.blueBg}   delay={210} loading={kpiLoading} sub="After cost of sales" />
          </View>
        </View>

        {/* ── Sales Trend (chart + Key Observations insights) ── */}
        <View style={s.section}>
          <SectionLabel label="Sales Trend" sub={`${presetLabel} · ${userBranch || '—'}`} />

          <View style={s.chartCard}>
            <LinearGradient colors={[T.green800, T.teal600]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.accentBar} />

            {/* Preset tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, marginBottom: 14 }}>
              {PRESETS.map(p => (
                <TouchableOpacity key={p.key} onPress={() => setPreset(p.key)} activeOpacity={0.8}>
                  {preset === p.key ? (
                    <LinearGradient colors={['#2c5c16', '#509820']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.tabOn}>
                      <Text style={s.tabOnTxt}>{p.label}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={s.tab}><Text style={s.tabTxt}>{p.label}</Text></View>
                  )}
                </TouchableOpacity>
              ))}
              {kpiLoading && (
                <View style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
                  <ActivityIndicator size="small" color={T.green700} />
                </View>
              )}
            </ScrollView>

            {/* Chart */}
            {values.length === 0 || total === 0 ? (
              <View style={{ height: CH, alignItems: 'center', justifyContent: 'center', backgroundColor: T.green50, borderRadius: 14, borderWidth: 1, borderColor: T.border, borderStyle: 'dashed' }}>
                <Ionicons name="bar-chart-outline" size={30} color={T.border2} />
                <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 9, fontFamily: BOLD }}>No sales data for this period</Text>
                <Text style={{ fontSize: 10.5, color: T.mutedXlt, marginTop: 3, fontFamily: MONO }}>Try a different range</Text>
              </View>
            ) : (
              <View>
                <View style={{ width: CW, height: CH }}>
                  <Svg width={CW} height={CH}>
                    {/* Reference gridlines — 0 / mid / max, plain whole numbers */}
                    {yTicks.map((t, i) => (
                      <G key={i}>
                        <Line x1={PL} y1={t.y} x2={CW - PR} y2={t.y} stroke={T.green100} strokeWidth={1} strokeDasharray={i === 0 ? '0' : '4 5'} />
                        <SvgText x={PL - 6} y={t.y + 3.5} textAnchor="end" fontSize={9} fill={T.mutedLt} fontFamily={MONO}>{t.label}</SvgText>
                      </G>
                    ))}
                    {/* Bars — rounded tops, peak always highlighted gold so it's readable at a glance */}
                    {bars.map((b, i) => {
                      const isPeak = i === peakIdx;
                      const isActive = i === activeIdx;
                      return (
                        <Rect
                          key={i}
                          x={b.x} y={b.y} width={b.width} height={b.height}
                          rx={5} ry={5}
                          fill={isPeak ? T.gold : T.green200}
                          opacity={isActive || isPeak ? 1 : 0.85}
                        />
                      );
                    })}
                    {/* X-axis labels */}
                    {bars.map((b, i) => i % step === 0 ? (
                      <SvgText key={i} x={b.centerX} y={CH - 8} textAnchor="middle" fontSize={9.5} fill={T.mutedLt} fontFamily={MONO}>{b.label}</SvgText>
                    ) : null)}
                  </Svg>

                  {/* Tap targets — one column per bar, taps set the active/inspected bar */}
                  {bars.map((b, i) => (
                    <Pressable
                      key={i}
                      onPress={() => setSelectedIdx(i)}
                      style={{ position: 'absolute', left: b.slotX, top: 0, width: b.slotW, height: plotH + PT }}
                    />
                  ))}

                  {/* Callout — always visible, whole-number value, follows the active bar */}
                  {activeBar && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: Math.max(4, Math.min(CW - 96, activeBar.centerX - 46)),
                        top: Math.max(0, activeBar.y - 42),
                        width: 92,
                        alignItems: 'center',
                        backgroundColor: T.white,
                        borderRadius: 12,
                        paddingVertical: 6,
                        borderWidth: 1,
                        borderColor: T.border2,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.1,
                        shadowRadius: 5,
                        elevation: 3,
                      }}
                    >
                      <Text style={{ fontSize: 14, color: T.textDark, fontFamily: BOLD }}>{fmtWhole(activeBar.v)}</Text>
                      <Text style={{ fontSize: 8.5, color: T.muted, fontFamily: MONO, marginTop: 1 }}>
                        {activeIdx === peakIdx ? 'Peak · ' : ''}{activeBar.label}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={{ fontSize: 9.5, color: T.mutedXlt, fontFamily: MONO, textAlign: 'center', marginTop: 6 }}>
                  Tap any bar to see its exact value
                </Text>

                {/* Summary strip */}
                <View style={cS.strip}>
                  {[
                    { lbl: 'TOTAL', val: fmtPeso(total), color: T.green800 },
                    { lbl: 'AVG',   val: fmtPeso(avg),   color: T.teal800  },
                    { lbl: 'PEAK',  val: fmtPeso(peak),  color: T.gold     },
                    { lbl: 'TREND', val: `${trending ? '+' : ''}${pct}%`, color: trending ? T.green600 : T.red, icon: trending ? 'arrow-up' : 'arrow-down' },
                  ].map((item, i, arr) => (
                    <React.Fragment key={item.lbl}>
                      <View style={cS.item}>
                        <Text style={cS.lbl}>{item.lbl}</Text>
                        {item.icon ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                            <Ionicons name={item.icon} size={10} color={item.color} />
                            <Text style={[cS.val, { color: item.color }]}>{item.val}</Text>
                          </View>
                        ) : (
                          <Text style={[cS.val, { color: item.color }]}>{item.val}</Text>
                        )}
                      </View>
                      {i < arr.length - 1 && <View style={cS.div} />}
                    </React.Fragment>
                  ))}
                </View>
              </View>
            )}

            {/* Key Observations */}
            {trendInsights.length > 0 && (
              <View style={{ marginTop: 14 }}>
                <Text style={s.subheading}>Key Observations</Text>
                {trendInsights.map((b, i) => (
                  <InsightBullet key={i} icon={b.icon} color={b.color} bg={b.bg} text={b.text} />
                ))}
              </View>
            )}
          </View>
        </View>

        {/* ── Prescriptive Analysis (AI-backed insights, no chart) ── */}
        <View style={s.section}>
          <SectionLabel label="Prescriptive Analysis" sub={`${presetLabel} · ${userBranch || '—'}`} />
          <View style={s.chartCard}>
            <LinearGradient colors={['#1e3a5f', '#1d4ed8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.accentBar} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
              <Text style={{ fontSize: 10.5, color: T.muted, fontFamily: MONO, flex: 1 }}>
                {lastRun ? `Last run ${lastRun}` : 'Powered by AI · Groq'}
              </Text>
              <TouchableOpacity onPress={runAIAnalysis} disabled={aiLoading} style={s.aiRunBtn} activeOpacity={0.85}>
                {aiLoading ? (
                  <ActivityIndicator size="small" color={T.white} />
                ) : (
                  <>
                    <Ionicons name="flash" size={12} color={T.white} />
                    <Text style={s.aiRunBtnTxt}>{analysis ? 'Re-run AI' : 'Run AI Analysis'}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {!!aiError && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.redBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
                <Ionicons name="alert-circle" size={14} color={T.red} />
                <Text style={{ flex: 1, fontSize: 11.5, color: T.red, fontFamily: MONO }}>{aiError}</Text>
              </View>
            )}

            {analysis ? (
              <>
                {!!analysis.summary && (
                  <Text style={{ fontSize: 12.5, color: T.textDark, lineHeight: 19, marginBottom: 13, fontFamily: MONO }}>{analysis.summary}</Text>
                )}

                <Text style={s.subheading}>Forecast</Text>
                <InsightBullet
                  icon={(analysis.projectedChange ?? 0) >= 0 ? 'trending-up' : 'trending-down'}
                  color={(analysis.projectedChange ?? 0) >= 0 ? T.green600 : T.red}
                  bg={(analysis.projectedChange ?? 0) >= 0 ? T.green50 : T.redBg}
                  text={`Projected 7-day revenue is ${fmtWhole(analysis.projectedRevenue)}, ${(analysis.projectedChange ?? 0) >= 0 ? 'up' : 'down'} ${Math.abs(analysis.projectedChange || 0).toFixed(1)}% vs the prior period.`}
                />
                <InsightBullet
                  icon="flash"
                  color={T.gold}
                  bg={T.goldBg}
                  text={analysis.peakDay ? `${analysis.peakDay} is expected to be the highest-revenue day.` : 'No peak day identified from the available data.'}
                />
                <InsightBullet
                  icon="trending-down"
                  color={T.orange}
                  bg={T.orangeBg}
                  text={analysis.slowestDay ? `${analysis.slowestDay} is expected to be the slowest, ${Math.abs(analysis.slowestDayDropPct || 0).toFixed(0)}% below average.` : 'No slow day identified from the available data.'}
                />
                <InsightBullet
                  icon="shield-checkmark"
                  color={(analysis.confidence ?? 0) >= 80 ? T.green700 : (analysis.confidence ?? 0) >= 60 ? T.orange : T.red}
                  bg={(analysis.confidence ?? 0) >= 80 ? T.green50 : (analysis.confidence ?? 0) >= 60 ? T.orangeBg : T.redBg}
                  text={`Confidence is ${analysis.confidence ?? 0}% — ${(analysis.confidence ?? 0) >= 80 ? 'high, based on strong data' : (analysis.confidence ?? 0) >= 60 ? 'medium, limited data available' : 'low, needs more transaction history'}.`}
                />

                {(analysis.recommendations || []).length > 0 && (
                  <>
                    <Text style={[s.subheading, { marginTop: 6 }]}>Recommendations</Text>
                    {analysis.recommendations.map((rec, i) => {
                      const st = REC_STYLE[rec.type] || REC_STYLE.info;
                      return <InsightBullet key={i} icon={st.icon} color={st.color} bg={st.bg} text={rec.text} />;
                    })}
                  </>
                )}

                {(analysis.stockAnomalies || []).length > 0 && (
                  <>
                    <Text style={[s.subheading, { marginTop: 6 }]}>Stock vs Sales Anomalies</Text>
                    {analysis.stockAnomalies.map((a, i) => (
                      <InsightBullet
                        key={i}
                        icon="warning"
                        color={a.severity === 'critical' ? T.red : T.orange}
                        bg={a.severity === 'critical' ? T.redBg : T.orangeBg}
                        text={`${a.branch}: ${a.finding}`}
                      />
                    ))}
                  </>
                )}
              </>
            ) : !aiLoading ? (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <Ionicons name="bulb-outline" size={26} color={T.border2} />
                <Text style={{ fontSize: 12, color: T.muted, marginTop: 9, textAlign: 'center', fontFamily: MONO, paddingHorizontal: 12 }}>
                  Tap "Run AI Analysis" to generate prescriptive insights for {presetLabel.toLowerCase()}.
                </Text>
              </View>
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <ActivityIndicator color={T.green700} />
                <Text style={{ fontSize: 11.5, color: T.muted, marginTop: 10, fontFamily: MONO }}>
                  Sending {myTransactions.length} transactions to Groq…
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Sales vs Stock (live insights, no chart) ── */}
        <View style={s.section}>
          <SectionLabel label="Sales vs Stock" sub={`${presetLabel} · ${userBranch || '—'}`} />
          <View style={s.chartCard}>
            <LinearGradient colors={[T.green800, T.teal600]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.accentBar} />

            {stockLoading ? (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <ActivityIndicator color={T.green700} />
                <Text style={{ fontSize: 11.5, color: T.muted, marginTop: 10, fontFamily: MONO }}>Loading stock data…</Text>
              </View>
            ) : stockInsights && stockInsights.length > 0 ? (
              stockInsights.map((b, i) => (
                <InsightBullet key={i} icon={b.icon} color={b.color} bg={b.bg} text={b.text} />
              ))
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <Ionicons name="cube-outline" size={26} color={T.border2} />
                <Text style={{ fontSize: 12, color: T.muted, marginTop: 9, textAlign: 'center', fontFamily: MONO, paddingHorizontal: 12 }}>
                  No product or stock data available for this period yet.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Recent Transactions ── */}
        <View style={s.section}>
          <SectionLabel
            label="Recent Transactions"
            sub={`${myTransactions.length} total · ${userBranch || '—'}`}
          />
          <View style={s.txCard}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setTxExpanded(prev => !prev)}
            >
              <LinearGradient colors={['#2c5c16', '#1f4310']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.txHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="receipt-outline" size={14} color={T.white} />
                  <Text style={{ fontSize: 12.5, color: T.white, fontFamily: BOLD }}>Recent Transactions</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)', fontFamily: MONO }}>{myTransactions.length} total</Text>
                  <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
                    <Ionicons name="chevron-down" size={15} color={T.white} />
                  </Animated.View>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            {txExpanded && (
              myTransactions.length === 0 ? (
                <View style={{ padding: 32, alignItems: 'center' }}>
                  <Ionicons name="receipt-outline" size={30} color={T.border2} />
                  <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 9, fontFamily: BOLD }}>No transactions yet</Text>
                  <Text style={{ fontSize: 10.5, color: T.mutedXlt, marginTop: 3, fontFamily: MONO }}>Transactions will appear here once recorded.</Text>
                </View>
              ) : (
                myTransactions.slice(0, 10).map(tx => <TxRow key={tx.id} tx={tx} />)
              )
            )}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: T.bg },
  header:     { paddingBottom: 24, paddingHorizontal: 20, overflow: 'hidden' },
  headerTop:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  eyebrow:    { fontSize: 9, color: 'rgba(255,255,255,0.65)', letterSpacing: 2.2, fontFamily: BOLD },
  headerTitle:{ fontSize: 20, color: T.white, letterSpacing: -.4, marginTop: 3, fontFamily: BOLD },
  headerSub:  { fontSize: 11.5, color: 'rgba(255,255,255,0.68)', marginTop: 4, fontFamily: MONO },
  iconBtn:    { width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  badge:      { position: 'absolute', top: -4, right: -4, backgroundColor: T.red, borderRadius: 9, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#2c5c16' },
  badgeText:  { color: T.white, fontSize: 8.5, fontFamily: BOLD },
  section:    { paddingHorizontal: 18, paddingTop: 18 },
  chartCard:  { backgroundColor: T.white, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: T.border, shadowColor: T.green800, shadowOffset: { width: 0, height: 4 }, shadowOpacity: .06, shadowRadius: 10, elevation: 4, overflow: 'hidden' },
  accentBar:  { height: 3, borderRadius: 2, marginBottom: 15 },
  subheading: { fontSize: 10.5, color: T.textDark, letterSpacing: .6, textTransform: 'uppercase', marginBottom: 8, fontFamily: BOLD },
  tab:        { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: T.green50, borderWidth: 1, borderColor: T.green100 },
  tabOn:      { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  tabTxt:     { fontSize: 11, color: T.muted, fontFamily: MONO },
  tabOnTxt:   { fontSize: 11, color: T.white, fontFamily: BOLD },
  aiRunBtn:   { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.green700, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  aiRunBtnTxt:{ fontSize: 11, color: T.white, fontFamily: BOLD },
  txCard:     { backgroundColor: T.white, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: T.border, shadowColor: T.green800, shadowOffset: { width: 0, height: 3 }, shadowOpacity: .06, shadowRadius: 9, elevation: 3 },
  txHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 13 },
});