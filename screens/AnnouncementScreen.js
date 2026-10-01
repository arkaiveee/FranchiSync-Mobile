import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Modal,
  TextInput,
  Platform,
  StatusBar,
  Animated,
  Easing,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import Svg, { Defs, Pattern, Circle, Rect } from "react-native-svg";
import NotificationBell from './NotificationBell';
import { useDrawer } from "../components/DrawerContext";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const { height } = Dimensions.get("window");
const API_URL = API_BASE_URL;
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

// ─── Palette — same light, flat, green-tinted look as the Dashboard ──────────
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
};

// ─── Small building blocks ────────────────────────────────────────────────────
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

// Green bar + icon + title — same card heading as the Dashboard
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

const getInitials = (title = "") =>
  title
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

// ─── Full View Modal ──────────────────────────────────────────────────────────
function FullViewModal({ item, visible, onClose }) {
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const backdropOp = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(backdropOp, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, tension: 80, friction: 10, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(backdropOp, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.9, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  if (!item) return null;

  const initials = getInitials(item.title);
  const isRecent = new Date() - new Date(item.created_at) < 7 * 24 * 60 * 60 * 1000;
  const isPinned = !!item.pinned;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {/* Dimmed backdrop */}
      <Animated.View style={[s.fvBackdrop, { opacity: backdropOp }]}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      {/* Centered card */}
      <View style={s.fvCenterWrap} pointerEvents="box-none">
        <Animated.View style={[s.fvCard, { transform: [{ scale: scaleAnim }], opacity: backdropOp }]}>
          <View style={[s.fvHeader, isPinned && s.fvHeaderPinned]}>
            <TouchableOpacity onPress={onClose} style={s.fvCloseBtn}>
              <Ionicons name="close" size={17} color={T.ink} />
            </TouchableOpacity>

            <View style={s.fvHeaderContent}>
              <View style={[s.fvInitialsChip, isPinned && { backgroundColor: T.gold, borderColor: T.gold }]}>
                <Text style={s.fvInitialsText}>{initials}</Text>
              </View>

              <View style={{ flex: 1, marginLeft: 13 }}>
                <View style={{ flexDirection: "row", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                  {isPinned && (
                    <View style={s.pinnedBadge}>
                      <Ionicons name="bookmark" size={9} color={T.goldDark} />
                      <Text style={s.pinnedBadgeTxt}>Pinned</Text>
                    </View>
                  )}
                  {isRecent && (
                    <View style={s.recentBadge}>
                      <Text style={s.recentBadgeTxt}>New</Text>
                    </View>
                  )}
                </View>
                <Text style={s.fvTitle}>{item.title}</Text>
                <Text style={s.fvDate}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
            </View>
          </View>

          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={s.fvBody}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ marginBottom: 18 }}>
              <SectionHead icon="image-outline" title="Photo" />
              {item.image_url ? (
                <Image source={{ uri: item.image_url }} style={s.fvPhoto} resizeMode="cover" />
              ) : (
                <View style={s.fvPhotoPlaceholder}>
                  <Ionicons name="image-outline" size={12} color={T.mutedLt} />
                  <Text style={s.fvPhotoPlaceholderTxt}>No photo attached</Text>
                </View>
              )}
            </View>

            <Text style={s.fvContent}>{item.content}</Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─── List card ────────────────────────────────────────────────────────────────
function AnnouncementCard({ item, onPress, delay }) {
  const op = useRef(new Animated.Value(0)).current;
  const tx = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue: 1, duration: 340, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(tx, { toValue: 0, duration: 340, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);

  const initials = getInitials(item.title);
  const isRecent = new Date() - new Date(item.created_at) < 7 * 24 * 60 * 60 * 1000;
  const isPinned = !!item.pinned;

  return (
    <Animated.View style={{ opacity: op, transform: [{ translateX: tx }] }}>
      <Pressable
        onPress={() => onPress(item)}
        style={({ pressed }) => [pressed && s.cardPressed]}
      >
        <View
          style={[
            s.card,
            isPinned && { borderLeftWidth: 4, borderLeftColor: T.gold },
            !isPinned && isRecent && { borderLeftWidth: 4, borderLeftColor: T.action },
          ]}
        >
          <View style={s.cardHeader}>
            <View style={[s.initialsChip, isPinned && { backgroundColor: T.goldBg, borderColor: T.goldBorder }]}>
              <Text style={[s.initialsText, isPinned && { color: T.goldDark }]}>{initials}</Text>
            </View>

            <View style={{ flex: 1, marginLeft: 11 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
                {isPinned && (
                  <View style={s.pinnedBadge}>
                    <Ionicons name="bookmark" size={9} color={T.goldDark} />
                    <Text style={s.pinnedBadgeTxt}>Pinned</Text>
                  </View>
                )}
                {isRecent && !isPinned && (
                  <View style={s.recentBadge}>
                    <Text style={s.recentBadgeTxt}>New</Text>
                  </View>
                )}
              </View>
              <Text style={s.cardDate}>{new Date(item.created_at).toLocaleString()}</Text>
            </View>
          </View>

          <Text style={s.cardContent} numberOfLines={2}>{item.content}</Text>

          <View style={s.hintRow}>
            <Text style={s.hintTxt}>Tap to read full announcement</Text>
            <Ionicons name="chevron-forward" size={12} color={T.mutedLt} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function AnnouncementsScreen({ navigation, route }) {
  const { openDrawer } = useDrawer();
  const [announcements, setAnnouncements] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [selectedTab, setSelectedTab] = useState("all");
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewingItem, setViewingItem] = useState(null);
  const [fullViewVisible, setFullViewVisible] = useState(false);
  const [brand, setBrand] = useState("");

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    const loadBrand = async () => {
      try {
        const userStr = await AsyncStorage.getItem("@user");
        const cachedUser = userStr ? JSON.parse(userStr) : null;
        setBrand(cachedUser?.brand || "");
      } catch (e) {
        console.log("loadBrand error:", e);
      }
    };
    loadBrand();
  }, []);

  const highlightId = route?.params?.highlightId ?? null;
  const [highlightedId, setHighlightedId] = useState(null);
  const scrollViewRef = useRef(null);
  const itemOffsets = useRef({});
  const scrollContentRef = useRef(null);

  useEffect(() => {
    if (!fetching && highlightId) {
      setHighlightedId(Number(highlightId));
    }
  }, [fetching, highlightId]);

  useEffect(() => {
    if (!highlightedId || fetching) return;

    const match = announcements.find(a => a.id === highlightedId);
    if (match) {
      setViewingItem(match);
      setFullViewVisible(true);
    }

    const timer = setTimeout(() => {
      const offset = itemOffsets.current[highlightedId];
      if (offset !== undefined) {
        scrollViewRef.current?.scrollTo({ y: offset - 20, animated: true });
      }
    }, 500);

    const clearTimer = setTimeout(() => {
      setHighlightedId(null);
      navigation.setParams({ highlightId: undefined });
    }, 4000);

    return () => { clearTimeout(timer); clearTimeout(clearTimer); };
  }, [highlightedId, fetching]);

  useEffect(() => {
    if (Platform.OS !== "web") Notifications.requestPermissionsAsync();
  }, []);

  // Fetch announcements
  const fetchAnnouncements = async () => {
    try {
      setFetching(true);
      console.log("Fetching from:", `${API_URL}/announcements`);
      const res = await fetch(`${API_URL}/announcements`);
      console.log("Response status:", res.status);
      const data = await res.json();
      console.log("Announcements received:", data.length, data[0]);
      setAnnouncements(data);
    } catch (err) {
      console.log("Fetch error:", err);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
    const unsubscribe = navigation?.addListener("focus", fetchAnnouncements);
    return unsubscribe;
  }, [navigation]);

  // Open full view
  const handleCardPress = (item) => {
    setViewingItem(item);
    setFullViewVisible(true);
  };

  const now = new Date();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const tabFiltered = (() => {
    switch (selectedTab) {
      case "recent": return announcements.filter((a) => new Date(a.created_at) >= sevenDaysAgo);
      case "pinned": return announcements.filter((a) => a.pinned);
      default: return announcements;
    }
  })();

  const filtered = searchQuery.trim()
    ? tabFiltered.filter(
        (a) =>
          a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : tabFiltered;

  const recentCount = announcements.filter((a) => new Date(a.created_at) >= sevenDaysAgo).length;
  const pinnedCount = announcements.filter((a) => a.pinned).length;
  const tabBadge = { all: announcements.length, recent: recentCount, pinned: pinnedCount };

  if (!fontsLoaded) return null;

  if (fetching) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: T.page }}>
        <ActivityIndicator size="large" color={T.action} />
        <Text style={{ color: T.muted, fontFamily: MONO, fontSize: 12.5, marginTop: 12 }}>Loading announcements…</Text>
      </View>
    );
  }

  const topPad = Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 12;

  const listTitle = searchQuery
    ? `Results for "${searchQuery}"`
    : selectedTab === "recent" ? "Last 7 days"
    : selectedTab === "pinned" ? "Pinned announcements"
    : "All announcements";
  const listIcon = selectedTab === "pinned" ? "bookmark-outline" : selectedTab === "recent" ? "time-outline" : "megaphone-outline";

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
  <TouchableOpacity
  onPress={openDrawer}
  activeOpacity={0.6}
  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
  style={{ paddingVertical: 4, paddingRight: 4 }}
>
  <Ionicons name="menu" size={26} color={T.ink} />
</TouchableOpacity>

  <View style={{ flex: 1, marginHorizontal: 12 }}>
    <Text style={s.pageTitle}>Announcements</Text>
    <Text style={s.pageSub} numberOfLines={1}>
      {brand ? `${brand} · ` : ""}{announcements.length} total
    </Text>
  </View>

  <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
    <TouchableOpacity
      style={[s.sqBtn, searchVisible && { backgroundColor: T.activeBg, borderColor: T.activeBorder }]}
      onPress={() => { setSearchVisible((v) => !v); setSearchQuery(""); }}
      activeOpacity={0.8}
    >
      <Ionicons name={searchVisible ? "close" : "search"} size={17} color={searchVisible ? T.action : T.ink} />
    </TouchableOpacity>

    {/* Dark chip keeps NotificationBell's white icon readable on the white bar */}
    <View style={s.bellWrap}>
      <NotificationBell />
    </View>
  </View>
</View>

      {/* ── SEARCH ── */}
      {searchVisible && (
        <View style={s.searchWrap}>
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={15} color={T.mutedLt} style={{ marginRight: 8 }} />
            <TextInput
              placeholder="Search announcements…"
              placeholderTextColor={T.mutedLt}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              style={s.searchInput}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={15} color={T.mutedLt} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ── FILTER CHIPS ── */}
      <View style={s.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
          {["all", "recent", "pinned"].map((tab) => {
            const on = selectedTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                onPress={() => setSelectedTab(tab)}
                activeOpacity={0.8}
                style={[s.chipBtn, on && s.chipBtnOn]}
              >
                <Text style={[s.chipTxt, on && s.chipTxtOn]}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</Text>
                <View style={[s.chipCount, on && s.chipCountOn]}>
                  <Text style={[s.chipCountTxt, on && { color: T.white }]}>{tabBadge[tab]}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── LIST ── */}
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 110 }}
      >
        <View ref={scrollContentRef}>
          <SectionHead
            icon={listIcon}
            title={listTitle}
            sub={`${filtered.length} item${filtered.length !== 1 ? "s" : ""}`}
          />

          {filtered.length === 0 ? (
            <View style={s.emptyCard}>
              <IconChip name={listIcon} size={48} color={T.mutedLt} />
              <Text style={s.emptyTitle}>
                {searchQuery ? "No results found"
                  : selectedTab === "pinned" ? "Nothing pinned yet"
                  : selectedTab === "recent" ? "No recent announcements"
                  : "No announcements yet"}
              </Text>
              <Text style={s.emptySubtitle}>
                {searchQuery ? "Try a different search term"
                  : selectedTab === "pinned" ? "Admins can pin announcements for quick access"
                  : selectedTab === "recent" ? "Announcements from the last 7 days appear here"
                  : "Check back later"}
              </Text>
            </View>
          ) : (
            filtered.map((item, i) => (
              <View
                key={item.id}
                onLayout={(e) => {
                  itemOffsets.current[item.id] = e.nativeEvent.layout.y;
                }}
                style={highlightedId === item.id ? s.highlightedWrap : undefined}
              >
                <AnnouncementCard
                  item={item}
                  onPress={handleCardPress}
                  delay={i * 70}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* ── FULL VIEW MODAL — read-only for all users ── */}
      <FullViewModal
        item={viewingItem}
        visible={fullViewVisible}
        onClose={() => setFullViewVisible(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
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
  bellWrap: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.green800,
    alignItems: "center", justifyContent: "center",
  },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -.5, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Search
  searchWrap: { paddingHorizontal: 18, paddingTop: 12 },
  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: T.white,
    borderRadius: 12, borderWidth: 1, borderColor: T.border2, paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 12.5, color: T.ink, fontFamily: MONO },

  // Filter chips
  filterWrap: { paddingVertical: 12 },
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
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Card
  card: {
    backgroundColor: T.white, borderRadius: 14, marginBottom: 10,
    borderWidth: 1, borderColor: T.border, padding: 13, overflow: "hidden",
  },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  highlightedWrap: {
    borderRadius: 16, backgroundColor: T.goldBg, borderWidth: 2, borderColor: T.gold,
    marginBottom: 10, padding: 2,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  initialsChip: {
    width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center",
    backgroundColor: T.green50, borderWidth: 1, borderColor: T.green100,
  },
  initialsText: { color: T.action, fontSize: 13, fontFamily: BOLD },
  cardTitle: { fontSize: 13.5, color: T.ink, flexShrink: 1, fontFamily: BOLD },
  cardDate: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },
  cardContent: { fontSize: 12, color: T.muted, lineHeight: 17, marginTop: 10, fontFamily: MONO },
  hintRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 11, paddingTop: 9, borderTopWidth: 1, borderTopColor: T.green50,
  },
  hintTxt: { fontSize: 10.5, color: T.mutedLt, fontFamily: MONO },
  pinnedBadge: {
    flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: T.goldBg,
    borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: T.goldBorder,
  },
  pinnedBadgeTxt: { fontSize: 9.5, color: T.goldDark, fontFamily: BOLD },
  recentBadge: {
    backgroundColor: T.green50, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2,
    borderWidth: 1, borderColor: T.green100,
  },
  recentBadgeTxt: { fontSize: 9.5, color: T.green700, fontFamily: BOLD },

  // Empty state
  emptyCard: {
    alignItems: "center", backgroundColor: T.white, borderRadius: 14,
    borderWidth: 1, borderColor: T.border, paddingVertical: 34, paddingHorizontal: 24, gap: 6,
  },
  emptyTitle: { fontSize: 14, color: T.ink, marginTop: 6, fontFamily: BOLD },
  emptySubtitle: { fontSize: 11.5, color: T.muted, fontFamily: MONO, textAlign: "center", lineHeight: 17 },

  // Full view — centered modal
  fvBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,30,10,0.5)" },
  fvCenterWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 18 },
  fvCard: {
    width: "100%", maxWidth: 440, maxHeight: height * 0.8, backgroundColor: T.white,
    borderRadius: 20, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 24,
  },
  fvHeader: {
    paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18,
    backgroundColor: T.green50, borderBottomWidth: 1, borderBottomColor: T.green100,
  },
  fvHeaderPinned: { backgroundColor: T.goldBg, borderBottomColor: T.goldBorder },
  fvCloseBtn: {
    position: "absolute", top: 14, right: 14, zIndex: 10, width: 34, height: 34, borderRadius: 11,
    backgroundColor: T.white, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: T.border2,
  },
  fvHeaderContent: { flexDirection: "row", alignItems: "flex-start", paddingRight: 44 },
  fvInitialsChip: {
    width: 50, height: 50, borderRadius: 15, alignItems: "center", justifyContent: "center",
    backgroundColor: T.action, borderWidth: 1, borderColor: T.action,
  },
  fvInitialsText: { color: T.white, fontSize: 17, fontFamily: BOLD },
  fvTitle: { fontSize: 17, color: T.ink, letterSpacing: -0.3, lineHeight: 22, fontFamily: BOLD },
  fvDate: { fontSize: 10, color: T.muted, fontFamily: MONO, marginTop: 4 },
  fvPhoto: { width: "100%", height: 180, borderRadius: 14, backgroundColor: T.green50, borderWidth: 1, borderColor: T.border },
  fvPhotoPlaceholder: {
    width: "100%", height: 44, borderRadius: 10, backgroundColor: T.chip,
    borderWidth: 1, borderColor: T.border, borderStyle: "dashed",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
  },
  fvPhotoPlaceholderTxt: { fontSize: 12, color: T.mutedLt, fontFamily: MONO },
  fvBody: { padding: 18, paddingBottom: 36 },
  fvContent: { fontSize: 14, color: T.ink, lineHeight: 22, letterSpacing: 0.1, fontFamily: MONO },
});