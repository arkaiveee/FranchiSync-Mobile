import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
  StatusBar,
  ActivityIndicator,
  Dimensions,
  AppState,
  DeviceEventEmitter,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useAudioPlayer } from "expo-audio";
import Svg, { Path } from "react-native-svg";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { apiFetch } from "../api/api";

const { width } = Dimensions.get("window");
const TING_SOUND = require("../assets/sounds/ting.mp3");
const SOUND_CHANNEL_ID = "ifranchise-alerts-v2";
const TOP_BANNER_DURATION = 4200;
const USE_GLOBAL_NOTIFICATION_MANAGER = true;
const GLOBAL_NOTIFICATION_CHANGE_EVENT = "ifranchise-notifications-changed";

// ─── Fonts — same as Announcement screen ───────────────────────────────────────
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

// ─── Brand palette — same cream + green + gold family as Announcement screen ───
const T = {
  green900: "#2c5c16",
  green800: "#2c5c16",
  green700: "#2c5c16",
  green600: "#5aa628",
  green500: "#66b833",
  green200: "#bfe3a0",
  green100: "#dcefc9",
  green50: "#f1f8e8",

  teal800: "#a9822c",
  teal700: "#c0983a",
  teal600: "#d4a63c",
  teal100: "#f6ecd2",
  teal50: "#fbf3df",

  yellow: "#d4a63c",
  gold: "#d4a63c",
  goldDark: "#b9822a",

  white: "#FFFFFF",
  bg: "#FFFFFF",
  border: "rgba(44,92,22,0.14)",
  ink: "#2c5c16",
  textDark: "#2c5c16",
  muted: "rgba(44,92,22,0.62)",
  mutedLt: "rgba(44,92,22,0.38)",
  mutedXlt: "rgba(44,92,22,0.30)",

  blue: "#3B82F6",
  blueBg: "#EFF6FF",
  orange: "#E59A22",
  orangeBg: "#FFF8E8",
  purple: "#9A6B1F",
  purpleBg: "#FBF3DF",
  red: "#D94A4A",
  redBg: "#FFF1F1",
};

// ─── Global foreground notification behavior ──────────────────────────────────
// Normal notifications keep their popup/banner and play sound.
// Internal __ifranchiseSoundOnly notifications are used only to force the
// device's default notification sound without creating a duplicate popup.
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const soundOnly =
        notification?.request?.content?.data?.__ifranchiseSoundOnly === true;

      return {
        shouldPlaySound: true,
        shouldSetBadge: !soundOnly,
        shouldShowBanner: !soundOnly,
        shouldShowList: !soundOnly,
      };
    },
  });
}

async function playNotificationSoundOnly() {
  if (Platform.OS === "web") return;

  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "",
        body: "",
        sound: "default",
        data: { __ifranchiseSoundOnly: true },
      },
      trigger:
        Platform.OS === "android"
          ? { channelId: SOUND_CHANNEL_ID }
          : null,
    });
  } catch (e) {
    console.log("playNotificationSoundOnly error:", e);
  }
}

// ─── App-open heads-up notification ────────────────────────────────────────────
// Because this screen file is normally imported by the app navigator at startup,
// this can present the newest unread alert even before the user manually opens
// the Notifications screen. It is guarded so the same notification does not
// pop and ring on every launch.
let appOpenHeadsUpStarted = false;

function pickNewest(items) {
  return [...items].sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  )[0];
}

async function showAppOpenHeadsUpIfNeeded() {
  if (Platform.OS === "web" || appOpenHeadsUpStarted) return;
  appOpenHeadsUpStarted = true;

  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(SOUND_CHANNEL_ID, {
        name: "iFranchise Alerts",
        description: "Order, inventory, announcement, and account alerts",
        importance: Notifications.AndroidImportance.MAX,
        sound: "default",
        vibrationPattern: [0, 250, 180, 250],
        enableVibrate: true,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }

    const userId = await AsyncStorage.getItem("userId");
    if (!userId) return;

    const data = await apiFetch(`/notifications?userId=${userId}`, {
      method: "GET",
    });

    const newestUnread = pickNewest(
      (Array.isArray(data) ? data : []).filter((item) => !item.is_read)
    );

    if (!newestUnread) return;

    const storageKey = `ifranchise:last-open-banner:${userId}`;
    const lastShownId = await AsyncStorage.getItem(storageKey);

    if (String(newestUnread.id) === String(lastShownId || "")) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: newestUnread.title || "New notification",
        body: newestUnread.body || "You have a new iFranchise update.",
        sound: "default",
        data: {
          __ifranchiseAppOpenPopup: true,
          notificationId: newestUnread.id,
          type: newestUnread.type,
          reference_id: newestUnread.reference_id,
        },
      },
      trigger:
        Platform.OS === "android"
          ? { channelId: SOUND_CHANNEL_ID }
          : null,
    });

    await AsyncStorage.setItem(storageKey, String(newestUnread.id));
  } catch (e) {
    console.log("showAppOpenHeadsUpIfNeeded error:", e);
  }
}

