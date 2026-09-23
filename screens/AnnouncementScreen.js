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
  RefreshControl,
  StatusBar,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import Svg, { Path } from "react-native-svg";
import NotificationBell from './NotificationBell';

import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const { width, height } = Dimensions.get("window");
const API_URL = API_BASE_URL;
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";
const T = {
  green900: "#2c5c16", green800: "#2c5c16", green700: "#2c5c16",
  green600: "#5aa628", green500: "#66b833",
  green200: "#bfe3a0", green100: "#dcefc9", green50: "#f1f8e8",
  teal800: "#a9822c", teal700: "#c0983a", teal600: "#d4a63c",
  teal100: "#f6ecd2", teal50: "#fbf3df",
  yellow: "#d4a63c",
  gold: "#d4a63c",
  white: "#FFFFFF",
  bg: "#FFFFFF", border: "rgba(44,92,22,0.14)",
  ink: "#2c5c16", textDark: "#2c5c16",
  muted: "rgba(44,92,22,0.62)", mutedLt: "rgba(44,92,22,0.38)",
};

// ─── Animated wave layer ──────────────────────────────────────────────────────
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
    }).join(" ") +
    ` L${W},${H} L0,${H} Z`;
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

// ─── Rising pollen dots ───────────────────────────────────────────────────────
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

// ─── Pulse ring ───────────────────────────────────────────────────────────────
function PulseRing({ color }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(500),
      ])
    ).start();
  }, []);
  const sc = a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] });
  const op = a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });
  return (
    <View style={{ width: 10, height: 10, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: 10, height: 10, borderRadius: 5, backgroundColor: color, transform: [{ scale: sc }], opacity: op }} />
      <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: color }} />
    </View>
  );
}

