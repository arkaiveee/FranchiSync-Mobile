import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
  StatusBar,
  AppState,
  DeviceEventEmitter,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ExpoBlur from "expo-blur";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  useAudioPlayer,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  preload,
} from "expo-audio";
import { apiFetch } from "../api/api";

const BlurView = ExpoBlur.BlurView;
const HAS_BLUR_TARGET = !!ExpoBlur.BlurTargetView;

// This component is intended for: /components/GlobalNotificationPopup.js
// Your sound file should be: /assets/sounds/ting.mp3
const TING_SOUND = require("../assets/sounds/ting.mp3");

const POLL_MS = 2000;
const BANNER_DURATION = 4200;
const CHANNEL_ID = "ifranchise-alerts-v4";
const CHANGE_EVENT = "ifranchise-notifications-changed";

// Never show the custom popup on authentication / pre-login screens.
const AUTH_ROUTES = new Set(["Splash", "Login", "Otp", "ApplicationSent"]);


// Preload at module scope so the first alert is not waiting for the MP3 to load.
if (Platform.OS !== "web") {
  try {
    preload(TING_SOUND);
  } catch (_) {}
}

// Foreground OS notification behavior.
// Suppress the native foreground banner here because this app uses the
// authenticated custom slide-down banner below. This also prevents a
// notification from appearing on Splash/Login/Otp before the user signs in.
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: false,
      shouldShowList: false,
    }),
  });
}

const COLORS = {
  green900: "#2c5c16",
  green700: "#3b791e",
  green500: "#509820",
  green50: "#f1f8e8",
  gold: "#d4a63c",
  white: "#FFFFFF",
};

const TYPE_CONFIG = {
  announcement: { icon: "megaphone-outline" },
  low_stock: { icon: "alert-circle-outline" },
  order_pending: { icon: "cube-outline" },
  order_shipping: { icon: "bicycle-outline" },
  order_received: { icon: "checkmark-circle-outline" },
  order_cancelled: { icon: "close-circle-outline" },
  default: { icon: "notifications-outline" },
};

function typeConfig(type) {
  return TYPE_CONFIG[type] || TYPE_CONFIG.default;
}

function signature(item) {
  return [
    item?.id ?? "",
    item?.title ?? "",
    item?.body ?? "",
    item?.type ?? "",
    item?.reference_id ?? "",
    item?.updated_at ?? item?.created_at ?? "",
  ].join("|");
}

function contentKey(item) {
  return [
    item?.title ?? "",
    item?.body ?? "",
    item?.type ?? "",
    item?.reference_id ?? "",
  ].join("|");
}

function newest(items) {
  return [...items].sort(
    (a, b) =>
      new Date(b?.updated_at ?? b?.created_at ?? 0) -
      new Date(a?.updated_at ?? a?.created_at ?? 0)
  )[0];
}