showAppOpenHeadsUpIfNeeded();

// ─── Animated wave layer — copied from Announcement screen styling ─────────────
function WaveLayer() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(a1, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    Animated.loop(
      Animated.timing(a2, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const tx1 = a1.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const tx2 = a2.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] });
  const W = width * 3;
  const H = 60;

  const mkW = (yB, amp) =>
    `M0,${yB} ` +
    Array.from({ length: 12 }, (_, i) => {
      const x0 = (i / 12) * W;
      const x1 = ((i + 0.5) / 12) * W;
      const x2 = ((i + 1) / 12) * W;
      return `C${x0 + W / 24},${yB - amp} ${x1 - W / 24},${yB + amp} ${x2},${yB}`;
    }).join(" ") +
    ` L${W},${H} L0,${H} Z`;

  return (
    <View
      style={{
        overflow: "hidden",
        height: H,
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
      }}
      pointerEvents="none"
    >
      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx1 }] }}>
        <Svg width={W} height={H}>
          <Path d={mkW(24, 10)} fill="rgba(255,255,255,0.20)" />
        </Svg>
      </Animated.View>

      <Animated.View style={{ position: "absolute", transform: [{ translateX: tx2 }] }}>
        <Svg width={W} height={H}>
          <Path d={mkW(32, 7)} fill="rgba(255,255,255,0.12)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ─── Rising pollen dots — same as Announcement screen ──────────────────────────
function Pollen({ x, delay, dur }) {
  const a = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(a, {
          toValue: 1,
          duration: dur,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const ty = a.interpolate({ inputRange: [0, 1], outputRange: [0, -80] });
  const op = a.interpolate({
    inputRange: [0, 0.1, 0.8, 1],
    outputRange: [0, 0.5, 0.2, 0],
  });
  const sc = a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1, 0.2] });

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        bottom: 16,
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: "rgba(255,255,255,0.6)",
        transform: [{ translateY: ty }, { scale: sc }],
        opacity: op,
      }}
    />
  );
}

// ─── Section label ─────────────────────────────────────────────────────────────
function SectionLabel({ label }) {
  return (
    <View style={s.sectionLabelRow}>
      <LinearGradient
        colors={["#509820", T.teal600]}
        style={s.sectionAccent}
      />
      <Text style={s.sectionLabelText}>{label}</Text>
    </View>
  );
}

// ─── Notification type config ──────────────────────────────────────────────────
const TYPE_CONFIG = {
  order_pending: {
    icon: "cube-outline",
    color: T.goldDark,
    bg: T.teal50,
    label: "Order Placed",
    gradient: [T.gold, T.goldDark],
  },
  order_shipping: {
    icon: "bicycle-outline",
    color: T.green800,
    bg: T.green50,
    label: "Order Shipped",
    gradient: ["#2c5c16", "#509820"],
  },
  order_received: {
    icon: "checkmark-circle-outline",
    color: T.green800,
    bg: T.green50,
    label: "Order Received",
    gradient: ["#2c5c16", "#509820"],
  },
  order_cancelled: {
    icon: "close-circle-outline",
    color: T.red,
    bg: T.redBg,
    label: "Order Cancelled",
    gradient: ["#B73C3C", "#E05A5A"],
  },
  announcement: {
    icon: "megaphone-outline",
    color: T.goldDark,
    bg: T.teal50,
    label: "Announcement",
    gradient: [T.gold, T.goldDark],
  },
  low_stock: {
    icon: "alert-circle-outline",
    color: T.orange,
    bg: T.orangeBg,
    label: "Low Stock",
    gradient: ["#D88A18", "#EFB54A"],
  },
  default: {
    icon: "notifications-outline",
    color: T.green800,
    bg: T.green50,
    label: "Notification",
    gradient: ["#2c5c16", "#509820"],
  },
};

function getTypeConfig(type) {
  return TYPE_CONFIG[type] || TYPE_CONFIG.default;
}