// ─── Full View Modal ──────────────────────────────────────────────────────────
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

  const initials = item.title
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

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
          <LinearGradient
            colors={isPinned ? ["#d4a63c", "#b9822a"] : ["#2c5c16", "#3b791e", "#509820"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.fvGradHeader}
          >
            <WaveLayer />
            {[20, 70, 130, 200, 260, 310].map((x, i) => (
              <Pollen key={i} x={x} delay={i * 380} dur={2200 + i * 280} />
            ))}

            <TouchableOpacity onPress={onClose} style={s.fvCloseBtn}>
              <Ionicons name="close" size={18} color={T.white} />
            </TouchableOpacity>

            <View style={s.fvHeaderContent}>
              <LinearGradient
                colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0.12)"]}
                style={s.fvInitialsChip}
              >
                <Text style={s.fvInitialsText}>{initials}</Text>
              </LinearGradient>

              <View style={{ flex: 1, marginLeft: 13 }}>
                <View style={{ flexDirection: "row", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                  {isPinned && (
                    <View style={s.fvPinnedBadge}>
                      <Ionicons name="bookmark" size={9} color={T.white} />
                      <Text style={s.fvBadgeTxt}>PINNED</Text>
                    </View>
                  )}
                  {isRecent && (
                    <View style={s.fvRecentBadge}>
                      <Text style={s.fvBadgeTxt}>NEW</Text>
                    </View>
                  )}
                </View>
                <Text style={s.fvTitle}>{item.title}</Text>
                <Text style={s.fvDate}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
            </View>
          </LinearGradient>

          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={s.fvBody}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ marginBottom: 18 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 9 }}>
                <LinearGradient colors={["#509820", T.teal600]} style={{ width: 4, height: 13, borderRadius: 2 }} />
                <Text style={s.fvSectionHeading}>Photo</Text>
              </View>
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

  const initials = item.title
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const isRecent = new Date() - new Date(item.created_at) < 7 * 24 * 60 * 60 * 1000;
  const isPinned = !!item.pinned;

  return (
    <Animated.View style={{ opacity: op, transform: [{ translateX: tx }] }}>
      <Pressable
        onPress={() => onPress(item)}
        style={({ pressed }) => [pressed && s.cardPressed]}
      >
        <View style={[s.card, isPinned && s.cardPinned]}>
          <LinearGradient
            colors={isPinned ? [T.gold, "#e6b94f"] : ["#2c5c16", "#509820"]}
            style={s.cardAccent}
          />
          <View style={s.cardBody}>
            <View style={s.cardHeader}>
              <LinearGradient
                colors={isPinned ? [T.gold, "#b9822a"] : ["#2c5c16", "#509820"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.initialsChip}
              >
                <Text style={s.initialsText}>{initials}</Text>
              </LinearGradient>

              <View style={{ flex: 1, marginLeft: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5 }}>
                  <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
                  {isPinned && (
                    <View style={s.pinnedBadge}>
                      <Ionicons name="bookmark" size={8} color={T.gold} />
                      <Text style={s.pinnedBadgeTxt}>PINNED</Text>
                    </View>
                  )}
                  {isRecent && !isPinned && (
                    <View style={s.recentBadge}>
                      <Text style={s.recentBadgeTxt}>NEW</Text>
                    </View>
                  )}
                </View>
                <Text style={s.cardDate}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
            </View>

            <Text style={s.cardContent} numberOfLines={2}>{item.content}</Text>

            <View style={s.tapHint}>
              <Text style={s.tapHintTxt}>Tap to read full announcement</Text>
              <Ionicons name="chevron-forward" size={10} color={T.mutedLt} />
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function AnnouncementsScreen({ navigation, route }) {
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

  // Smooth entrance for header — presentation only
  const headerAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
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
    console.log("Fetching from:", `${API_URL}/announcements`); // ← add this
    const res = await fetch(`${API_URL}/announcements`);
    console.log("Response status:", res.status); // ← add this
    const data = await res.json();
    console.log("Announcements received:", data.length, data[0]); // ← add this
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
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: T.bg }}>
        <Text style={{ color: T.muted, fontFamily: MONO, fontSize: 12.5 }}>Loading announcements…</Text>
      </View>
    );
  }

  const headerTopPad = Platform.OS === "ios" ? 74 : (StatusBar.currentHeight || 24) + 34;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── HEADER — flush with the top edge, aligned with Shop ── */}
      <Animated.View
        style={{
          opacity: headerAnim,
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
        }}
      >
        <LinearGradient
          colors={["#2c5c16", "#3b791e", "#509820"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[s.header, { paddingTop: headerTopPad }]}
        >
          <WaveLayer />
          {[24, 68, 120, 175, 232, 286].map((x, i) => (
            <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
          ))}

          <View style={s.headerTop}>
  <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
    <TouchableOpacity
      style={s.backBtn}
      onPress={() => navigation.goBack()}
      activeOpacity={0.8}
    >
      <Ionicons name="chevron-back" size={19} color={T.white} />
    </TouchableOpacity>
    <View>
      <Text style={s.eyebrow}>{brand ? brand.toUpperCase() : "IFRANCHISE"}</Text>
      <Text style={s.headerTitle}>Announcements</Text>
    </View>
  </View>
  <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
  <NotificationBell />
  <TouchableOpacity
    style={[s.iconBtn, searchVisible && { backgroundColor: "rgba(255,255,255,0.35)" }]}
                onPress={() => { setSearchVisible((v) => !v); setSearchQuery(""); }}
                activeOpacity={0.8}
              >
                <Ionicons name={searchVisible ? "close" : "search"} size={17} color={T.white} />
              </TouchableOpacity>
            </View>
          </View>

          {searchVisible && (
            <View style={s.searchBar}>
              <Ionicons name="search" size={14} color="rgba(255,255,255,0.7)" style={{ marginRight: 8 }} />
              <TextInput
                placeholder="Search announcements…"
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
                style={s.searchInput}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={15} color="rgba(255,255,255,0.7)" />
                </TouchableOpacity>
              )}
            </View>
          )}
        </LinearGradient>
      </Animated.View>

      {/* ── TABS ── */}
      <View style={s.tabsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 4 }}>
          {["all", "recent", "pinned"].map((tab) => (
            <TouchableOpacity key={tab} onPress={() => setSelectedTab(tab)} activeOpacity={0.8}>
              {selectedTab === tab ? (
                <LinearGradient
                  colors={["#2c5c16", "#509820"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.tabOn}
                >
                  <Text style={s.tabOnTxt}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</Text>
                  <View style={s.tabBadge}>
                    <Text style={s.tabBadgeTxt}>{tabBadge[tab]}</Text>
                  </View>
                </LinearGradient>
              ) : (
                <View style={s.tab}>
                  <Text style={s.tabTxt}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</Text>
                  {tabBadge[tab] > 0 && (
                    <View style={s.tabBadgeOff}>
                      <Text style={s.tabBadgeOffTxt}>{tabBadge[tab]}</Text>
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── LIST ── */}
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 90 }}
      >
       <View ref={scrollContentRef}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <LinearGradient colors={["#509820", T.teal600]} style={{ width: 4, height: 14, borderRadius: 2 }} />
          <Text style={{ fontSize: 11, color: T.textDark, letterSpacing: 0.6, textTransform: "uppercase", fontFamily: BOLD }}>
            {searchQuery
              ? `${filtered.length} result${filtered.length !== 1 ? "s" : ""} for "${searchQuery}"`
              : selectedTab === "recent" ? "Last 7 Days"
              : selectedTab === "pinned" ? "Pinned Announcements"
              : "All Announcements"}
          </Text>
        </View>

        {filtered.length === 0 ? (
          <View style={s.emptyState}>
            <Ionicons
              name={selectedTab === "pinned" ? "bookmark-outline" : selectedTab === "recent" ? "time-outline" : "megaphone-outline"}
              size={40}
              color={T.mutedLt}
            />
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
    style={highlightedId === item.id ? {
      backgroundColor: T.teal50,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: T.teal600,
    } : {}}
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
  root: { flex: 1, backgroundColor: T.bg },

  // Header — full-bleed, flush with the top edge (fixes the misaligned wave)
  header: { paddingBottom: 24, paddingHorizontal: 20, overflow: "hidden" },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  eyebrow: { fontSize: 9, color: "rgba(255,255,255,0.65)", letterSpacing: 2.2, fontFamily: BOLD },
  headerTitle: { fontSize: 20, color: T.white, letterSpacing: -0.4, marginTop: 3, fontFamily: BOLD },
  liveChip: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" },
  liveTxt: { fontSize: 9, color: T.yellow, letterSpacing: 1.4, fontFamily: BOLD },
  iconBtn: { width: 36, height: 36, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },

  // Search
  searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginTop: 13, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  searchInput: { flex: 1, color: T.white, fontFamily: MONO, fontSize: 12.5, padding: 0 },

  // Tabs
  tabsRow: { paddingHorizontal: 18, paddingVertical: 14, backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border },
  tab: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, backgroundColor: T.green50, borderWidth: 1, borderColor: T.green100, flexDirection: "row", alignItems: "center", gap: 5 },
  tabOn: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, flexDirection: "row", alignItems: "center" },
  tabTxt: { fontSize: 11, color: T.muted, fontFamily: MONO },
  tabOnTxt: { fontSize: 11, color: T.white, fontFamily: BOLD },
  tabBadge: { backgroundColor: "rgba(255,255,255,0.28)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, marginLeft: 5 },
  tabBadgeTxt: { color: T.white, fontSize: 9.5, fontFamily: BOLD },
  tabBadgeOff: { backgroundColor: T.green100, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 },
  tabBadgeOffTxt: { color: T.green800, fontSize: 9.5, fontFamily: BOLD },

  // Card
  card: { flexDirection: "row", backgroundColor: T.white, borderRadius: 17, marginBottom: 11, borderWidth: 1, borderColor: T.border, shadowColor: T.green800, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 7, elevation: 3, overflow: "hidden" },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  cardPinned: { borderColor: "#efd9a0", shadowColor: T.gold, shadowOpacity: 0.16 },
  cardAccent: { width: 4 },
  cardBody: { flex: 1, padding: 13 },
  cardHeader: { flexDirection: "row", alignItems: "flex-start" },
  initialsChip: { width: 38, height: 38, borderRadius: 12, justifyContent: "center", alignItems: "center", flexShrink: 0 },
  initialsText: { color: T.white, fontSize: 12.5, fontFamily: BOLD },
  cardTitle: { fontSize: 13, color: T.ink, flex: 1, fontFamily: BOLD },
  cardDate: { fontSize: 9.5, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },
  cardContent: { fontSize: 12, color: T.muted, lineHeight: 17, marginTop: 9, fontFamily: MONO },
  tapHint: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 2 },
  tapHintTxt: { fontSize: 9.5, color: T.mutedLt, fontFamily: MONO },
  pinnedBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: T.teal50, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, borderWidth: 1, borderColor: "#efd9a0" },
  pinnedBadgeTxt: { fontSize: 7.5, color: T.gold, fontFamily: BOLD },
  recentBadge: { backgroundColor: T.green50, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, borderWidth: 1, borderColor: T.green100 },
  recentBadgeTxt: { fontSize: 7.5, color: T.green700, fontFamily: BOLD },

  // Empty state
  emptyState: { alignItems: "center", paddingTop: 54, paddingBottom: 36, gap: 9 },
  emptyTitle: { fontSize: 14, color: T.textDark, fontFamily: BOLD },
  emptySubtitle: { fontSize: 11.5, color: T.mutedLt, fontFamily: MONO, textAlign: "center", paddingHorizontal: 28, lineHeight: 17 },

  // Full View
  fvBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,54,34,0.55)" },
    // Full View — centered modal
  fvBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,54,34,0.55)" },
  fvCenterWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 18 },
  fvCard: {
    width: "100%",
    maxWidth: 440,
    maxHeight: height * 0.8,
    backgroundColor: T.bg,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 24,
  },
  fvGradHeader: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 26, overflow: "hidden" },
  fvCloseBtn: { position: "absolute", top: 16, right: 16, zIndex: 10, width: 34, height: 34, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.22)", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" },
  fvHeaderContent: { flexDirection: "row", alignItems: "flex-start", marginTop: 5, paddingRight: 44 },
  fvInitialsChip: { width: 52, height: 52, borderRadius: 16, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.35)" },
  fvInitialsText: { color: T.white, fontSize: 18, fontFamily: BOLD },
  fvTitle: { fontSize: 18, color: T.white, letterSpacing: -0.3, marginTop: 4, lineHeight: 23, fontFamily: BOLD },
  fvDate: { fontSize: 9.5, color: "rgba(255,255,255,0.65)", fontFamily: MONO, marginTop: 4 },
  fvPinnedBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.25)", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  fvRecentBadge: { backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  fvBadgeTxt: { fontSize: 7.5, color: T.white, fontFamily: BOLD, letterSpacing: 0.7 },
  fvSectionHeading: { fontSize: 11, color: T.textDark, letterSpacing: 0.5, textTransform: "uppercase", fontFamily: BOLD },
  fvPhoto: { width: "100%", height: 180, borderRadius: 16, backgroundColor: T.green50, borderWidth: 1, borderColor: T.border },
     fvPhotoPlaceholder: {
    width: "100%",
    height: 44,
    borderRadius: 10,
    backgroundColor: T.green50,
    borderWidth: 1,
    borderColor: T.border,
    borderStyle: "dashed",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  fvPhotoPlaceholderTxt: { fontSize: 12, color: T.mutedLt, fontFamily: MONO }, fvBody: { padding: 20, paddingBottom: 44 },
  fvContent: { fontSize: 14, color: T.textDark, lineHeight: 22, letterSpacing: 0.1, fontFamily: MONO },
    backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    marginRight: 10,
  },
});
