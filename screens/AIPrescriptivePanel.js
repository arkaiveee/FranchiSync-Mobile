import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ActivityIndicator,
  StyleSheet, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { apiFetch } from '../api/api';

const MONO = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

const T = {
  green800: '#2E7D32', green50: '#E8F5E9', green100: '#C8E6C9',
  teal600:  '#00897B', teal50:  '#E0F2F1', teal100: '#B2DFDB',
  blue:     '#3B82F6', blueBg:  '#EFF6FF',
  gold:     '#F9A825', goldBg:  '#FFF8E1',
  orange:   '#F59E0B', orangeBg:'#FFFBEB',
  red:      '#EF4444', redBg:   '#FEF2F2',
  white:    '#FFFFFF', bg:      '#F0FAF4',
  ink:      '#0D2B1E', textDark:'#1A3A2A',
  muted:    '#5A7A65', mutedLt: '#8AAD96', mutedXlt:'#94A3B8',
  border:   '#D1EEDD', border2: '#B2DFDB',
};

const fmtPeso = (n) =>
  '₱' + Number(n || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  });

// ─── Recommendation card ──────────────────────────────────────────────────────
function RecCard({ rec }) {
  const cfg = {
    success: { bg: '#EAF3DE', border: '#3B6D11', color: '#27500A', icon: 'trending-up-outline' },
    warning: { bg: '#FAEEDA', border: '#BA7517', color: '#633806', icon: 'alert-circle-outline' },
    info:    { bg: '#E6F1FB', border: '#185FA5', color: '#0C447C', icon: 'information-circle-outline' },
  }[rec.type] || { bg: T.green50, border: T.teal600, color: T.green800, icon: 'bulb-outline' };

  return (
    <View style={[rS.card, { backgroundColor: cfg.bg, borderLeftColor: cfg.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Ionicons name={cfg.icon} size={14} color={cfg.border} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          {rec.branch ? (
            <Text style={[rS.branch, { color: cfg.border }]}>{rec.branch}</Text>
          ) : null}
          <Text style={[rS.text, { color: cfg.color }]}>{rec.text}</Text>
        </View>
      </View>
    </View>
  );
}
const rS = StyleSheet.create({
  card:   { borderLeftWidth: 3, borderRadius: 8, padding: 12, marginBottom: 8 },
  branch: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 3, fontFamily: MONO },
  text:   { fontSize: 12, lineHeight: 18 },
});

// ─── KPI strip card ───────────────────────────────────────────────────────────
function KpiStrip({ label, value, sub, accentColor }) {
  return (
    <View style={[kS.card, { borderLeftColor: accentColor }]}>
      <Text style={kS.label}>{label}</Text>
      <Text style={[kS.value, { color: accentColor }]}>{value}</Text>
      {sub ? <Text style={kS.sub}>{sub}</Text> : null}
    </View>
  );
}
const kS = StyleSheet.create({
  card:  { flex: 1, backgroundColor: T.white, borderRadius: 10, borderWidth: 1, borderColor: T.border, borderLeftWidth: 3, padding: 11, marginHorizontal: 4 },
  label: { fontSize: 9, color: T.mutedLt, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4, fontFamily: MONO },
  value: { fontSize: 15, fontWeight: '900', fontFamily: MONO },
  sub:   { fontSize: 10, color: T.muted, marginTop: 3, lineHeight: 14 },
});

// ─── Main component ───────────────────────────────────────────────────────────
export default function AIPrescriptivePanel({ transactions = [], userBranch = '', preset = 'month' }) {
  const [analysis,  setAnalysis]  = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [lastRun,   setLastRun]   = useState(null);

  const filterLabel = userBranch || 'My Branch';

  const runAnalysis = useCallback(async () => {
    if (!transactions?.length) {
      setError('No transaction data available for this period.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/ai/dashboard-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions, preset, filterLabel }),
      });
      if (data.success) {
        setAnalysis(data.analysis);
        setLastRun(new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }));
      } else {
        setError(data.error || 'Analysis failed. Please try again.');
      }
    } catch {
      setError('Could not reach the AI service. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, [transactions, preset, filterLabel]);

  // ── Derive accent colors for KPI cards ──────────────────────────────────────
  const changeColor = analysis
    ? (analysis.projectedChange >= 0 ? T.teal600 : T.red)
    : T.mutedXlt;
  const confColor = analysis
    ? (analysis.confidence >= 80 ? T.green800 : analysis.confidence >= 60 ? T.orange : T.red)
    : T.mutedXlt;

  return (
    <View style={s.root}>

      {/* ── Header ── */}
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={s.headerIcon}>
            <LinearGradient
              colors={[T.teal600, T.green800]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons name="sparkles-outline" size={15} color={T.white} />
          </View>
          <View>
            <Text style={s.headerTitle}>AI Prescriptive Analysis</Text>
            <Text style={s.headerSub}>
              Groq · llama-3.3-70b{lastRun ? ` · ${lastRun}` : ''}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={runAnalysis}
          disabled={loading}
          style={[s.runBtn, loading && { opacity: 0.55 }]}
          activeOpacity={0.75}
        >
          {loading
            ? <ActivityIndicator size="small" color={T.teal600} />
            : <Ionicons name={analysis ? 'refresh-outline' : 'play-outline'} size={14} color={T.teal600} />}
          <Text style={s.runBtnTxt}>
            {loading ? 'Analyzing…' : analysis ? 'Re-run' : 'Run analysis'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Empty state ── */}
      {!analysis && !loading && !error && (
        <View style={s.emptyBox}>
          <Text style={s.emptyEmoji}>🤖</Text>
          <Text style={s.emptyTitle}>Ready to analyze your data</Text>
          <Text style={s.emptySub}>
            {transactions.length
              ? `${transactions.length} transactions loaded · ${filterLabel}`
              : 'No transactions loaded for this period yet.'}
          </Text>
        </View>
      )}

      {/* ── Error ── */}
      {!!error && (
        <View style={s.errorBox}>
          <Ionicons name="warning-outline" size={14} color={T.red} />
          <Text style={s.errorTxt}>{error}</Text>
        </View>
      )}

      {/* ── Loading ── */}
      {loading && (
        <View style={s.loadingBox}>
          <ActivityIndicator size="small" color={T.teal600} />
          <Text style={s.loadingTxt}>
            Sending {transactions.length} transactions to Groq…
          </Text>
        </View>
      )}

      {/* ── Results ── */}
      {analysis && !loading && (
        <View>

          {/* KPI row — 2×2 grid */}
          <View style={{ flexDirection: 'row', marginHorizontal: -4, marginBottom: 12 }}>
            <KpiStrip
              label="Projected 7-day"
              value={fmtPeso(analysis.projectedRevenue)}
              sub={`${analysis.projectedChange >= 0 ? '↑' : '↓'} ${Math.abs(analysis.projectedChange || 0).toFixed(1)}% vs prior`}
              accentColor={changeColor}
            />
            <KpiStrip
              label="Peak day"
              value={analysis.peakDay || '—'}
              sub="Highest revenue expected"
              accentColor={T.gold}
            />
          </View>
          <View style={{ flexDirection: 'row', marginHorizontal: -4, marginBottom: 16 }}>
            <KpiStrip
              label="Slowest day"
              value={analysis.slowestDay || '—'}
              sub={`↓ ${Math.abs(analysis.slowestDayDropPct || 0).toFixed(0)}% below avg`}
              accentColor={T.orange}
            />
            <KpiStrip
              label="Confidence"
              value={`${analysis.confidence || 0}%`}
              sub={
                analysis.confidence >= 80 ? 'High — strong data'
                  : analysis.confidence >= 60 ? 'Medium — limited data'
                  : 'Low — need more data'
              }
              accentColor={confColor}
            />
          </View>

          {/* Summary callout }
          <View style={s.summaryBox}>
            <Ionicons name="information-circle-outline" size={14} color={T.blue} style={{ marginTop: 1, flexShrink: 0 }} />
            <Text style={s.summaryTxt}>{analysis.summary}</Text>
          </View>*/}

          {/* Recommendations */}
          {analysis.recommendations?.length > 0 && (
            <View style={{ marginTop: 14 }}>
              <Text style={s.sectionLbl}>Recommendations</Text>
              {analysis.recommendations.map((rec, i) => (
                <RecCard key={i} rec={rec} />
              ))}
            </View>
          )}

        </View>
      )}

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {
    backgroundColor: T.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginTop: 16,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    flexWrap: 'wrap',
    gap: 8,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: T.ink,
  },
  headerSub: {
    fontSize: 11,
    color: T.muted,
    marginTop: 2,
  },
  runBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: T.teal100,
    backgroundColor: T.teal50,
  },
  runBtnTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: T.teal600,
  },

  // Empty
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: T.border2,
    borderRadius: 14,
  },
  emptyEmoji: { fontSize: 28, marginBottom: 8 },
  emptyTitle: { fontSize: 13, fontWeight: '700', color: T.ink, marginBottom: 4 },
  emptySub:   { fontSize: 11, color: T.muted, textAlign: 'center', paddingHorizontal: 20 },

  // Error
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    backgroundColor: '#FCEBEB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F7C1C1',
  },
  errorTxt: { flex: 1, fontSize: 12, color: '#791F1F', fontWeight: '600' },

  // Loading
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 20,
  },
  loadingTxt: { fontSize: 13, color: T.muted },

  /* Summary
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    backgroundColor: '#E6F1FB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#B5D4F4',
  },
  summaryTxt: {
    flex: 1,
    fontSize: 12,
    color: '#0C447C',
    lineHeight: 18,
  },*/

  // Section label
  sectionLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: T.mutedLt,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginBottom: 10,
    fontFamily: MONO,
  },
});