function groupByUrgency(items) {
  const outOfStock = items.filter((i) => parseFloat(i.stock) === 0);
  const runningLow = items.filter((i) => parseFloat(i.stock) > 0);
  const groups = [];

  if (outOfStock.length > 0) {
    groups.push({
      label: "Out of Stock",
      items: outOfStock,
      color: T.red,
      bg: T.redBg,
    });
  }

  if (runningLow.length > 0) {
    groups.push({
      label: "Running Low",
      items: runningLow,
      color: T.orange,
      bg: T.orangeBg,
    });
  }

  return groups;
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ─── Single notification card ──────────────────────────────────────────────────
function NotifRow({ item, onRead, navigation, delay = 0 }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(16)).current;

  const cfg = getTypeConfig(item.type);
  const [expanded, setExpanded] = useState(false);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const toggleGroup = (label) => {
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 340,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 0,
        duration: 340,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const fetchLowStockItems = async () => {
    if (lowStockItems.length > 0) return;

    setLoadingItems(true);
    try {
      const userId = await AsyncStorage.getItem("userId");
      const data = await apiFetch(
        `/notifications/low-stock-items?userId=${userId}`,
        { method: "GET" }
      );
      setLowStockItems(Array.isArray(data) ? data : []);
    } catch (e) {
      console.log("fetchLowStockItems error:", e);
    } finally {
      setLoadingItems(false);
    }
  };

const handleLowStockItemPress = (ing) => {
  navigation.navigate("Shop", { openItemName: ing.name });
};

  const handlePress = () => {
    onRead(item.id);

    if (item.type === "low_stock") {
      setExpanded((prev) => !prev);
      if (!expanded) fetchLowStockItems();
      return;
    }

    if (item.type === "announcement") {
      navigation.navigate("Announcement", {
        highlightId: item.reference_id ?? item.id,
      });
    } else if (item.type?.startsWith("order_")) {
      navigation.navigate("OrderDetails", {});
    }
  };

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateX }],
      }}
    >
      <TouchableOpacity
        activeOpacity={0.86}
        onPress={handlePress}
        style={[s.card, !item.is_read && s.cardUnread]}
      >
        <LinearGradient colors={cfg.gradient} style={s.cardAccent} />

        <View style={s.cardBody}>
          <View style={s.cardHeader}>
            <LinearGradient
              colors={cfg.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={s.iconChip}
            >
              <Ionicons name={cfg.icon} size={18} color={T.white} />
            </LinearGradient>

            <View style={s.cardHeaderText}>
              <View style={s.badgeRow}>
                <View
                  style={[
                    s.typeBadge,
                    { backgroundColor: cfg.bg, borderColor: `${cfg.color}28` },
                  ]}
                >
                  <Text style={[s.typeBadgeTxt, { color: cfg.color }]}>
                    {cfg.label}
                  </Text>
                </View>

                {!item.is_read && (
                  <View style={s.newBadge}>
                    <Text style={s.newBadgeTxt}>NEW</Text>
                  </View>
                )}

                <Text style={s.timeAgo}>{timeAgo(item.created_at)}</Text>

                {item.type === "low_stock" && (
                  <Ionicons
                    name={expanded ? "chevron-up" : "chevron-down"}
                    size={14}
                    color={T.mutedLt}
                    style={{ marginLeft: "auto" }}
                  />
                )}
              </View>

              <Text style={s.notifTitle} numberOfLines={2}>
                {item.title}
              </Text>
            </View>
          </View>

          <Text style={s.notifBody}>{item.body}</Text>

          {item.type === "low_stock" && expanded && (
            <View style={s.expandedWrap}>
              {loadingItems ? (
                <ActivityIndicator
                  size="small"
                  color={T.orange}
                  style={{ marginTop: 8 }}
                />
              ) : lowStockItems.length === 0 ? (
                <Text style={s.expandedEmpty}>No items found.</Text>
              ) : (
                groupByUrgency(lowStockItems).map((group) => {
                  const isCollapsed = collapsedGroups[group.label];

                  return (
                    <View key={group.label} style={s.branchGroup}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => toggleGroup(group.label)}
                        style={s.branchHeaderRow}
                      >
                        <View
                          style={[
                            s.urgencyDot,
                            { backgroundColor: group.color },
                          ]}
                        />

                        <Text style={s.branchHeaderTxt}>{group.label}</Text>

                        <View
                          style={[
                            s.branchCountChip,
                            { backgroundColor: group.bg },
                          ]}
                        >
                          <Text
                            style={[
                              s.branchCountTxt,
                              { color: group.color },
                            ]}
                          >
                            {group.items.length}
                          </Text>
                        </View>

                        <Ionicons
                          name={isCollapsed ? "chevron-down" : "chevron-up"}
                          size={13}
                          color={T.mutedLt}
                          style={{ marginLeft: 4 }}
                        />
                      </TouchableOpacity>

                      {!isCollapsed &&
  group.items.map((ing, i) => (
    <TouchableOpacity
      key={`${group.label}-${i}`}
      activeOpacity={0.7}
      onPress={() => handleLowStockItemPress(ing)}
      style={s.lowStockRow}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.lowStockName}>{ing.name}</Text>
      </View>

      <View style={s.lowStockBadge}>
        <Text style={s.lowStockStock}>
          {ing.stock} / {ing.min_stock} {ing.unit}
        </Text>
      </View>
    </TouchableOpacity>
  ))}
                    </View>
                  );
                })
              )}
            </View>
          )}

          <View style={s.tapHint}>
            <Text style={s.tapHintTxt}>
              {item.type === "low_stock"
                ? expanded
                  ? "Tap to collapse stock details"
                  : "Tap to view stock details"
                : item.type === "announcement"
                ? "Tap to open announcement"
                : item.type?.startsWith("order_")
                ? "Tap to view order"
                : item.is_read
                ? "Notification read"
                : "Tap to mark as read"}
            </Text>
            <Ionicons
              name={
                item.type === "low_stock"
                  ? expanded
                    ? "chevron-up"
                    : "chevron-down"
                  : "chevron-forward"
              }
              size={10}
              color={T.mutedLt}
            />
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Empty state ────────────────────────────────────────────────────────────────
function EmptyState({ filter }) {
  const content = {
    all: {
      icon: "notifications-outline",
      title: "No notifications yet",
      subtitle: "Your updates will appear here.",
    },
    unread: {
      icon: "checkmark-done-outline",
      title: "You're all caught up",
      subtitle: "There are no unread notifications.",
    },
    orders: {
      icon: "cube-outline",
      title: "No order updates",
      subtitle: "Your order notifications will appear here.",
    },
    announcements: {
      icon: "megaphone-outline",
      title: "No announcement alerts",
      subtitle: "New announcement notifications will appear here.",
    },
  }[filter] || {
    icon: "notifications-outline",
    title: "No notifications yet",
    subtitle: "Your updates will appear here.",
  };

  return (
    <View style={s.emptyState}>
      <View style={s.emptyIconWrap}>
        <Ionicons name={content.icon} size={38} color={T.mutedLt} />
      </View>
      <Text style={s.emptyTitle}>{content.title}</Text>
      <Text style={s.emptySubtitle}>{content.subtitle}</Text>
    </View>
  );
}

