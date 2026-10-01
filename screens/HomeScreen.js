import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Dimensions, Animated, Easing, Platform, StatusBar,
  ActivityIndicator, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Line, Rect, Text as SvgText, G, Defs, Pattern, Circle,
} from 'react-native-svg';
import LoginNotificationBanner, { useLoginNotification } from './Loginnotificationbanner';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../api/api';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { HamburgerButton } from '../components/DrawerContext';

const { width } = Dimensions.get('window');

// ─── Fonts ────────────────────────────────────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

// ─── Palette (light, flat, green-tinted — mirrors the web dashboard) ─────────
const T = {
  green900: '#1f4310', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833', green200: '#bfe3a0',
  green100: '#dcefc9', green50: '#f1f8e8',
  action: '#4b8a26',            // active pill / Apply button
  activeBg: '#EAF3DC', activeBorder: '#a9d07a',
  gold: '#d4a63c', goldBg: '#fbf3df', teal800: '#a9822c', teal50: '#fbf3df',
  blue: '#3B82F6', blueBg: '#EFF6FF',
  orange: '#b45309', orangeBg: '#FFF4E5',
  red: '#dc2626', redBg: '#FEF2F2',
  purple: '#8B5CF6', purpleBg: '#F5F3FF',
  white: '#FFFFFF',
  page: '#F6F9F2',
  border: 'rgba(44,92,22,0.13)', border2: 'rgba(44,92,22,0.22)',
  ink: '#141c16',               // big numbers / titles
  slate: '#5a6478',             // inactive workspace titles
  gray: '#6b7768',              // secondary text
  grayLt: '#9aa596',
  chip: '#F3F6F0',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtPeso = (n) =>
  '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtWhole = (n) => '₱' + Math.round(Number(n) || 0).toLocaleString('en-PH');
const fmtAxis = (n) => {
  const r = Math.round(Number(n) || 0);
  if (r >= 1_000_000) return (r / 1_000_000).toFixed(1) + 'M';
  if (r >= 1_000) return Math.round(r / 1000) + 'k';
  return String(r);
};
const fmtHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const pad2 = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}/${d.getFullYear()}`;

// Product-analytics rows: tolerant of a few possible field names
const normProduct = (p = {}) => {
  const revenue = Number(p.totalRevenue ?? p.revenue ?? 0);
  const cost = Number(p.totalCost ?? p.cost ?? 0);
  const profit = Number(p.totalProfit ?? p.profit ?? (revenue - cost));
  const qty = Number(p.totalQty ?? p.totalQuantity ?? p.quantity ?? p.qty ?? p.unitsSold ?? 0);
  return { name: p.name || 'Unnamed item', revenue, cost, profit, qty };
};
const unitsOf = (tx) =>
  (tx.items || []).reduce((sum, it) => sum + Number(it.quantity ?? it.qty ?? 1), 0);

// ─── Config ───────────────────────────────────────────────────────────────────
const WORKSPACES = [
  {
    key: 'overview', n: '01', label: 'Overview', short: 'Overview', q: 'How is my branch performing?', icon: 'home-outline',
    hint: { t: 'Start with the branch performance summary', b: 'Use revenue, cost, profit, margin, best sellers, and peak hours to understand the branch at a glance.' },
  },
  {
    key: 'sales', n: '02', label: 'Sales & AI Analysis', short: 'Sales & AI', q: 'Why are sales changing?', icon: 'analytics-outline',
    hint: { t: 'Check the trend, then run the AI analysis', b: 'See which intervals sold the most, then let AI forecast the next 7 days and suggest actions.' },
  },
  {
    key: 'stock', n: '03', label: 'Stock & Product Performance', short: 'Stock', q: 'What should I reorder or improve?', icon: 'layers-outline',
    hint: { t: 'Compare what sells against what is on the shelf', b: 'Restock items near their reorder point and rethink products that are moving slowly.' },
  },
];
const PRESETS = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];
const REC_STYLE = {
  success: { color: T.green600, bg: T.green50, icon: 'trending-up' },
  warning: { color: T.orange, bg: T.orangeBg, icon: 'alert-circle' },
  info: { color: T.teal800, bg: T.teal50, icon: 'information-circle' },
};

// ─── Building blocks ──────────────────────────────────────────────────────────
function IconChip({ name, color = T.ink, bg = T.chip, size = 32, solid = false, bordered = true }) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.3,
      backgroundColor: solid ? T.action : bg,
      borderWidth: bordered ? 1 : 0, borderColor: solid ? T.action : T.border2,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Ionicons name={name} size={size * 0.5} color={solid ? T.white : color} />
    </View>
  );
}

// Green bar + icon + title — the web's card heading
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

function InsightBullet({ icon, color, bg, text }) {
  return (
    <View style={[s.bullet, { backgroundColor: bg, borderLeftColor: color }]}>
      <View style={s.bulletIcon}><Ionicons name={icon} size={12} color={color} /></View>
      <Text style={s.bulletTxt}>{text}</Text>
    </View>
  );
}

function EmptyState({ icon, title, hint }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 26, paddingHorizontal: 16 }}>
      <IconChip name={icon} size={44} color={T.grayLt} />
      <Text style={{ fontSize: 12.5, color: T.ink, marginTop: 10, fontFamily: BOLD, textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ fontSize: 11, color: T.gray, marginTop: 3, fontFamily: MONO, textAlign: 'center', lineHeight: 16 }}>{hint}</Text> : null}
    </View>
  );
}

// Day / Week / Month / Year with a sliding green thumb
function Segmented({ options, value, onChange }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex(o => o.key === value));
  const x = useRef(new Animated.Value(0)).current;
  const segW = w > 0 ? (w - 8) / options.length : 0;
  useEffect(() => {
    if (!segW) return;
    Animated.spring(x, { toValue: idx * segW, useNativeDriver: true, friction: 9, tension: 90 }).start();
  }, [idx, segW]);
  return (
    <View style={s.segTrack} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {segW > 0 && <Animated.View style={[s.segThumb, { width: segW, transform: [{ translateX: x }] }]} />}
      {options.map(o => (
        <Pressable key={o.key} style={s.segItem} onPress={() => onChange(o.key)}>
          <Text style={[s.segTxt, value === o.key && s.segTxtOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function KpiCard({ label, value, sub, icon, loading }) {
  return (
    <View style={s.kpi}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={s.kpiLbl}>{label}</Text>
        <IconChip name={icon} size={30} />
      </View>
      {loading
        ? <ActivityIndicator size="small" color={T.action} style={{ alignSelf: 'flex-start', marginVertical: 14 }} />
        : <Text style={s.kpiVal} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>}
      <Text style={s.kpiSub} numberOfLines={1}>{sub}</Text>
    </View>
  );
}

function Callout({ title, body }) {
  return (
    <View style={s.callout}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="pulse" size={16} color={T.action} />
        <Text style={s.calloutTitle}>{title}</Text>
      </View>
      <Text style={s.calloutBody}>{body}</Text>
    </View>
  );
}

function TxRow({ tx }) {
  const m = tx.payment_method;
  const color = m === 'Cash' ? T.green700 : m === 'GCash' ? T.blue : T.purple;
  const bg = m === 'Cash' ? T.green50 : m === 'GCash' ? T.blueBg : T.purpleBg;
  const icon = m === 'Cash' ? 'cash-outline' : m === 'GCash' ? 'phone-portrait-outline' : 'card-outline';
  return (
    <View style={s.txRow}>
      <View style={[s.txIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={15} color={color} /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={s.txCashier} numberOfLines={1}>{tx.cashier || 'Cashier'} · {(tx.items || []).length} item(s)</Text>
        <Text style={s.txDate}>
          #{tx.id} · {new Date(tx.created_at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={s.txTotal}>{fmtPeso(tx.total)}</Text>
        <View style={[s.txBadge, { backgroundColor: bg }]}><Text style={[s.txBadgeTxt, { color }]}>{m}</Text></View>
      </View>
    </View>
  );
}

// ─── Main HomeScreen ──────────────────────────────────────────────────────────
export default function HomeScreen({ navigation }) {
  const today = new Date();
  const scrollRef = useRef(null);
  const pos = useRef({ content: 0, snapSec: 0, snapCard: 0, items: 0 });
  const mark = (k) => (e) => { pos.current[k] = e.nativeEvent.layout.y; };

  const { bannerNotif, clearBanner, fetchAndShow } = useLoginNotification();
  const [unreadCount, setUnreadCount] = useState(0);
  const [brand, setBrand] = useState('');
  const [user, setUser] = useState(null);

  const [fontsLoaded] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_700Bold });

  // ── User ──
  useEffect(() => {
    const loadUser = async () => {
      try {
        const userId = await AsyncStorage.getItem('userId');
        if (!userId) return;
        const userStr = await AsyncStorage.getItem('@user');
        const cachedUser = userStr ? JSON.parse(userStr) : null;
        setBrand(cachedUser?.brand || '');

        fetchAndShow(userId);
        const data = await apiFetch(`/api/users/${userId}`, { method: 'GET' });
        setUser(data);

        const notifs = await apiFetch(`/notifications?userId=${userId}`, { method: 'GET' });
        if (Array.isArray(notifs)) setUnreadCount(notifs.filter(n => !n.is_read).length);
      } catch (e) {
        console.log('loadUser error:', e);
      }
    };
    loadUser();
  }, []);
  const userBranch = (user?.branch || '').trim();

  // ── Workspace tab + period ──
  const [tab, setTab] = useState('overview');
  const [preset, setPreset] = useState('month');
  const fade = useRef(new Animated.Value(1)).current;
  const switchTab = (k) => {
    if (k === tab) return;
    setTab(k);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };
  const activeWs = WORKSPACES.find(w => w.key === tab);

  // ── Transactions ──
  const [transactions, setTransactions] = useState([]);
  const fetchTransactions = useCallback(async () => {
    try {
      const d = await apiFetch('/transactions', { method: 'GET' });
      setTransactions(Array.isArray(d) ? d : []);
    } catch {}
  }, []);
  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  // ── Server KPIs ──
  const [kpiData, setKpiData] = useState(null);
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

  // ── Branch + period filtered transactions ──
  const myTransactions = useMemo(() =>
    transactions.filter(tx => (tx.branch || '').trim().toLowerCase() === userBranch.toLowerCase()),
    [transactions, userBranch]);

  const periodTx = useMemo(() => {
    const now = new Date();
    return myTransactions.filter(tx => {
      const d = new Date(tx.created_at);
      if (preset === 'day') return d.toDateString() === now.toDateString();
      if (preset === 'week') {
        const start = new Date(now); start.setDate(now.getDate() - now.getDay()); start.setHours(0, 0, 0, 0);
        const end = new Date(start); end.setDate(start.getDate() + 6); end.setHours(23, 59, 59, 999);
        return d >= start && d <= end;
      }
      if (preset === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      if (preset === 'year') return d.getFullYear() === now.getFullYear();
      return true;
    });
  }, [myTransactions, preset]);

  const presetLabel = { day: 'Today', week: 'This Week', month: 'This Month', year: 'This Year' }[preset];
  const intervalLabel = { day: 'hour', week: 'day', month: 'date', year: 'month' }[preset];

  // Range shown in the date boxes (display only — the API is driven by `preset`)
  const [fromStr, toStr] = useMemo(() => {
    const now = new Date();
    if (preset === 'day') return [fmtDate(now), fmtDate(now)];
    if (preset === 'week') {
      const st = new Date(now); st.setDate(now.getDate() - now.getDay());
      const en = new Date(st); en.setDate(st.getDate() + 6);
      return [fmtDate(st), fmtDate(en)];
    }
    if (preset === 'month') return [fmtDate(new Date(now.getFullYear(), now.getMonth(), 1)), fmtDate(now)];
    return [fmtDate(new Date(now.getFullYear(), 0, 1)), fmtDate(now)];
  }, [preset]);

  // ── KPI figures ──
  const revenue = Number(kpiData?.salesRevenue ?? 0);
  const profit = Number(kpiData?.salesProfit ?? 0);
  const cost = Number(kpiData?.salesCost ?? kpiData?.cost ?? Math.max(revenue - profit, 0));
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

  // ── Today ──
  const todayStr = today.toISOString().slice(0, 10);
  const todaySales = myTransactions.filter(tx => (tx.created_at || '').startsWith(todayStr));
  const todayRevenue = todaySales.reduce((sum, tx) => sum + Number(tx.total || 0), 0);
  const avgOrder = todaySales.length ? todayRevenue / todaySales.length : 0;

  // ── Chart data ──
  const chartData = useMemo(() => {
    const grouped = {};
    periodTx.forEach(tx => {
      const d = new Date(tx.created_at);
      let label;
      if (preset === 'day') label = `${d.getHours()}:00`;
      if (preset === 'week') label = d.toLocaleDateString('en-US', { weekday: 'short' });
      if (preset === 'month') label = `${d.getDate()}`;
      if (preset === 'year') label = d.toLocaleDateString('en-US', { month: 'short' });
      grouped[label] = (grouped[label] || 0) + Number(tx.total || 0);
    });
    const labels = Object.keys(grouped);
    return { labels, values: labels.map(l => grouped[l]) };
  }, [periodTx, preset]);

  const { labels, values } = chartData;
  const total = values.reduce((a, b) => a + b, 0);
  const avg = values.length ? Math.round(total / values.length) : 0;
  const low = values.length ? Math.min(...values) : 0;
  const peak = values.length ? Math.max(...values) : 0;
  const peakIdx = values.indexOf(peak);
  const peakLbl = labels[peakIdx] || '—';
  const pct = values.length > 1 && values[0] > 0
    ? (((values[values.length - 1] - values[0]) / values[0]) * 100).toFixed(1) : '0.0';
  const trending = Number(pct) >= 0;

  // ── Chart geometry ──
  const CW = width - 72;
  const CH = 190;
  const PL = 40, PR = 8, PT = 34, PB = 28;
  const plotW = CW - PL - PR;
  const plotH = CH - PT - PB;
  const maxV = peak > 0 ? peak * 1.15 : 1;

  const bars = useMemo(() => {
    const n = Math.max(values.length, 1);
    const slot = plotW / n;
    const barW = Math.max(10, Math.min(28, slot * 0.55));
    return values.map((v, i) => {
      const barH = Math.max(3, (v / maxV) * plotH);
      return {
        x: PL + i * slot + (slot - barW) / 2, y: PT + plotH - barH,
        width: barW, height: barH, centerX: PL + i * slot + slot / 2,
        v: Math.round(v), label: labels[i], slotX: PL + i * slot, slotW: slot,
      };
    });
  }, [values, labels, maxV, plotH, plotW]);

  const yTicks = useMemo(() =>
    [0, 0.5, 1].map(t => ({ y: PT + plotH - t * plotH, label: fmtAxis(t * maxV) })),
    [maxV, plotH]);
  const step = labels.length > 8 ? 3 : labels.length > 5 ? 2 : 1;

  const [selectedIdx, setSelectedIdx] = useState(null);
  useEffect(() => { setSelectedIdx(null); }, [preset, userBranch]);
  const activeIdx = selectedIdx != null && bars[selectedIdx] ? selectedIdx : peakIdx;
  const activeBar = bars[activeIdx];

  // ── Key observations ──
  const trendInsights = useMemo(() => {
    if (total <= 0) return [];
    const list = [
      { icon: 'stats-chart', color: T.green700, bg: T.green50, text: `Total revenue for ${presetLabel} is ${fmtPeso(total)} at ${userBranch || 'this branch'}.` },
      { icon: 'flash', color: T.gold, bg: T.goldBg, text: `Peak revenue of ${fmtPeso(peak)} was recorded on ${peakLbl}, ${fmtPeso(Math.max(peak - avg, 0))} above the period average.` },
      { icon: trending ? 'arrow-up' : 'arrow-down', color: trending ? T.green600 : T.red, bg: trending ? T.green50 : T.redBg, text: `Revenue is trending ${trending ? 'upward' : 'downward'} at ${trending ? '+' : ''}${pct}% from the start to the end of this period.` },
    ];
    if (avg > 0) list.push({ icon: 'bar-chart', color: T.blue, bg: T.blueBg, text: `Average revenue per interval is ${fmtPeso(avg)} across ${labels.length} data point${labels.length !== 1 ? 's' : ''}.` });
    if (low < avg * 0.5 && low > 0) list.push({ icon: 'alert-circle', color: T.orange, bg: T.orangeBg, text: `The lowest interval was ${fmtPeso(low)} — well below average, worth a closer look.` });
    return list;
  }, [total, peak, avg, low, peakLbl, pct, trending, presetLabel, userBranch, labels.length]);

  // ── Prescriptive analysis (AI) ──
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
        body: JSON.stringify({ transactions: myTransactions, preset, filterLabel: userBranch || 'My Branch' }),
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

  // ── Product analytics + ingredients ──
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

  const applyRefresh = () => { fetchKpis(); fetchStockAnalytics(); fetchTransactions(); };

  const stockInsights = useMemo(() => {
    if (!stockData) return null;
    const norm = v => String(v || '').trim().toLowerCase();
    const top10 = Array.isArray(stockData.top10) ? stockData.top10 : [];
    const fast = Array.isArray(stockData.fastMoving) ? stockData.fastMoving : [];
    const slow = Array.isArray(stockData.slowMoving) ? stockData.slowMoving : [];
    const totalSKUs = stockData.totalProducts ?? 0;
    const list = [];
    if (totalSKUs > 0) {
      list.push({ icon: 'layers', color: T.green700, bg: T.green50, text: `${totalSKUs} product${totalSKUs !== 1 ? 's' : ''} tracked this ${presetLabel.toLowerCase()} — ${fast.length} fast mover${fast.length !== 1 ? 's' : ''}, ${slow.length} slow mover${slow.length !== 1 ? 's' : ''}.` });
    }
    if (top10[0]) {
      list.push({ icon: 'trophy', color: T.gold, bg: T.goldBg, text: `${top10[0].name} is the top seller, generating ${fmtPeso(top10[0].totalRevenue)} in revenue this period.` });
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
      list.push({ icon: 'warning', color: T.red, bg: T.redBg, text: `${critical.slice(0, 3).join(', ')}${critical.length > 3 ? ` and ${critical.length - 3} more` : ''} ${critical.length === 1 ? 'is' : 'are'} at or below reorder point — restock soon.` });
    } else if (totalSKUs > 0) {
      list.push({ icon: 'checkmark-circle', color: T.green600, bg: T.green50, text: 'No products are currently at critical stock levels.' });
    }
    if (slow.length > 0) {
      list.push({ icon: 'trending-down', color: T.orange, bg: T.orangeBg, text: `${slow.length} product${slow.length !== 1 ? 's are' : ' is'} moving slowly — consider a promo or reduced reordering.` });
    }
    return list;
  }, [stockData, ingredients, presetLabel, userBranch]);

  const reorderList = useMemo(() =>
    ingredients
      .filter(i => (!userBranch || (i?.branch || '').trim() === userBranch) && Number(i?.min_stock) > 0)
      .map(i => ({ name: i.name, stock: Number(i.stock ?? 0), min: Number(i.min_stock), unit: i.unit || '' }))
      .sort((a, b) => a.stock / a.min - b.stock / b.min)
      .slice(0, 6),
    [ingredients, userBranch]);

  const fastMovers = (stockData?.fastMoving || []).slice(0, 6);
  const slowMovers = (stockData?.slowMoving || []).slice(0, 6);

  // ── Branch operations snapshot ──
  const topItems = useMemo(() => (Array.isArray(stockData?.top10) ? stockData.top10 : []).map(normProduct), [stockData]);
  const [showAllItems, setShowAllItems] = useState(false);
  const visibleItems = showAllItems ? topItems : topItems.slice(0, 5);

  const snapshot = useMemo(() => {
    const units = periodTx.reduce((sum, tx) => sum + unitsOf(tx), 0);
    const byHour = {};
    periodTx.forEach(tx => {
      const h = new Date(tx.created_at).getHours();
      byHour[h] = (byHour[h] || 0) + Number(tx.total || 0);
    });
    let busiest = null;
    Object.entries(byHour).forEach(([h, v]) => { if (!busiest || v > busiest.v) busiest = { h: Number(h), v }; });
    return { count: periodTx.length, units, busiest };
  }, [periodTx]);

  const bestSeller = topItems[0] || null;
  const slowRaw = Array.isArray(stockData?.slowMoving) && stockData.slowMoving[0] ? normProduct(stockData.slowMoving[0]) : null;
  const needsAttention = slowRaw || (topItems.length > 1 ? topItems[topItems.length - 1] : null);
  const soldText = (p) => (p ? (p.qty > 0 ? `${p.qty} unit${p.qty !== 1 ? 's' : ''} sold` : `${fmtPeso(p.revenue)} revenue`) : 'No sales yet');

  const tiles = [
    { label: 'TRANSACTIONS', value: String(snapshot.count), sub: `${snapshot.units} units sold`, icon: 'receipt-outline', color: T.green700, bg: T.green50 },
    { label: 'BEST SELLER', value: bestSeller?.name || '—', sub: soldText(bestSeller), icon: 'trending-up', color: T.green600, bg: T.green50 },
    { label: 'NEEDS ATTENTION', value: needsAttention?.name || '—', sub: soldText(needsAttention), icon: 'trending-down', color: T.orange, bg: T.orangeBg },
    {
      label: 'BUSIEST HOUR',
      value: snapshot.busiest ? `${fmtHour(snapshot.busiest.h)}–${fmtHour((snapshot.busiest.h + 1) % 24)}` : '—',
      sub: snapshot.busiest ? `${fmtPeso(snapshot.busiest.v)} sales` : 'No sales yet',
      icon: 'time-outline', color: T.blue, bg: T.blueBg,
    },
  ];
  const TILE_W = (width - 36 - 28 - 2 - 10) / 2;

  const goToItems = () => {
    const p = pos.current;
    scrollRef.current?.scrollTo({ y: Math.max(0, p.content + p.snapSec + p.snapCard + p.items - 12), animated: true });
  };

  // ── Recent transactions (collapsible) ──
  const [txExpanded, setTxExpanded] = useState(true);
  const chevronAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(chevronAnim, { toValue: txExpanded ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [txExpanded]);
  const chevronRotate = chevronAnim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });

  if (!fontsLoaded) return null;

  const topPad = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 12;
  const displayName = user
    ? (user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : user.name || 'Welcome')
    : 'Welcome';
  const initial = (displayName[0] || 'F').toUpperCase();
  const brandName = (user?.brand || brand || '').trim();
const branchName = (user?.branch || '').trim();
const roleLine = [brandName, branchName].filter(Boolean).join(' - ') || '—';

  // ───────────────────────────────────────────────────────────────────────────
  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Faint dot grid behind everything, like the web page background */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <Circle cx="1.5" cy="1.5" r="1" fill="rgba(44,92,22,0.07)" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dots)" />
      </Svg>

      <LoginNotificationBanner
        notification={bannerNotif}
        onDismiss={clearBanner}
        onPress={() => {
          clearBanner();
          setUnreadCount(prev => Math.max(0, prev - 1));
          navigation.navigate('Notifications', { highlightId: bannerNotif.id });
        }}
      />

      {/* ── Top bar: title left, user right ── */}
      <View style={[s.topBar, { paddingTop: topPad }]}>
  <HamburgerButton color={T.green800} style={{ marginRight: 8, marginLeft: -4 }} />
  <Text style={s.pageTitle}>Dashboard</Text>
  <View style={{ flex: 1 }} />
  <View style={{ alignItems: 'flex-end', flexShrink: 1, marginRight: 10 }}>
    <Text style={s.userName} numberOfLines={1}>{displayName}</Text>
    <Text style={s.userRole} numberOfLines={1}>{roleLine}</Text>
  </View>
  <TouchableOpacity
    style={s.bell}
          activeOpacity={0.8}
          onPress={() => {
            setUnreadCount(prev => Math.max(0, prev - 1));
            navigation?.navigate('Notifications');
          }}
        >
          <Ionicons name="notifications-outline" size={17} color={T.white} />
          {unreadCount > 0 && (
            <View style={s.badge}><Text style={s.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* ── Workspace switcher: 3 equal tabs, question underneath ── */}
        <View style={[s.card, { marginHorizontal: 18, marginTop: 14, padding: 6 }]}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {WORKSPACES.map(w => {
              const on = w.key === tab;
              return (
                <Pressable key={w.key} onPress={() => switchTab(w.key)} style={[s.ws, on && s.wsOn]}>
                  <IconChip name={w.icon} size={30} solid={on} />
                  <Text style={[s.wsTitle, on && { color: T.green800 }]} numberOfLines={1}>{w.short}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={s.wsQ}>
            <Text style={[s.wsNum, { color: T.action }]}>{activeWs.n}</Text>
            <Text style={s.wsQTxt} numberOfLines={1}>{activeWs.q}</Text>
          </View>
        </View>

        {/* ── Divider label ── */}
        <View style={s.divRow}>
          <View style={s.divLine} />
          <Text style={s.divTxt}>BRANCH PERFORMANCE WORKSPACE</Text>
          <View style={s.divLine} />
        </View>

        {/* ── Filters ── */}
        <View style={[s.card, { marginHorizontal: 18, padding: 12 }]}>
          <Segmented options={PRESETS} value={preset} onChange={setPreset} />
          <View style={s.dateRow}>
            <Ionicons name="calendar-outline" size={15} color={T.gray} />
            <View style={s.dateBox}><Text style={s.dateTxt}>{fromStr}</Text></View>
            <Text style={s.dateTo}>to</Text>
            <View style={s.dateBox}><Text style={s.dateTxt}>{toStr}</Text></View>
            <TouchableOpacity style={s.applyBtn} onPress={applyRefresh} activeOpacity={0.85}>
              {(kpiLoading || stockLoading)
                ? <ActivityIndicator size="small" color={T.white} />
                : <Text style={s.applyTxt}>Apply</Text>}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Tab content ── */}
        <Animated.View
          onLayout={mark('content')}
          style={{
            opacity: fade,
            transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
          }}
        >
          {/* ═════════════ OVERVIEW ═════════════ */}
          {tab === 'overview' && (
            <>
              <View style={[s.sec, { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }]}>
                {[
                  { label: 'REVENUE', value: fmtPeso(revenue), sub: `${presetLabel} · sales`, icon: 'cash-outline' },
                  { label: 'COST', value: fmtPeso(cost), sub: 'Cost of goods sold', icon: 'cube-outline' },
                  { label: 'GROSS PROFIT', value: fmtPeso(profit), sub: 'Revenue – Cost', icon: 'trending-up' },
                  { label: 'PROFIT MARGIN', value: `${margin.toFixed(1)}%`, sub: 'Gross Profit ÷ Revenue', icon: 'stats-chart-outline' },
                ].map(k => (
                  <View key={k.label} style={{ width: (width - 36 - 10) / 2 }}>
                    <KpiCard {...k} loading={kpiLoading && !kpiData} />
                  </View>
                ))}
              </View>

              <TouchableOpacity style={s.breakdownLink} onPress={goToItems} activeOpacity={0.7}>
                <Text style={s.breakdownTxt}>View item breakdown</Text>
                <Ionicons name="arrow-down" size={13} color={T.action} />
              </TouchableOpacity>

              <View style={s.sec}>
                <Callout title={activeWs.hint.t} body={activeWs.hint.b} />
              </View>

              {/* Today so far */}
              <View style={s.sec}>
                <View style={[s.card, { padding: 14 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <View style={s.liveDot} />
                    <Text style={{ fontSize: 13, color: T.ink, fontFamily: BOLD }}>Today so far</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {[
                      { lbl: 'Revenue', val: fmtPeso(todayRevenue) },
                      { lbl: 'Orders', val: String(todaySales.length) },
                      { lbl: 'Avg order', val: fmtPeso(avgOrder) },
                    ].map((it, i, arr) => (
                      <React.Fragment key={it.lbl}>
                        <View style={{ flex: 1, paddingHorizontal: 4 }}>
                          <Text style={s.miniLbl}>{it.lbl}</Text>
                          <Text style={s.miniVal} numberOfLines={1} adjustsFontSizeToFit>{it.val}</Text>
                        </View>
                        {i < arr.length - 1 && <View style={s.vDiv} />}
                      </React.Fragment>
                    ))}
                  </View>
                </View>
              </View>

              {/* Branch operations snapshot (tiles + top items table in one card, like the web) */}
              <View style={s.sec} onLayout={mark('snapSec')}>
                <View style={[s.card, { padding: 14 }]} onLayout={mark('snapCard')}>
                  <SectionHead
                    icon="pulse"
                    title="Branch Operations Snapshot"
                    sub={`Selected period · ${fmtPeso(revenue)} revenue`}
                  />
                  <View style={s.rule} />

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                    {tiles.map(t => (
                      <View key={t.label} style={[s.tile, { width: TILE_W }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <Text style={[s.tileLbl, { flex: 1 }]} numberOfLines={1}>{t.label}</Text>
                          <View style={[s.tileChip, { backgroundColor: t.bg }]}>
                            <Ionicons name={t.icon} size={14} color={t.color} />
                          </View>
                        </View>
                        <Text style={s.tileVal} numberOfLines={1} adjustsFontSizeToFit>{t.value}</Text>
                        <Text style={s.tileSub} numberOfLines={1}>{t.sub}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={[s.rule, { marginTop: 16 }]} />

                  <View onLayout={mark('items')} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14, marginBottom: 10 }}>
                    <Ionicons name="trending-up" size={15} color={T.action} />
                    <Text style={{ fontSize: 13, color: T.ink, fontFamily: BOLD }}>Top Item Performance</Text>
                  </View>

                  {stockLoading && !stockData ? (
                    <View style={{ padding: 28, alignItems: 'center' }}><ActivityIndicator color={T.action} /></View>
                  ) : topItems.length === 0 ? (
                    <View style={s.table}>
                      <EmptyState icon="cafe-outline" title="No item sales yet" hint="Items will rank here once sales are recorded for this period." />
                    </View>
                  ) : (
                    <View style={s.table}>
                      <View style={s.thead}>
                        <Text style={[s.th, { flex: 1 }]}>ITEM SOLD</Text>
                        <Text style={[s.th, s.cQty]}>QTY</Text>
                        <Text style={[s.th, s.cRev]}>REVENUE</Text>
                        <Text style={[s.th, s.cCost]}>COST</Text>
                        <Text style={[s.th, s.cProfit]}>PROFIT</Text>
                      </View>
                      {visibleItems.map((p, i) => (
                        <View key={p.name + i} style={s.trow}>
                          <Text style={[s.td, { flex: 1, fontFamily: BOLD, color: T.ink }]} numberOfLines={1}>{p.name}</Text>
                          <Text style={[s.td, s.cQty, { color: T.gray }]}>{p.qty > 0 ? p.qty : '—'}</Text>
                          <Text style={[s.td, s.cRev, { fontFamily: BOLD, color: T.ink }]} numberOfLines={1}>{fmtWhole(p.revenue)}</Text>
                          <Text style={[s.td, s.cCost, { color: T.gray }]} numberOfLines={1}>{fmtWhole(p.cost)}</Text>
                          <Text style={[s.td, s.cProfit, { fontFamily: BOLD, color: T.ink }]} numberOfLines={1}>{fmtWhole(p.profit)}</Text>
                        </View>
                      ))}
                      {topItems.length > 5 && (
                        <TouchableOpacity style={s.moreBtn} onPress={() => setShowAllItems(v => !v)} activeOpacity={0.7}>
                          <Text style={s.moreTxt}>{showAllItems ? 'Show less' : `Show all ${topItems.length}`}</Text>
                          <Ionicons name={showAllItems ? 'chevron-up' : 'chevron-down'} size={13} color={T.action} />
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              </View>

              {/* Recent transactions */}
              <View style={s.sec}>
                <View style={s.card}>
                  <TouchableOpacity activeOpacity={0.85} onPress={() => setTxExpanded(p => !p)} style={s.txHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <View style={s.headBar} />
                      <Ionicons name="receipt-outline" size={16} color={T.action} style={{ marginRight: 7 }} />
                      <View>
                        <Text style={s.headTitle}>Recent Transactions</Text>
                        <Text style={s.headSub}>{myTransactions.length} total · {userBranch || '—'}</Text>
                      </View>
                    </View>
                    <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
                      <Ionicons name="chevron-down" size={17} color={T.gray} />
                    </Animated.View>
                  </TouchableOpacity>
                  {txExpanded && (
                    myTransactions.length === 0
                      ? <EmptyState icon="receipt-outline" title="No transactions yet" hint="Transactions will appear here once recorded." />
                      : myTransactions.slice(0, 10).map(tx => <TxRow key={tx.id} tx={tx} />)
                  )}
                </View>
              </View>
            </>
          )}

          {/* ═════════════ SALES & AI ═════════════ */}
          {tab === 'sales' && (
            <>
              <View style={s.sec}>
                <Callout title={activeWs.hint.t} body={activeWs.hint.b} />
              </View>

              <View style={s.sec}>
                <View style={[s.card, { padding: 16 }]}>
                  <SectionHead icon="bar-chart-outline" title="Sales Trend" sub={`Revenue by ${intervalLabel} · ${userBranch || '—'}`} />
                  {values.length === 0 || total === 0 ? (
                    <View style={{ height: CH, alignItems: 'center', justifyContent: 'center', backgroundColor: T.chip, borderRadius: 14, borderWidth: 1, borderColor: T.border, borderStyle: 'dashed' }}>
                      <Ionicons name="bar-chart-outline" size={30} color={T.border2} />
                      <Text style={{ fontSize: 12.5, color: T.gray, marginTop: 9, fontFamily: BOLD }}>No sales data for this period</Text>
                      <Text style={{ fontSize: 10.5, color: T.grayLt, marginTop: 3, fontFamily: MONO }}>Try a different range</Text>
                    </View>
                  ) : (
                    <View>
                      <View style={{ width: CW, height: CH }}>
                        <Svg width={CW} height={CH}>
                          {yTicks.map((t, i) => (
                            <G key={i}>
                              <Line x1={PL} y1={t.y} x2={CW - PR} y2={t.y} stroke={T.green100} strokeWidth={1} strokeDasharray={i === 0 ? '0' : '4 5'} />
                              <SvgText x={PL - 6} y={t.y + 3.5} textAnchor="end" fontSize={9} fill={T.grayLt} fontFamily={MONO}>{t.label}</SvgText>
                            </G>
                          ))}
                          {bars.map((b, i) => {
                            const isPeak = i === peakIdx;
                            const isActive = i === activeIdx;
                            return (
                              <Rect
                                key={i} x={b.x} y={b.y} width={b.width} height={b.height} rx={5} ry={5}
                                fill={isPeak ? T.gold : isActive ? T.green500 : T.green200}
                                opacity={isActive || isPeak ? 1 : 0.85}
                              />
                            );
                          })}
                          {bars.map((b, i) => i % step === 0 ? (
                            <SvgText key={i} x={b.centerX} y={CH - 8} textAnchor="middle" fontSize={9.5} fill={T.grayLt} fontFamily={MONO}>{b.label}</SvgText>
                          ) : null)}
                        </Svg>

                        {bars.map((b, i) => (
                          <Pressable
                            key={i}
                            onPress={() => setSelectedIdx(i)}
                            style={{ position: 'absolute', left: b.slotX, top: 0, width: b.slotW, height: plotH + PT }}
                          />
                        ))}

                        {activeBar && (
                          <View
                            pointerEvents="none"
                            style={[s.callTip, {
                              left: Math.max(4, Math.min(CW - 96, activeBar.centerX - 46)),
                              top: Math.max(0, activeBar.y - 42),
                            }]}
                          >
                            <Text style={{ fontSize: 14, color: T.ink, fontFamily: BOLD }}>{fmtWhole(activeBar.v)}</Text>
                            <Text style={{ fontSize: 8.5, color: T.gray, fontFamily: MONO, marginTop: 1 }}>
                              {activeIdx === peakIdx ? 'Peak · ' : ''}{activeBar.label}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text style={{ fontSize: 9.5, color: T.grayLt, fontFamily: MONO, textAlign: 'center', marginTop: 6 }}>
                        Tap any bar to see its exact value
                      </Text>

                      <View style={s.strip}>
                        {[
                          { lbl: 'TOTAL', val: fmtWhole(total), color: T.ink },
                          { lbl: 'AVG', val: fmtWhole(avg), color: T.ink },
                          { lbl: 'PEAK', val: fmtWhole(peak), color: T.gold },
                          { lbl: 'TREND', val: `${trending ? '+' : ''}${pct}%`, color: trending ? T.green600 : T.red, icon: trending ? 'arrow-up' : 'arrow-down' },
                        ].map((it, i, arr) => (
                          <React.Fragment key={it.lbl}>
                            <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 2 }}>
                              <Text style={s.stripLbl}>{it.lbl}</Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                                {it.icon && <Ionicons name={it.icon} size={10} color={it.color} />}
                                <Text style={{ fontSize: 11.5, color: it.color, fontFamily: BOLD }} numberOfLines={1} adjustsFontSizeToFit>{it.val}</Text>
                              </View>
                            </View>
                            {i < arr.length - 1 && <View style={s.vDiv} />}
                          </React.Fragment>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              </View>

              {trendInsights.length > 0 && (
                <View style={s.sec}>
                  <View style={[s.card, { padding: 14, paddingBottom: 6 }]}>
                    <SectionHead icon="bulb-outline" title="Key Observations" />
                    {trendInsights.map((b, i) => <InsightBullet key={i} icon={b.icon} color={b.color} bg={b.bg} text={b.text} />)}
                  </View>
                </View>
              )}

              {/* Prescriptive analysis */}
              <View style={s.sec}>
                <View style={[s.card, { padding: 14 }]}>
                  <SectionHead
                    icon="sparkles-outline"
                    title="Prescriptive Analysis"
                    sub={lastRun ? `Last run ${lastRun}` : 'Powered by AI · Groq'}
                    right={
                      <TouchableOpacity onPress={runAIAnalysis} disabled={aiLoading} style={s.aiRunBtn} activeOpacity={0.85}>
                        {aiLoading ? <ActivityIndicator size="small" color={T.white} /> : (
                          <>
                            <Ionicons name="flash" size={12} color={T.white} />
                            <Text style={s.aiRunBtnTxt}>{analysis ? 'Re-run' : 'Run AI'}</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    }
                  />

                  {!!aiError && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.redBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
                      <Ionicons name="alert-circle" size={14} color={T.red} />
                      <Text style={{ flex: 1, fontSize: 11.5, color: T.red, fontFamily: MONO }}>{aiError}</Text>
                    </View>
                  )}

                  {analysis ? (
                    <>
                      {!!analysis.summary && (
                        <Text style={{ fontSize: 12.5, color: T.ink, lineHeight: 19, marginBottom: 14, fontFamily: MONO }}>{analysis.summary}</Text>
                      )}
                      <Text style={s.subheading}>Forecast</Text>
                      <InsightBullet
                        icon={(analysis.projectedChange ?? 0) >= 0 ? 'trending-up' : 'trending-down'}
                        color={(analysis.projectedChange ?? 0) >= 0 ? T.green600 : T.red}
                        bg={(analysis.projectedChange ?? 0) >= 0 ? T.green50 : T.redBg}
                        text={`Projected 7-day revenue is ${fmtWhole(analysis.projectedRevenue)}, ${(analysis.projectedChange ?? 0) >= 0 ? 'up' : 'down'} ${Math.abs(analysis.projectedChange || 0).toFixed(1)}% vs the prior period.`}
                      />
                      <InsightBullet
                        icon="flash" color={T.gold} bg={T.goldBg}
                        text={analysis.peakDay ? `${analysis.peakDay} is expected to be the highest-revenue day.` : 'No peak day identified from the available data.'}
                      />
                      <InsightBullet
                        icon="trending-down" color={T.orange} bg={T.orangeBg}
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
                          <Text style={[s.subheading, { marginTop: 8 }]}>Recommendations</Text>
                          {analysis.recommendations.map((rec, i) => {
                            const st = REC_STYLE[rec.type] || REC_STYLE.info;
                            return <InsightBullet key={i} icon={st.icon} color={st.color} bg={st.bg} text={rec.text} />;
                          })}
                        </>
                      )}

                      {(analysis.stockAnomalies || []).length > 0 && (
                        <>
                          <Text style={[s.subheading, { marginTop: 8 }]}>Stock vs sales anomalies</Text>
                          {analysis.stockAnomalies.map((a, i) => (
                            <InsightBullet
                              key={i} icon="warning"
                              color={a.severity === 'critical' ? T.red : T.orange}
                              bg={a.severity === 'critical' ? T.redBg : T.orangeBg}
                              text={`${a.branch}: ${a.finding}`}
                            />
                          ))}
                        </>
                      )}
                    </>
                  ) : !aiLoading ? (
                    <EmptyState icon="bulb-outline" title="No analysis yet" hint={`Tap “Run AI” to get forecasts and recommendations for ${presetLabel.toLowerCase()}.`} />
                  ) : (
                    <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                      <ActivityIndicator color={T.action} />
                      <Text style={{ fontSize: 11.5, color: T.gray, marginTop: 10, fontFamily: MONO }}>
                        Sending {myTransactions.length} transactions to Groq…
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </>
          )}

          {/* ═════════════ STOCK & PRODUCTS ═════════════ */}
          {tab === 'stock' && (
            <>
              <View style={s.sec}>
                <Callout title={activeWs.hint.t} body={activeWs.hint.b} />
              </View>

              <View style={s.sec}>
                <View style={[s.card, { padding: 14, paddingBottom: 6 }]}>
                  <SectionHead icon="git-compare-outline" title="Sales vs Stock" sub={`${presetLabel} · ${userBranch || '—'}`} />
                  {stockLoading ? (
                    <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                      <ActivityIndicator color={T.action} />
                      <Text style={{ fontSize: 11.5, color: T.gray, marginTop: 10, fontFamily: MONO }}>Loading stock data…</Text>
                    </View>
                  ) : stockInsights && stockInsights.length > 0 ? (
                    stockInsights.map((b, i) => <InsightBullet key={i} icon={b.icon} color={b.color} bg={b.bg} text={b.text} />)
                  ) : (
                    <EmptyState icon="cube-outline" title="No product or stock data yet" hint="Insights appear once items are sold in this period." />
                  )}
                </View>
              </View>

              <View style={s.sec}>
                <View style={[s.card, { padding: 14 }]}>
                  <SectionHead icon="alert-circle-outline" title="Reorder Watch" sub="Closest to their reorder point" />
                  {reorderList.length === 0 ? (
                    <EmptyState icon="checkmark-circle-outline" title="Nothing to reorder" hint="Set a minimum stock on ingredients to track them here." />
                  ) : reorderList.map((r, i) => {
                    const ratio = Math.min(1, r.stock / (r.min * 2));
                    const st = r.stock <= r.min ? { c: T.red, bg: T.redBg, t: 'Restock now' }
                      : r.stock <= r.min * 1.5 ? { c: T.orange, bg: T.orangeBg, t: 'Running low' }
                      : { c: T.green600, bg: T.green50, t: 'Healthy' };
                    return (
                      <View key={r.name + i} style={[s.reRow, i > 0 && { borderTopWidth: 1, borderTopColor: T.green50 }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={{ flex: 1, fontSize: 13, color: T.ink, fontFamily: BOLD }} numberOfLines={1}>{r.name}</Text>
                          <View style={[s.txBadge, { backgroundColor: st.bg }]}>
                            <Text style={[s.txBadgeTxt, { color: st.c }]}>{st.t}</Text>
                          </View>
                        </View>
                        <View style={s.track}>
                          <View style={{ width: `${Math.max(ratio * 100, 4)}%`, height: 5, borderRadius: 3, backgroundColor: st.c }} />
                        </View>
                        <Text style={{ fontSize: 10.5, color: T.gray, fontFamily: MONO }}>
                          {r.stock} {r.unit} in stock · reorder at {r.min}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              <View style={s.sec}>
                <View style={[s.card, { padding: 14 }]}>
                  <SectionHead icon="swap-vertical-outline" title="Product Movement" sub="What's selling and what's sitting" />
                  <Text style={s.subheading}>Fast movers</Text>
                  {fastMovers.length === 0
                    ? <Text style={s.noneTxt}>None this period.</Text>
                    : <View style={s.chipWrap}>{fastMovers.map((p, i) => (
                        <View key={i} style={[s.chip, { backgroundColor: T.green50, borderColor: T.green100 }]}>
                          <Ionicons name="flame-outline" size={11} color={T.green600} />
                          <Text style={[s.chipTxt, { color: T.green700 }]}>{p.name}</Text>
                        </View>
                      ))}</View>}
                  <Text style={[s.subheading, { marginTop: 16 }]}>Slow movers</Text>
                  {slowMovers.length === 0
                    ? <Text style={s.noneTxt}>None this period.</Text>
                    : <View style={s.chipWrap}>{slowMovers.map((p, i) => (
                        <View key={i} style={[s.chip, { backgroundColor: T.orangeBg, borderColor: T.orange + '30' }]}>
                          <Ionicons name="hourglass-outline" size={11} color={T.orange} />
                          <Text style={[s.chipTxt, { color: T.orange }]}>{p.name}</Text>
                        </View>
                      ))}</View>}
                </View>
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.page },

  // top bar
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 12, backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -.5, fontFamily: BOLD },
  userName: { fontSize: 12.5, color: T.ink, fontFamily: BOLD },
  userRole: { fontSize: 10, color: T.gray, marginTop: 1, fontFamily: MONO },
  avatar: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#12200c', alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 16, color: '#d7f08a', fontFamily: BOLD },
  bell: { width: 38, height: 38, borderRadius: 12, backgroundColor: T.green800, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  badge: { position: 'absolute', top: -5, right: -5, backgroundColor: T.red, borderRadius: 9, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: T.white },
  badgeText: { color: T.white, fontSize: 8.5, fontFamily: BOLD },

  // shared
  card: { backgroundColor: T.white, borderRadius: 16, borderWidth: 1, borderColor: T.border, overflow: 'hidden' },
  sec: { paddingHorizontal: 18, marginTop: 12 },
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.gray, marginTop: 1, fontFamily: MONO },
  rule: { height: 1, backgroundColor: T.green100 },
  subheading: { fontSize: 12, color: T.ink, marginBottom: 8, fontFamily: BOLD },
  miniLbl: { fontSize: 10, color: T.grayLt, marginBottom: 3, fontFamily: MONO },
  miniVal: { fontSize: 14, color: T.ink, fontFamily: BOLD },
  vDiv: { width: 1, height: 28, backgroundColor: T.green100 },

  // workspace switcher
  ws: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  wsOn: { backgroundColor: T.activeBg, borderColor: T.activeBorder },
  wsNum: { fontSize: 11, color: T.grayLt, fontFamily: BOLD },
  wsTitle: { fontSize: 11.5, color: T.slate, fontFamily: BOLD },
  wsQ: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 6 },
  wsQTxt: { flex: 1, fontSize: 12, color: T.gray, fontFamily: MONO },

  // divider
  divRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, marginVertical: 12 },
  divLine: { flex: 1, height: 1, backgroundColor: T.border },
  divTxt: { fontSize: 9, color: T.gray, letterSpacing: 1.6, fontFamily: BOLD },

  // filters
  segTrack: { flexDirection: 'row', backgroundColor: T.chip, borderRadius: 12, padding: 4 },
  segThumb: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 9, backgroundColor: T.action },
  segItem: { flex: 1, paddingVertical: 7, alignItems: 'center' },
  segTxt: { fontSize: 12, color: T.gray, fontFamily: MONO },
  segTxtOn: { color: T.white, fontFamily: BOLD },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  dateBox: { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: T.border2, backgroundColor: T.chip },
  dateTxt: { fontSize: 11.5, color: T.ink, fontFamily: MONO },
  dateTo: { fontSize: 11, color: T.gray, fontFamily: MONO },
  applyBtn: { minWidth: 58, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, backgroundColor: T.action, alignItems: 'center', justifyContent: 'center' },
  applyTxt: { fontSize: 12, color: T.white, fontFamily: BOLD },

  // KPI cards
  kpi: { flex: 1, backgroundColor: T.white, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 12 },
  kpiLbl: { fontSize: 9.5, color: T.gray, letterSpacing: .8, fontFamily: BOLD },
  kpiVal: { fontSize: 19, color: T.ink, letterSpacing: -.5, marginTop: 12, fontFamily: BOLD },
  kpiSub: { fontSize: 10, color: T.gray, marginTop: 3, fontFamily: MONO },
  breakdownLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 18, marginTop: 10, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: T.border2, backgroundColor: T.white },
  breakdownTxt: { fontSize: 12, color: T.action, fontFamily: BOLD },

  // callout
  callout: { backgroundColor: T.white, borderRadius: 14, borderWidth: 1, borderColor: T.border, borderLeftWidth: 4, borderLeftColor: T.action, paddingVertical: 13, paddingHorizontal: 14 },
  calloutTitle: { flex: 1, fontSize: 13.5, color: T.ink, fontFamily: BOLD },
  calloutBody: { fontSize: 11.5, color: T.gray, marginTop: 5, lineHeight: 17, fontFamily: MONO },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: T.green500, borderWidth: 2, borderColor: T.green100 },

  // snapshot tiles
  tile: { borderRadius: 13, borderWidth: 1, borderColor: T.border, padding: 12, backgroundColor: T.white },
  tileLbl: { fontSize: 9.5, color: T.gray, letterSpacing: .8, fontFamily: BOLD },
  tileChip: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tileVal: { fontSize: 17, color: T.ink, letterSpacing: -.3, marginTop: 10, fontFamily: BOLD },
  tileSub: { fontSize: 10.5, color: T.gray, marginTop: 3, fontFamily: MONO },

  // table
  table: { borderRadius: 12, borderWidth: 1, borderColor: T.border, overflow: 'hidden' },
  thead: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.chip, paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 2, borderBottomColor: T.green100 },
  th: { fontSize: 8.5, color: T.gray, letterSpacing: .7, fontFamily: BOLD },
  trow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: T.green50 },
  td: { fontSize: 11.5, fontFamily: MONO },
  cQty: { width: 28, textAlign: 'right', marginLeft: 6 },
  cRev: { width: 62, textAlign: 'right', marginLeft: 6 },
  cCost: { width: 52, textAlign: 'right', marginLeft: 6 },
  cProfit: { width: 62, textAlign: 'right', marginLeft: 6 },
  moreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 11 },
  moreTxt: { fontSize: 11.5, color: T.action, fontFamily: BOLD },

  // chart bits
  callTip: { position: 'absolute', width: 92, alignItems: 'center', backgroundColor: T.white, borderRadius: 12, paddingVertical: 6, borderWidth: 1, borderColor: T.border2, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 5 },
  strip: { flexDirection: 'row', alignItems: 'center', marginTop: 14, backgroundColor: T.chip, borderRadius: 12, paddingVertical: 11, borderWidth: 1, borderColor: T.border },
  stripLbl: { fontSize: 8.5, color: T.gray, letterSpacing: .8, marginBottom: 4, fontFamily: BOLD },

  // insight bullets
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, borderLeftWidth: 3, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 },
  bulletIcon: { width: 24, height: 24, borderRadius: 8, backgroundColor: T.white, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  bulletTxt: { flex: 1, fontSize: 12, color: T.ink, lineHeight: 17, fontFamily: MONO },

  aiRunBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.action, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 8, minWidth: 82, justifyContent: 'center' },
  aiRunBtnTxt: { fontSize: 11.5, color: T.white, fontFamily: BOLD },

  // transactions
  txHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 14 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: T.green50 },
  txIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txCashier: { fontSize: 12.5, color: T.ink, fontFamily: BOLD },
  txDate: { fontSize: 10.5, color: T.gray, marginTop: 2, fontFamily: MONO },
  txTotal: { fontSize: 13.5, color: T.ink, fontFamily: BOLD },
  txBadge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3 },
  txBadgeTxt: { fontSize: 9.5, fontFamily: BOLD },

  // stock tab
  reRow: { paddingVertical: 12, gap: 8 },
  track: { height: 5, borderRadius: 3, backgroundColor: T.green50, overflow: 'hidden' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1 },
  chipTxt: { fontSize: 11, fontFamily: BOLD },
  noneTxt: { fontSize: 11.5, color: T.gray, fontFamily: MONO },
});