export default function GlobalNotificationPopup({ navigationRef, blurTargetRef }) {
  const [banner, setBanner] = useState(null);
  const bannerY = useRef(new Animated.Value(-170)).current;
  const bannerOpacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);

  const snapshotRef = useRef(new Map());
  const initializedRef = useRef(false);
  const pollBusyRef = useRef(false);
  const recentAlertsRef = useRef(new Map());
  const appStateRef = useRef(AppState.currentState);
  const activeUserRef = useRef(null);
  const notificationSetupRef = useRef(false);
  const receivedSubscriptionRef = useRef(null);
  const responseSubscriptionRef = useRef(null);

  const player = useAudioPlayer(TING_SOUND, {
    downloadFirst: true,
    updateInterval: 250,
  });

  useEffect(() => {
    if (Platform.OS === "web") return;

    (async () => {
      try {
        await setIsAudioActiveAsync(true);
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          interruptionMode: "mixWithOthers",
        });
        player.volume = 1;
      } catch (e) {
        console.log("notification audio setup error:", e);
      }
    })();
  }, [player]);

  // A popup is allowed only when:
  // 1) navigation is ready,
  // 2) the current route is NOT Splash/Login/Otp/ApplicationSent,
  // 3) a logged-in userId exists.
  const getActiveUserId = async () => {
    try {
      if (!navigationRef?.isReady?.()) return null;

      const routeName = navigationRef.getCurrentRoute?.()?.name;
      if (!routeName || AUTH_ROUTES.has(routeName)) return null;

      const userId = await AsyncStorage.getItem("userId");
      return userId || null;
    } catch (_) {
      return null;
    }
  };

  const resetNotificationSession = () => {
    activeUserRef.current = null;
    snapshotRef.current = new Map();
    initializedRef.current = false;
    recentAlertsRef.current.clear();

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setBanner(null);
    bannerY.setValue(-170);
    bannerOpacity.setValue(0);
  };

  const playTing = async () => {
    if (Platform.OS === "web") return;

    try {
      await setIsAudioActiveAsync(true);
      player.volume = 1;
      await player.seekTo(0);
      player.play();
    } catch (e) {
      console.log("TING PLAY ERROR:", e);
    }
  };

  const hideBanner = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(bannerY, {
        toValue: -170,
        duration: 230,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(bannerOpacity, {
        toValue: 0,
        duration: 170,
        useNativeDriver: true,
      }),
    ]).start(() => setBanner(null));
  };

  const recentlyAlerted = (item) => {
    const key = contentKey(item);
    const now = Date.now();

    // Remove old dedupe entries.
    for (const [k, time] of recentAlertsRef.current.entries()) {
      if (now - time > 10000) recentAlertsRef.current.delete(k);
    }

    const previous = recentAlertsRef.current.get(key);
    if (previous && now - previous < 8000) return true;

    recentAlertsRef.current.set(key, now);
    return false;
  };

  const showBanner = async (item, { sound = true } = {}) => {
    const activeUserId = await getActiveUserId();
    if (!activeUserId) return;

    if (!item || recentlyAlerted(item)) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    setBanner(item);
    bannerY.setValue(-170);
    bannerOpacity.setValue(0);

    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.spring(bannerY, {
          toValue: 0,
          tension: 85,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 1,
          duration: 190,
          useNativeDriver: true,
        }),
      ]).start();
    });

    if (sound) {
      // Local app sound. This uses MEDIA volume, not Android notification volume.
      playTing();
    }

    timerRef.current = setTimeout(hideBanner, BANNER_DURATION);
  };

  const syncNotifications = async ({ detectChanges = true, showOpenAlert = false } = {}) => {
    if (pollBusyRef.current) return;
    pollBusyRef.current = true;

    try {
      const userId = await getActiveUserId();

      // Splash/Login/Otp/ApplicationSent OR no authenticated user:
      // do not poll, do not sound, and do not keep an old user's snapshot.
      if (!userId) {
        if (activeUserRef.current || initializedRef.current || banner) {
          resetNotificationSession();
        }
        return;
      }

      // First authenticated sync (or a different account just logged in):
      // create a silent baseline so existing notifications do NOT pop.
      if (activeUserRef.current !== userId) {
        activeUserRef.current = userId;
        snapshotRef.current = new Map();
        initializedRef.current = false;
        recentAlertsRef.current.clear();
      }

      await ensureNotificationSetup();

      const data = await apiFetch(`/notifications?userId=${userId}`, {
        method: "GET",
      });

      const items = Array.isArray(data) ? data : [];
      const previous = snapshotRef.current;
      const nextSnapshot = new Map(
        items.map((item) => [String(item.id), signature(item)])
      );

      if (initializedRef.current && detectChanges) {
        const changed = items.filter((item) => {
          const key = String(item.id);
          return !previous.has(key) || previous.get(key) !== signature(item);
        });

        if (changed.length > 0) {
          const item = newest(changed);
          await showBanner(item, { sound: true });
          DeviceEventEmitter.emit(CHANGE_EVENT);

          await AsyncStorage.setItem(
            `ifranchise:last-global-alert:${userId}`,
            signature(item)
          ).catch(() => {});
        }
      }

      snapshotRef.current = nextSnapshot;
      initializedRef.current = true;
    } catch (e) {
      console.log("GLOBAL NOTIFICATION SYNC ERROR:", e);
    } finally {
      pollBusyRef.current = false;
    }
  };

  // Register Expo notification listeners only AFTER login.
  // The 2-second global sync below calls this lazily once an authenticated
  // route + userId are both present.
  const ensureNotificationSetup = async () => {
    if (Platform.OS === "web" || notificationSetupRef.current) return;

    const activeUserId = await getActiveUserId();
    if (!activeUserId) return;

    notificationSetupRef.current = true;

    try {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: "iFranchise Alerts",
          description: "Real-time iFranchise notifications",
          importance: Notifications.AndroidImportance.MAX,
          sound: "default",
          vibrationPattern: [0, 220, 120, 220],
          enableVibrate: true,
          lockscreenVisibility:
            Notifications.AndroidNotificationVisibility.PUBLIC,
        });
      }

      const current = await Notifications.getPermissionsAsync();
      if (current.status !== "granted") {
        await Notifications.requestPermissionsAsync();
      }

      // REAL push: custom banner only if the user is already logged in.
      receivedSubscriptionRef.current =
        Notifications.addNotificationReceivedListener(async (notification) => {
          const loggedInUserId = await getActiveUserId();
          if (!loggedInUserId) return;

          const content = notification?.request?.content || {};
          const data = content?.data || {};

          const item = {
            id:
              data?.notification_id ??
              data?.id ??
              `push:${notification?.request?.identifier ?? Date.now()}`,
            title: content?.title ?? data?.title ?? "New notification",
            body:
              content?.body ??
              data?.body ??
              data?.message ??
              "You have a new update.",
            type: data?.type ?? data?.notification_type ?? "default",
            reference_id: data?.reference_id ?? data?.referenceId ?? null,
            created_at: new Date().toISOString(),
            is_read: false,
          };

          await showBanner(item, { sound: true });
          DeviceEventEmitter.emit(CHANGE_EVENT);

          // Quietly sync API state after the push.
          setTimeout(
            () => syncNotifications({ detectChanges: false, showOpenAlert: false }),
            250
          );
        });

      responseSubscriptionRef.current =
        Notifications.addNotificationResponseReceivedListener(
          async (response) => {
            const loggedInUserId = await getActiveUserId();
            if (!loggedInUserId) return;

            const content = response?.notification?.request?.content || {};
            const data = content?.data || {};

            handleNavigate({
              id: data?.notification_id ?? data?.id,
              type: data?.type ?? data?.notification_type ?? "default",
              reference_id:
                data?.reference_id ?? data?.referenceId ?? null,
            });
          }
        );
    } catch (e) {
      notificationSetupRef.current = false;
      console.log("GLOBAL NOTIFICATION SETUP ERROR:", e);
    }
  };

  // Initial check is SILENT. Old unread notifications must not suddenly
  // pop up when the app opens or when the user has just logged in.
  useEffect(() => {
    syncNotifications({ detectChanges: false, showOpenAlert: false });
  }, []);

  // APP-WIDE fallback for backends that create DB notifications but do NOT send push.
  // This remains mounted no matter which screen is open.
  useEffect(() => {
    const interval = setInterval(() => {
      if (appStateRef.current === "active") {
        syncNotifications({ detectChanges: true });
      }
    }, POLL_MS);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      const previous = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState === "active" && previous !== "active") {
        setIsAudioActiveAsync(true).catch(() => {});
        syncNotifications({ detectChanges: true });
      }
    });

    return () => sub?.remove();
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      receivedSubscriptionRef.current?.remove?.();
      responseSubscriptionRef.current?.remove?.();
    };
  }, []);

  const markRead = async (item) => {
    if (!item?.id || String(item.id).startsWith("push:")) return;

    try {
      await apiFetch(`/notifications/${item.id}/read`, { method: "PATCH" });
      DeviceEventEmitter.emit(CHANGE_EVENT);
    } catch (_) {}
  };

  const handleNavigate = async (item) => {
    if (!item) return;

    hideBanner();
    await markRead(item);

    if (!navigationRef?.isReady?.()) return;

    if (item.type === "announcement") {
      navigationRef.navigate("Announcement", {
        highlightId: item.reference_id ?? item.id,
      });
    } else if (item.type?.startsWith("order_")) {
      navigationRef.navigate("OrderDetails", {});
    } else {
      // If your route is named differently, change only this route name.
      try {
        navigationRef.navigate("Notifications");
      } catch (_) {}
    }
  };

  if (!banner) return null;

  const top = Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 8;
  const cfg = typeConfig(banner.type);

  // Newer expo-blur (SDK 55+) uses BlurTargetView + blurTarget.
  // Older expo-blur versions use experimentalBlurMethod.
  const adaptiveBlurProps =
    Platform.OS === "android"
      ? HAS_BLUR_TARGET
        ? {
            blurTarget: blurTargetRef,
            blurMethod: "dimezisBlurView",
          }
        : {
            experimentalBlurMethod: "dimezisBlurView",
          }
      : {};

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        s.host,
        {
          top,
          opacity: bannerOpacity,
          transform: [{ translateY: bannerY }],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => handleNavigate(banner)}
        style={s.touchable}
      >
        <BlurView
          intensity={58}
          tint="light"
          {...adaptiveBlurProps}
          style={s.banner}
        >
          {/* Very light translucent wash only — the screen behind supplies the color. */}
          <View pointerEvents="none" style={s.adaptiveGlassTint} />

          <View style={s.iconWrap}>
            <Ionicons name={cfg.icon} size={20} color="#2c5c16" />
          </View>

          <View style={s.textWrap}>
            <View style={s.metaRow}>
              <Text style={s.brand}>IFRANCHISE</Text>
              <View style={s.nowDot} />
              <Text style={s.now}>NOW</Text>
            </View>

            <Text style={s.title} numberOfLines={1}>
              {banner.title || "New notification"}
            </Text>
            <Text style={s.body} numberOfLines={2}>
              {banner.body || "You have a new update."}
            </Text>
          </View>

          <TouchableOpacity
            onPress={hideBanner}
            hitSlop={{ top: 12, right: 12, bottom: 12, left: 12 }}
            style={s.closeBtn}
          >
            <Ionicons name="close" size={17} color="rgba(20,35,44,0.72)" />
          </TouchableOpacity>
        </BlurView>
      </TouchableOpacity>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  host: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 999999,
    elevation: 999,
  },
  touchable: {
    borderRadius: 18,
  },
  banner: {
    minHeight: 88,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 13,
    paddingRight: 42,
    overflow: "hidden",

    // NO fixed gray/green background.
    // BlurView gets its visible color from the current screen behind it.
    backgroundColor: "transparent",

    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.68)",

    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.13,
    shadowRadius: 14,
    elevation: 18,
  },

  adaptiveGlassTint: {
    ...StyleSheet.absoluteFillObject,

    // A faint milky layer like the iOS notification reference.
    // Low alpha means the underlying screen color still shows through.
    backgroundColor: "rgba(255,255,255,0.30)",
  },

  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.42)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 3,
    marginRight: 11,
  },
  textWrap: {
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3,
  },
  brand: {
    color: "rgba(27,57,78,0.66)",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  nowDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(44,92,22,0.72)",
    marginHorizontal: 6,
  },
  now: {
    color: "rgba(27,57,78,0.62)",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1,
  },
  title: {
    color: "#17242D",
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: "800",
  },
  body: {
    color: "rgba(23,36,45,0.76)",
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  closeBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.34)",
  },
});