// ─── Main Screen ────────────────────────────────────────────────────────────────
export default function NotificationsScreen({ navigation, route }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  const headerAnim = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef(null);
  const itemRefs = useRef({});
  const notificationSnapshotRef = useRef(new Map());
  const hasLoadedNotificationsRef = useRef(false);

  // Top slide-down in-app notification banner.
  const [topBannerItem, setTopBannerItem] = useState(null);
  const topBannerY = useRef(new Animated.Value(-150)).current;
  const topBannerOpacity = useRef(new Animated.Value(0)).current;
  const topBannerTimerRef = useRef(null);
  const hasShownOpenBannerRef = useRef(false);
  const pollInFlightRef = useRef(false);

  // Exact local sound from assets/sounds/ting.mp3
  const tingPlayer = useAudioPlayer(TING_SOUND);

  const highlightId = route?.params?.highlightId ?? null;
  const [highlightedId, setHighlightedId] = useState(highlightId);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const orderCount = notifications.filter((n) => n.type?.startsWith("order")).length;
  const announcementCount = notifications.filter(
    (n) => n.type === "announcement"
  ).length;

  const playTing = async () => {
    try {
      await tingPlayer.seekTo(0);
      tingPlayer.play();
    } catch (e) {
      console.log("ting sound error:", e);
    }
  };

  const notificationSignature = (item) =>
    [
      item?.title ?? "",
      item?.body ?? "",
      item?.type ?? "",
      item?.reference_id ?? "",
      item?.updated_at ?? item?.created_at ?? "",
    ].join("|");

  const hideTopBanner = () => {
    if (topBannerTimerRef.current) {
      clearTimeout(topBannerTimerRef.current);
      topBannerTimerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(topBannerY, {
        toValue: -150,
        duration: 240,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(topBannerOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => setTopBannerItem(null));
  };

  const showTopBanner = (item, { withSound = true } = {}) => {
    // App-wide popup + ting.mp3 are handled by GlobalNotificationPopup.
    if (USE_GLOBAL_NOTIFICATION_MANAGER) return;
    if (!item) return;

    if (topBannerTimerRef.current) {
      clearTimeout(topBannerTimerRef.current);
    }

    setTopBannerItem(item);
    topBannerY.setValue(-150);
    topBannerOpacity.setValue(0);

    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.spring(topBannerY, {
          toValue: 0,
          tension: 82,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.timing(topBannerOpacity, {
          toValue: 1,
          duration: 210,
          useNativeDriver: true,
        }),
      ]).start();
    });

    // Play the exact local MP3 placed in assets/sounds/ting.mp3.
    if (withSound) {
      playTing();
    }

    topBannerTimerRef.current = setTimeout(
      hideTopBanner,
      TOP_BANNER_DURATION
    );
  };

  const getNewest = (items) =>
    [...items].sort(
      (a, b) =>
        new Date(b.updated_at ?? b.created_at ?? 0) -
        new Date(a.updated_at ?? a.created_at ?? 0)
    )[0];

  const loadNotifications = async (
    showLoader = true,
    detectChanges = true,
    runLowStockCheck = true
  ) => {
    if (!showLoader && pollInFlightRef.current) return;
    pollInFlightRef.current = true;

    if (showLoader) setLoading(true);

    try {
      const userId = await AsyncStorage.getItem("userId");
      if (!userId) return;

      if (runLowStockCheck) {
        await apiFetch("/notifications/check-low-stock", {
          method: "POST",
          body: JSON.stringify({ userId }),
        }).catch(() => {});
      }

      const data = await apiFetch(`/notifications?userId=${userId}`, {
        method: "GET",
      });

      const nextNotifications = Array.isArray(data) ? data : [];
      const previousSnapshot = notificationSnapshotRef.current;
      const nextSnapshot = new Map(
        nextNotifications.map((item) => [
          String(item.id),
          notificationSignature(item),
        ])
      );

      if (hasLoadedNotificationsRef.current && detectChanges) {
        // Trigger for BOTH newly-created notifications and updates to an
        // existing notification record. Read/unread changes do not trigger
        // because is_read is not part of notificationSignature().
        const changedItems = nextNotifications.filter((item) => {
          const key = String(item.id);
          return (
            !previousSnapshot.has(key) ||
            previousSnapshot.get(key) !== notificationSignature(item)
          );
        });

        if (changedItems.length > 0) {
          const newest = getNewest(changedItems);
          showTopBanner(newest, { withSound: true });

          await AsyncStorage.setItem(
            `ifranchise:last-open-banner:${userId}`,
            String(newest.id)
          ).catch(() => {});
        }
      }

      // App/screen open: show the newest unread notification once if it has
      // not already been surfaced on a previous open.
      if (!hasLoadedNotificationsRef.current && !hasShownOpenBannerRef.current) {
        hasShownOpenBannerRef.current = true;

        const newestUnread = getNewest(
          nextNotifications.filter((item) => !item.is_read)
        );

        if (newestUnread) {
          const storageKey = `ifranchise:last-open-banner:${userId}`;
          const lastShownId = await AsyncStorage.getItem(storageKey).catch(
            () => null
          );

          if (String(newestUnread.id) !== String(lastShownId || "")) {
            showTopBanner(newestUnread, { withSound: true });
            await AsyncStorage.setItem(
              storageKey,
              String(newestUnread.id)
            ).catch(() => {});
          }
        }
      }

      notificationSnapshotRef.current = nextSnapshot;
      hasLoadedNotificationsRef.current = true;
      setNotifications(nextNotifications);
    } catch (e) {
      console.log("loadNotifications error:", e);
      if (showLoader) setNotifications([]);
    } finally {
      pollInFlightRef.current = false;
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  // Ask for notification permission and make Android's default channel audible.
  // This affects every notification type, not only announcements/orders.
  useEffect(() => {
    if (Platform.OS === "web") return undefined;

    let receivedSubscription;

    const setupNotifications = async () => {
      try {
        // Use a NEW channel id so Android does not keep an older silent
        // channel configuration cached from a previous build.
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync(SOUND_CHANNEL_ID, {
            name: "iFranchise Alerts",
            description: "Order, inventory, announcement, and account alerts",
            importance: Notifications.AndroidImportance.MAX,
            sound: "default",
            vibrationPattern: [0, 250, 180, 250],
            enableVibrate: true,
            lockscreenVisibility:
              Notifications.AndroidNotificationVisibility.PUBLIC,
          });
        }

        const current = await Notifications.getPermissionsAsync();
        if (current.status !== "granted") {
          await Notifications.requestPermissionsAsync();
        }

        // Actual Expo push notification: show the custom in-app banner
        // immediately, then sync the API list quietly.
        receivedSubscription = Notifications.addNotificationReceivedListener(
          (notification) => {
            const content = notification?.request?.content || {};
            const data = content?.data || {};
            if (data.__ifranchiseSoundOnly === true) return;

            showTopBanner(
              {
                id: `push:${notification?.request?.identifier ?? Date.now()}`,
                title: content?.title ?? "New notification",
                body: content?.body ?? "You have a new update.",
                type: data?.type ?? data?.notification_type ?? "default",
                reference_id:
                  data?.reference_id ?? data?.referenceId ?? null,
                created_at: new Date().toISOString(),
                is_read: false,
              },
              { withSound: true }
            );

            loadNotifications(false, false, false);
          }
        );
      } catch (e) {
        console.log("notification sound setup error:", e);
      }
    };

    setupNotifications();

    return () => {
      receivedSubscription?.remove();
    };
  }, []);

  // Refresh whenever the app returns to the foreground while this screen is
  // mounted. Any genuinely new API notification gets the same slide banner.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && hasLoadedNotificationsRef.current) {
        loadNotifications(false, true, false);
      }
    });

    return () => sub?.remove();
  }, []);

  useEffect(() => {
    return () => {
      if (topBannerTimerRef.current) {
        clearTimeout(topBannerTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!highlightedId) return;

    const timer = setTimeout(() => {
      itemRefs.current[highlightedId]?.measureLayout(
        scrollViewRef.current,
        (x, y) => scrollViewRef.current?.scrollTo({ y: y - 20, animated: true }),
        () => {}
      );
    }, 500);

    const clearTimer = setTimeout(() => {
      setHighlightedId(null);
      navigation.setParams({ highlightId: undefined });
    }, 2500);

    return () => {
      clearTimeout(timer);
      clearTimeout(clearTimer);
    };
  }, [highlightedId]);

  useEffect(() => {
    loadNotifications(true, false, true);
    const unsubscribe = navigation.addListener("focus", () =>
      loadNotifications(false, true, true)
    );
    return unsubscribe;
  }, [navigation]);

  // GlobalNotificationPopup emits this whenever a real-time notification changes.
  // Refresh this screen immediately without creating a second popup/sound.
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      GLOBAL_NOTIFICATION_CHANGE_EVENT,
      () => loadNotifications(false, false, false)
    );

    return () => sub.remove();
  }, []);

  // Near-real-time fallback: if your backend creates/updates notification
  // records but does not send a push event, check quietly every 2 seconds.
  // This keeps the UI responsive without changing your backend routes.
  useEffect(() => {
    if (USE_GLOBAL_NOTIFICATION_MANAGER) return undefined;

    const interval = setInterval(() => {
      loadNotifications(false, true, false);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const markRead = async (id) => {
    try {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      await apiFetch(`/notifications/${id}/read`, { method: "PATCH" });
    } catch (e) {
      console.log("markRead error:", e);
    }
  };

  const markAllRead = async () => {
    try {
      const userId = await AsyncStorage.getItem("userId");
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      await apiFetch(`/notifications/read-all`, {
        method: "PATCH",
        body: JSON.stringify({ userId }),
      });
    } catch (e) {
      console.log("markAllRead error:", e);
    }
  };

  const handleTopBannerPress = async () => {
    const item = topBannerItem;
    if (!item) return;

    hideTopBanner();

    if (
      item.id != null &&
      !String(item.id).startsWith("push:")
    ) {
      await markRead(item.id);
    }

    if (item.type === "announcement") {
      navigation.navigate("Announcement", {
        highlightId: item.reference_id ?? item.id,
      });
    } else if (item.type?.startsWith("order_")) {
      navigation.navigate("OrderDetails", {});
    }
    // Low-stock alerts intentionally stay on this screen so the user can tap
    // the matching notification card and expand its stock details.
  };

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.is_read;
    if (filter === "orders") return n.type?.startsWith("order");
    if (filter === "announcements") return n.type === "announcement";
    return true;
  });

  const FILTERS = [
    { key: "all", label: "All", count: notifications.length },
    { key: "unread", label: "Unread", count: unreadCount },
    { key: "orders", label: "Orders", count: orderCount },
    {
      key: "announcements",
      label: "Announcements",
      count: announcementCount,
    },
  ];

  if (!fontsLoaded) return null;

  const headerTopPad =
    Platform.OS === "ios" ? 74 : (StatusBar.currentHeight || 24) + 34;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── TOP SLIDE-DOWN IN-APP NOTIFICATION ── */}
      {topBannerItem && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            s.topBannerHost,
            {
              opacity: topBannerOpacity,
              transform: [{ translateY: topBannerY }],
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleTopBannerPress}
            style={s.topBannerTouchable}
          >
            <LinearGradient
              colors={["#2c5c16", "#3b791e", "#509820"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={s.topBanner}
            >
              <View style={s.topBannerGoldLine} />

              <View style={s.topBannerIcon}>
                <Ionicons
                  name={getTypeConfig(topBannerItem.type).icon}
                  size={18}
                  color={T.white}
                />
              </View>

              <View style={s.topBannerTextWrap}>
                <View style={s.topBannerMetaRow}>
                  <Text style={s.topBannerBrand}>IFRANCHISE</Text>
                  <View style={s.topBannerNowDot} />
                  <Text style={s.topBannerNow}>NOW</Text>
                </View>
                <Text style={s.topBannerTitle} numberOfLines={1}>
                  {topBannerItem.title || "New notification"}
                </Text>
                <Text style={s.topBannerBody} numberOfLines={2}>
                  {topBannerItem.body || "You have a new update."}
                </Text>
              </View>

              <TouchableOpacity
                onPress={hideTopBanner}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
                style={s.topBannerClose}
              >
                <Ionicons name="close" size={16} color={T.white} />
              </TouchableOpacity>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* ── HEADER — aligned to Announcement screen ── */}
      <Animated.View
        style={{
          opacity: headerAnim,
          transform: [
            {
              translateY: headerAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [-14, 0],
              }),
            },
          ],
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
            <Pollen
              key={i}
              x={x}
              delay={i * 440}
              dur={2400 + i * 320}
            />
          ))}

          <View style={s.headerTop}>
  <TouchableOpacity
    style={s.backBtn}
    onPress={() => navigation.goBack()}
    activeOpacity={0.8}
  >
    <Ionicons name="chevron-back" size={19} color={T.white} />
  </TouchableOpacity>

  <View style={{ flex: 1, paddingRight: 12 }}>
    <Text style={s.eyebrow}>IFRANCHISE</Text>
    <Text style={s.headerTitle}>Notifications</Text>
              <Text style={s.headerSubtitle}>
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`
                  : "You're all caught up"}
              </Text>
            </View>

            <View style={s.headerActions}>
              {unreadCount > 0 && (
                <View style={s.unreadChip}>
                  <View style={s.unreadPulseDot} />
                  <Text style={s.unreadChipText}>{unreadCount}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  s.iconBtn,
                  unreadCount === 0 && { opacity: 0.55 },
                ]}
                onPress={unreadCount > 0 ? markAllRead : undefined}
                activeOpacity={unreadCount > 0 ? 0.8 : 1}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={18}
                  color={T.white}
                />
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ── TABS — aligned to Announcement screen ── */}
      <View style={s.tabsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 7, paddingVertical: 4 }}
        >
          {FILTERS.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              activeOpacity={0.8}
            >
              {filter === tab.key ? (
                <LinearGradient
                  colors={["#2c5c16", "#509820"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.tabOn}
                >
                  <Text style={s.tabOnTxt}>{tab.label}</Text>
                  <View style={s.tabBadge}>
                    <Text style={s.tabBadgeTxt}>{tab.count}</Text>
                  </View>
                </LinearGradient>
              ) : (
                <View style={s.tab}>
                  <Text style={s.tabTxt}>{tab.label}</Text>
                  {tab.count > 0 && (
                    <View style={s.tabBadgeOff}>
                      <Text style={s.tabBadgeOffTxt}>{tab.count}</Text>
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── CONTENT ── */}
      {loading ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={T.green700} />
          <Text style={s.loadingText}>Loading notifications…</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContent}
          onRefresh={loadNotifications}
          refreshing={loading}
        >
          <SectionLabel
            label={
              filter === "all"
                ? "All Notifications"
                : filter === "unread"
                ? "Unread Notifications"
                : filter === "orders"
                ? "Order Notifications"
                : "Announcement Notifications"
            }
          />

          {filtered.length === 0 ? (
            <EmptyState filter={filter} />
          ) : (
            <View style={s.listWrap}>
              {filtered.map((item, i) => (
                <View
                  key={item.id}
                  ref={(el) => {
                    if (el) itemRefs.current[item.id] = el;
                  }}
                  style={
                    highlightedId === item.id
                      ? s.highlightedCardWrap
                      : undefined
                  }
                >
                  <NotifRow
                    item={item}
                    onRead={markRead}
                    navigation={navigation}
                    delay={Math.min(i * 65, 390)}
                  />
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: T.bg,
  },

  // Slide-down heads-up notification
  topBannerHost: {
    position: "absolute",
    top: Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 8,
    left: 12,
    right: 12,
    zIndex: 9999,
    elevation: 30,
  },
  topBannerTouchable: {
    borderRadius: 17,
  },
  topBanner: {
    minHeight: 84,
    borderRadius: 17,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    shadowColor: "#15350d",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.24,
    shadowRadius: 13,
    elevation: 18,
  },
  topBannerGoldLine: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: T.gold,
  },
  topBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.23)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
    marginRight: 10,
  },
  topBannerTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  topBannerMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3,
  },
  topBannerBrand: {
    fontSize: 7.5,
    letterSpacing: 1.35,
    color: "rgba(255,255,255,0.66)",
    fontFamily: BOLD,
  },
  topBannerNowDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: T.gold,
    marginHorizontal: 6,
  },
  topBannerNow: {
    fontSize: 7.5,
    color: T.gold,
    letterSpacing: 0.7,
    fontFamily: BOLD,
  },
  topBannerTitle: {
    fontSize: 12.5,
    color: T.white,
    fontFamily: BOLD,
    lineHeight: 16,
  },
  topBannerBody: {
    marginTop: 2,
    fontSize: 10.5,
    color: "rgba(255,255,255,0.76)",
    fontFamily: MONO,
    lineHeight: 14,
  },
  topBannerClose: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },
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

  // Header — same structure as Announcement screen
  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  eyebrow: {
    fontSize: 9,
    color: "rgba(255,255,255,0.65)",
    letterSpacing: 2.2,
    fontFamily: BOLD,
  },
  headerTitle: {
    fontSize: 20,
    color: T.white,
    letterSpacing: -0.4,
    marginTop: 3,
    fontFamily: BOLD,
  },
  headerSubtitle: {
    fontSize: 10.5,
    color: "rgba(255,255,255,0.68)",
    marginTop: 4,
    fontFamily: MONO,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  unreadChip: {
    minWidth: 36,
    height: 36,
    borderRadius: 11,
    paddingHorizontal: 9,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  unreadPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: T.gold,
  },
  unreadChipText: {
    color: T.white,
    fontSize: 10,
    fontFamily: BOLD,
  },

  // Tabs — same as Announcement screen
  tabsRow: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: T.white,
    borderBottomWidth: 1,
    borderBottomColor: T.border,
  },
  tab: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: T.green50,
    borderWidth: 1,
    borderColor: T.green100,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  tabOn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  tabTxt: {
    fontSize: 11,
    color: T.muted,
    fontFamily: MONO,
  },
  tabOnTxt: {
    fontSize: 11,
    color: T.white,
    fontFamily: BOLD,
  },
  tabBadge: {
    backgroundColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 5,
  },
  tabBadgeTxt: {
    color: T.white,
    fontSize: 9.5,
    fontFamily: BOLD,
  },
  tabBadgeOff: {
    backgroundColor: T.green100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tabBadgeOffTxt: {
    color: T.green800,
    fontSize: 9.5,
    fontFamily: BOLD,
  },

  // Main list area
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 90,
  },
  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionAccent: {
    width: 4,
    height: 14,
    borderRadius: 2,
  },
  sectionLabelText: {
    fontSize: 11,
    color: T.textDark,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontFamily: BOLD,
  },
  listWrap: {
    width: "100%",
  },
  highlightedCardWrap: {
    borderRadius: 18,
    backgroundColor: T.teal50,
    borderWidth: 2,
    borderColor: T.teal600,
    marginBottom: 9,
  },

  // Notification card — modeled after AnnouncementCard
  card: {
    flexDirection: "row",
    backgroundColor: T.white,
    borderRadius: 17,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 7,
    elevation: 3,
    overflow: "hidden",
  },
  cardUnread: {
    borderColor: "rgba(80,152,32,0.34)",
    shadowOpacity: 0.1,
  },
  cardAccent: {
    width: 4,
  },
  cardBody: {
    flex: 1,
    padding: 13,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  iconChip: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  cardHeaderText: {
    flex: 1,
    marginLeft: 10,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginBottom: 4,
  },
  typeBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  typeBadgeTxt: {
    fontSize: 7.5,
    letterSpacing: 0.45,
    textTransform: "uppercase",
    fontFamily: BOLD,
  },
  newBadge: {
    backgroundColor: T.green50,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: T.green100,
  },
  newBadgeTxt: {
    fontSize: 7.5,
    color: T.green700,
    fontFamily: BOLD,
  },
  timeAgo: {
    fontSize: 9.5,
    color: T.mutedLt,
    fontFamily: MONO,
  },
  notifTitle: {
    fontSize: 13,
    color: T.ink,
    lineHeight: 17,
    fontFamily: BOLD,
  },
  notifBody: {
    fontSize: 12,
    color: T.muted,
    lineHeight: 17,
    marginTop: 9,
    fontFamily: MONO,
  },
  tapHint: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 2,
  },
  tapHintTxt: {
    fontSize: 9.5,
    color: T.mutedLt,
    fontFamily: MONO,
  },

  // Expanded low-stock details
  expandedWrap: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: T.border,
    paddingTop: 10,
    gap: 6,
  },
  expandedEmpty: {
    fontSize: 11,
    color: T.mutedLt,
    fontFamily: MONO,
  },
  branchGroup: {
    marginBottom: 8,
  },
  branchHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  urgencyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  branchHeaderTxt: {
    fontSize: 10.5,
    color: T.textDark,
    textTransform: "uppercase",
    letterSpacing: 0.45,
    fontFamily: BOLD,
  },
  branchCountChip: {
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 2,
  },
  branchCountTxt: {
    fontSize: 9.5,
    fontFamily: BOLD,
  },
  lowStockRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 7,
    paddingHorizontal: 9,
    backgroundColor: T.orangeBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(229,154,34,0.22)",
    marginBottom: 5,
  },
  lowStockName: {
    fontSize: 11.5,
    color: T.textDark,
    fontFamily: BOLD,
  },
  lowStockBadge: {
    alignItems: "flex-end",
    marginLeft: 8,
  },
  lowStockStock: {
    fontSize: 10.5,
    color: T.orange,
    fontFamily: BOLD,
  },

  // Loading / empty states
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: T.bg,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12.5,
    color: T.muted,
    fontFamily: MONO,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 54,
    paddingBottom: 36,
    gap: 9,
  },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: T.green50,
    borderWidth: 1,
    borderColor: T.green100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 14,
    color: T.textDark,
    fontFamily: BOLD,
  },
  emptySubtitle: {
    fontSize: 11.5,
    color: T.mutedLt,
    fontFamily: MONO,
    textAlign: "center",
    paddingHorizontal: 28,
    lineHeight: 17,
  },
});