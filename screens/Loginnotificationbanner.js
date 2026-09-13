import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Easing, Platform, TouchableOpacity,
  View, Text, StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/api";

const MONO = Platform.OS === "ios" ? "Courier New" : "monospace";

const T = {
  green800: "#2E7D32", green600: "#43A047", green50: "#E8F5E9",
  teal600: "#00897B", teal50: "#E0F2F1",
  gold1: "#C9A84C", gold2: "#B8973A", gold3: "#D4B86A",
  white: "#FFFFFF",
  ink: "#0D2B1E", textDark: "#1A3A2A",
  muted: "#5A7A65",
  orange: "#F59E0B", orangeBg: "#FFFBEB",
  blue: "#3B82F6", blueBg: "#EFF6FF",
  purple: "#8B5CF6", purpleBg: "#F5F3FF",
  red: "#EF4444", redBg: "#FFF1F1",
  border: "#D1EEDD",
};

const TYPE_CONFIG = {
  order_pending:   { icon: "cube-outline",            color: T.orange,  bg: T.orangeBg },
  order_shipping:  { icon: "bicycle-outline",          color: T.blue,    bg: T.blueBg   },
  order_received:  { icon: "checkmark-circle-outline", color: T.green600,bg: T.green50  },
  order_cancelled: { icon: "close-circle-outline",     color: T.red,     bg: T.redBg    },
  announcement:    { icon: "megaphone-outline",         color: T.purple,  bg: T.purpleBg },
  default:         { icon: "notifications-outline",    color: T.teal600, bg: T.teal50   },
};

function getTypeConfig(type) {
  return TYPE_CONFIG[type] || TYPE_CONFIG.default;
}

export default function LoginNotificationBanner({
  notification,
  onDismiss,
  onPress,
  autoHideMs = 4500,
}) {
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const progress   = useRef(new Animated.Value(1)).current;
  const [visible, setVisible] = useState(true);

  const dismiss = () => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -120, duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(opacity,    { toValue: 0,    duration: 280, useNativeDriver: true }),
    ]).start(() => {
      setVisible(false);
      onDismiss?.();
    });
  };

  useEffect(() => {
    if (!notification) return;

    // Slide in
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
      Animated.timing(opacity,    { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();

    // Progress bar drains over autoHideMs
    Animated.timing(progress, {
      toValue: 0,
      duration: autoHideMs,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    // Auto-dismiss
    const timer = setTimeout(dismiss, autoHideMs);
    return () => clearTimeout(timer);
  }, [notification]);

  if (!notification || !visible) return null;

  const cfg = getTypeConfig(notification.type);
  const TOP  = Platform.OS === "ios" ? 54 : 32;

  return (
    <Animated.View
      style={[s.wrapper, { top: TOP, opacity, transform: [{ translateY }] }]}
      pointerEvents="box-none"
    >
      {/* Card */}
      <TouchableOpacity activeOpacity={0.88} onPress={() => { dismiss(); onPress?.(); }} style={s.card}>
        {/* Gold accent bar */}
        <LinearGradient
          colors={[T.gold1, T.gold3, T.gold2]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={s.accentBar}
        />

        {/* Icon */}
        <View style={[s.iconWrap, { backgroundColor: cfg.bg }]}>
          <Ionicons name={cfg.icon} size={20} color={cfg.color} />
        </View>

        {/* Text */}
        <View style={s.textWrap}>
          <View style={s.labelRow}>
            <View style={[s.badge, { backgroundColor: cfg.bg }]}>
              <Text style={[s.badgeTxt, { color: cfg.color }]}>
                {notification.type?.replace(/_/g, " ").toUpperCase() || "NOTIFICATION"}
              </Text>
            </View>
            <Text style={s.newTag}>● NEW</Text>
          </View>
          <Text style={s.title} numberOfLines={1}>{notification.title}</Text>
          <Text style={s.body}  numberOfLines={2}>{notification.body}</Text>
        </View>

        {/* Dismiss X */}
        <TouchableOpacity onPress={dismiss} style={s.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="close" size={15} color={T.muted} />
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Progress bar */}
      <Animated.View
        style={[
          s.progressBar,
          {
            width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            backgroundColor: cfg.color,
          },
        ]}
      />
    </Animated.View>
  );
}

// ─── Convenience hook ─────────────────────────────────────────────────────────
/**
 * useLoginNotification()
 *
 * Call this inside your Login screen (or wherever login succeeds).
 * After a successful login, call `fetchAndShow(userId)`.
 *
 * Returns { bannerNotif, clearBanner } for use with the component above.
 *
 * Example:
 *   const { bannerNotif, clearBanner, fetchAndShow } = useLoginNotification();
 *
 *   // on login success:
 *   await AsyncStorage.setItem("userId", userId.toString());
 *   fetchAndShow(userId);
 *   navigation.navigate("Home");
 *
 *   // In your root navigator / layout:
 *   <LoginNotificationBanner
 *     notification={bannerNotif}
 *     onDismiss={clearBanner}
 *     onPress={() => { clearBanner(); navigation.navigate("Notifications"); }}
 *   />
 */
export function useLoginNotification() {
  const [bannerNotif, setBannerNotif] = useState(null);

  const fetchAndShow = async (userId) => {
    try {
      const data = await apiFetch(`/notifications?userId=${userId}`, { method: "GET" });
      if (!Array.isArray(data)) return;
      const latest = data
        .filter(n => !n.is_read)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      if (latest) setBannerNotif(latest);
    } catch (e) {
      console.log("useLoginNotification fetchAndShow error:", e);
    }
  };

  const clearBanner = () => setBannerNotif(null);

  return { bannerNotif, clearBanner, fetchAndShow };
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16, right: 16,
    zIndex: 9999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.white,
    borderRadius: 18,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: T.border,
    overflow: "hidden",
  },
  accentBar: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    height: 3,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  iconWrap: {
    width: 44, height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
    marginRight:12,
  },
  textWrap: { flex: 1 },
  labelRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  badge: {
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginRight: 6,
  },
  badgeTxt: {
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 0.5,
    fontFamily: MONO,
  },
  newTag: {
    fontSize: 8.5,
    fontWeight: "800",
    color: T.teal600,
    letterSpacing: 1,
    fontFamily: MONO,
  },
  title: {
    fontSize: 13.5,
    fontWeight: "800",
    color: T.ink,
    marginBottom: 2,
  },
  body: {
    fontSize: 12,
    color: T.muted,
    lineHeight: 16,
  },
  closeBtn: {
    width: 26, height: 26,
    borderRadius: 8,
    backgroundColor: T.green50,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    marginTop: 2,
  },
  progressBar: {
    height: 3,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: 3,
  },
});