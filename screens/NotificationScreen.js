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
  AppState,
  DeviceEventEmitter,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useAudioPlayer } from "expo-audio";
import Svg, { Defs, Pattern, Circle, Rect } from "react-native-svg";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { apiFetch } from "../api/api";

const TING_SOUND = require("../assets/sounds/ting.mp3");
const SOUND_CHANNEL_ID = "ifranchise-alerts-v2";
const TOP_BANNER_DURATION = 4200;
const USE_GLOBAL_NOTIFICATION_MANAGER = true;
const GLOBAL_NOTIFICATION_CHANGE_EVENT = "ifranchise-notifications-changed";

// ─── Fonts ────────────────────────────────────────────────────────────────────
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

// ─── Palette — same light, flat, green-tinted look as the Dashboard ──────────
const T = {
  green900: "#1f4310",
  green800: "#2c5c16",
  green700: "#2c5c16",
  green600: "#5aa628",
  green500: "#66b833",
  green200: "#bfe3a0",
  green100: "#dcefc9",
  green50: "#f1f8e8",
  action: "#4b8a26",

  teal600: "#d4a63c",
  teal50: "#fbf3df",
  gold: "#d4a63c",
  goldDark: "#b9822a",

  white: "#FFFFFF",
  page: "#F6F9F2",
  chip: "#F3F6F0",
  border: "rgba(44,92,22,0.13)",
  border2: "rgba(44,92,22,0.22)",
  ink: "#141c16",
  gray: "#6b7768",
  grayLt: "#9aa596",

  blue: "#3B82F6",
  blueBg: "#EFF6FF",
  orange: "#E59A22",
  orangeBg: "#FFF8E8",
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

// ─── Small building blocks ─────────────────────────────────────────────────────
function IconChip({ name, color = T.ink, bg = T.chip, size = 34 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: `${color}30`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

// Green bar + icon + title — same card heading as the Dashboard
function SectionHead({ icon, title, sub }) {
  return (
    <View style={s.headRow}>
      <View style={s.headBar} />
      {icon ? (
        <Ionicons name={icon} size={17} color={T.action} style={{ marginRight: 7 }} />
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={s.headTitle}>{title}</Text>
        {sub ? <Text style={s.headSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

// ─── Notification type config ──────────────────────────────────────────────────
const TYPE_CONFIG = {
  order_pending: {
    icon: "cube-outline",
    color: T.goldDark,
    bg: T.teal50,
    label: "Order placed",
  },
  order_shipping: {
    icon: "bicycle-outline",
    color: T.green800,
    bg: T.green50,
    label: "Order shipped",
  },
  order_received: {
    icon: "checkmark-circle-outline",
    color: T.green800,
    bg: T.green50,
    label: "Order received",
  },
  order_cancelled: {
    icon: "close-circle-outline",
    color: T.red,
    bg: T.redBg,
    label: "Order cancelled",
  },
  announcement: {
    icon: "megaphone-outline",
    color: T.goldDark,
    bg: T.teal50,
    label: "Announcement",
  },
  low_stock: {
    icon: "alert-circle-outline",
    color: T.orange,
    bg: T.orangeBg,
    label: "Low stock",
  },
  default: {
    icon: "notifications-outline",
    color: T.green800,
    bg: T.green50,
    label: "Notification",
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
      label: "Out of stock",
      items: outOfStock,
      color: T.red,
      bg: T.redBg,
    });
  }

  if (runningLow.length > 0) {
    groups.push({
      label: "Running low",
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

  const hint =
    item.type === "low_stock"
      ? expanded
        ? "Tap to collapse stock details"
        : "Tap to view stock details"
      : item.type === "announcement"
      ? "Tap to open announcement"
      : item.type?.startsWith("order_")
      ? "Tap to view order"
      : item.is_read
      ? "Read"
      : "Tap to mark as read";

  return (
    <Animated.View style={{ opacity, transform: [{ translateX }] }}>
      <TouchableOpacity
        activeOpacity={0.86}
        onPress={handlePress}
        style={[
          s.card,
          !item.is_read && { borderLeftWidth: 4, borderLeftColor: cfg.color },
        ]}
      >
        <View style={s.cardHeader}>
          <IconChip name={cfg.icon} color={cfg.color} bg={cfg.bg} size={38} />

          <View style={s.cardHeaderText}>
            <View style={s.metaRow}>
              <View style={[s.typeBadge, { backgroundColor: cfg.bg }]}>
                <Text style={[s.typeBadgeTxt, { color: cfg.color }]}>
                  {cfg.label}
                </Text>
              </View>
              {!item.is_read && <View style={[s.unreadDot, { backgroundColor: cfg.color }]} />}
              <Text style={s.timeAgo}>{timeAgo(item.created_at)}</Text>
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
                style={{ marginVertical: 10 }}
              />
            ) : lowStockItems.length === 0 ? (
              <Text style={s.expandedEmpty}>No items found.</Text>
            ) : (
              groupByUrgency(lowStockItems).map((group) => {
                const isCollapsed = collapsedGroups[group.label];

                return (
                  <View key={group.label} style={s.group}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => toggleGroup(group.label)}
                      style={s.groupHead}
                    >
                      <View style={[s.urgencyDot, { backgroundColor: group.color }]} />
                      <Text style={s.groupTxt}>{group.label}</Text>
                      <View style={[s.groupCount, { backgroundColor: group.bg }]}>
                        <Text style={[s.groupCountTxt, { color: group.color }]}>
                          {group.items.length}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }} />
                      <Ionicons
                        name={isCollapsed ? "chevron-down" : "chevron-up"}
                        size={14}
                        color={T.grayLt}
                      />
                    </TouchableOpacity>

                    {!isCollapsed && (
                      <View style={s.table}>
                        {group.items.map((ing, i) => (
                          <TouchableOpacity
                            key={`${group.label}-${i}`}
                            activeOpacity={0.7}
                            onPress={() => handleLowStockItemPress(ing)}
                            style={[s.stockRow, i > 0 && s.stockRowDivider]}
                          >
                            <Text style={s.stockName} numberOfLines={1}>
                              {ing.name}
                            </Text>
                            <View style={[s.stockPill, { backgroundColor: group.bg }]}>
                              <Text style={[s.stockPillTxt, { color: group.color }]}>
                                {ing.stock} / {ing.min_stock} {ing.unit}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        <View style={s.hintRow}>
          <Text style={s.hintTxt}>{hint}</Text>
          <Ionicons
            name={
              item.type === "low_stock"
                ? expanded
                  ? "chevron-up"
                  : "chevron-down"
                : "chevron-forward"
            }
            size={12}
            color={T.grayLt}
          />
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
      <IconChip name={content.icon} color={T.grayLt} size={48} />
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

    if (item.id != null && !String(item.id).startsWith("push:")) {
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
    { key: "announcements", label: "Announcements", count: announcementCount },
  ];

  const sectionTitle =
    filter === "all"
      ? "All notifications"
      : filter === "unread"
      ? "Unread notifications"
      : filter === "orders"
      ? "Order notifications"
      : "Announcement notifications";

  const sectionIcon =
    filter === "orders"
      ? "cube-outline"
      : filter === "announcements"
      ? "megaphone-outline"
      : filter === "unread"
      ? "mail-unread-outline"
      : "notifications-outline";

  if (!fontsLoaded) return null;

  const topPad = Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 12;
  const bannerCfg = topBannerItem ? getTypeConfig(topBannerItem.type) : null;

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

      {/* ── TOP SLIDE-DOWN IN-APP NOTIFICATION ── */}
      {topBannerItem && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            s.topBannerHost,
            { opacity: topBannerOpacity, transform: [{ translateY: topBannerY }] },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleTopBannerPress}
            style={[s.topBanner, { borderLeftColor: bannerCfg.color }]}
          >
            <IconChip name={bannerCfg.icon} color={bannerCfg.color} bg={bannerCfg.bg} size={38} />

            <View style={s.topBannerTextWrap}>
              <Text style={s.topBannerMeta}>iFranchise · now</Text>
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
              <Ionicons name="close" size={15} color={T.gray} />
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* ── TOP BAR ── */}
      <View style={[s.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity
          style={s.sqBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={18} color={T.ink} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={s.pageTitle}>Notifications</Text>
          <Text style={s.pageSub}>
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`
              : "You're all caught up"}
          </Text>
        </View>

        <TouchableOpacity
          style={[s.sqBtn, unreadCount === 0 && { opacity: 0.45 }]}
          onPress={unreadCount > 0 ? markAllRead : undefined}
          activeOpacity={unreadCount > 0 ? 0.8 : 1}
        >
          <Ionicons name="checkmark-done-outline" size={18} color={T.action} />
        </TouchableOpacity>
      </View>

      {/* ── FILTER CHIPS ── */}
      <View style={s.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
        >
          {FILTERS.map((tab) => {
            const on = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                activeOpacity={0.8}
                style={[s.chipBtn, on && s.chipBtnOn]}
              >
                <Text style={[s.chipTxt, on && s.chipTxtOn]}>{tab.label}</Text>
                <View style={[s.chipCount, on && s.chipCountOn]}>
                  <Text style={[s.chipCountTxt, on && { color: T.white }]}>
                    {tab.count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── CONTENT ── */}
      {loading ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={T.action} />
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
          {/* Summary callout */}
          <View style={s.callout}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="pulse" size={16} color={T.action} />
              <Text style={s.calloutTitle}>
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`
                  : "You're all caught up"}
              </Text>
            </View>
            <Text style={s.calloutBody}>
              {unreadCount > 0
                ? "Open a notification to view it, or tap the double check to mark everything as read."
                : "New order, stock and announcement alerts will show up here."}
            </Text>
          </View>

          <View style={{ marginTop: 18 }}>
            <SectionHead
              icon={sectionIcon}
              title={sectionTitle}
              sub={`${filtered.length} item${filtered.length !== 1 ? "s" : ""}`}
            />
          </View>

          {filtered.length === 0 ? (
            <View style={s.emptyCard}>
              <EmptyState filter={filter} />
            </View>
          ) : (
            <View style={s.listWrap}>
              {filtered.map((item, i) => (
                <View
                  key={item.id}
                  collapsable={false}
                  ref={(el) => {
                    if (el) itemRefs.current[item.id] = el;
                  }}
                  style={highlightedId === item.id ? s.highlightedCardWrap : undefined}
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
  root: { flex: 1, backgroundColor: T.page },

  // Top bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: T.white,
    borderBottomWidth: 1,
    borderBottomColor: T.border,
  },
  sqBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: T.white,
    borderWidth: 1,
    borderColor: T.border2,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -0.5, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.gray, marginTop: 1, fontFamily: MONO },

  // Filter chips
  filterWrap: {
    paddingVertical: 12,
  },
  chipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: T.white,
    borderWidth: 1,
    borderColor: T.border2,
  },
  chipBtnOn: { backgroundColor: T.action, borderColor: T.action },
  chipTxt: { fontSize: 12, color: T.gray, fontFamily: MONO },
  chipTxtOn: { color: T.white, fontFamily: BOLD },
  chipCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    backgroundColor: T.chip,
    alignItems: "center",
  },
  chipCountOn: { backgroundColor: "rgba(255,255,255,0.25)" },
  chipCountTxt: { fontSize: 10, color: T.green800, fontFamily: BOLD },

  // Content
  scrollContent: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 110 },
  headRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -0.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.gray, marginTop: 1, fontFamily: MONO },

  callout: {
    backgroundColor: T.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: T.border,
    borderLeftWidth: 4,
    borderLeftColor: T.action,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  calloutTitle: { flex: 1, fontSize: 13.5, color: T.ink, fontFamily: BOLD },
  calloutBody: { fontSize: 11.5, color: T.gray, marginTop: 5, lineHeight: 17, fontFamily: MONO },

  listWrap: { width: "100%" },
  highlightedCardWrap: {
    borderRadius: 16,
    backgroundColor: T.teal50,
    borderWidth: 2,
    borderColor: T.teal600,
    marginBottom: 10,
    padding: 2,
  },

  // Notification card
  card: {
    backgroundColor: T.white,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: T.border,
    padding: 13,
    overflow: "hidden",
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start" },
  cardHeaderText: { flex: 1, marginLeft: 11 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 },
  typeBadge: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 },
  typeBadgeTxt: { fontSize: 10, fontFamily: BOLD },
  unreadDot: { width: 6, height: 6, borderRadius: 3 },
  timeAgo: { marginLeft: "auto", fontSize: 10, color: T.grayLt, fontFamily: MONO },
  notifTitle: { fontSize: 13.5, color: T.ink, lineHeight: 18, fontFamily: BOLD },
  notifBody: { fontSize: 12, color: T.gray, lineHeight: 17, marginTop: 10, fontFamily: MONO },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 11,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: T.green50,
  },
  hintTxt: { fontSize: 10.5, color: T.grayLt, fontFamily: MONO },

  // Expanded low-stock details
  expandedWrap: { marginTop: 12, borderTopWidth: 1, borderTopColor: T.green100, paddingTop: 10 },
  expandedEmpty: { fontSize: 11, color: T.grayLt, fontFamily: MONO },
  group: { marginBottom: 8 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  urgencyDot: { width: 7, height: 7, borderRadius: 4 },
  groupTxt: { fontSize: 12, color: T.ink, fontFamily: BOLD },
  groupCount: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  groupCountTxt: { fontSize: 10, fontFamily: BOLD },
  table: { borderRadius: 11, borderWidth: 1, borderColor: T.border, overflow: "hidden", marginTop: 4 },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 11,
    backgroundColor: T.white,
  },
  stockRowDivider: { borderTopWidth: 1, borderTopColor: T.green50 },
  stockName: { flex: 1, fontSize: 12, color: T.ink, fontFamily: BOLD },
  stockPill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 },
  stockPillTxt: { fontSize: 10.5, fontFamily: BOLD },

  // Slide-down heads-up notification
  topBannerHost: {
    position: "absolute",
    top: Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 8,
    left: 12,
    right: 12,
    zIndex: 9999,
    elevation: 30,
  },
  topBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border2,
    borderLeftWidth: 4,
    padding: 12,
    shadowColor: "#15350d",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 18,
  },
  topBannerTextWrap: { flex: 1, marginHorizontal: 11 },
  topBannerMeta: { fontSize: 9.5, color: T.grayLt, marginBottom: 2, fontFamily: MONO },
  topBannerTitle: { fontSize: 13, color: T.ink, fontFamily: BOLD, lineHeight: 17 },
  topBannerBody: { marginTop: 2, fontSize: 11, color: T.gray, fontFamily: MONO, lineHeight: 15 },
  topBannerClose: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: T.chip,
    alignItems: "center",
    justifyContent: "center",
  },

  // Loading / empty states
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 12, fontSize: 12.5, color: T.gray, fontFamily: MONO },
  emptyCard: {
    backgroundColor: T.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: T.border,
  },
  emptyState: { alignItems: "center", paddingVertical: 34, gap: 8 },
  emptyTitle: { fontSize: 14, color: T.ink, marginTop: 4, fontFamily: BOLD },
  emptySubtitle: {
    fontSize: 11.5,
    color: T.gray,
    fontFamily: MONO,
    textAlign: "center",
    paddingHorizontal: 28,
    lineHeight: 17,
  },
});