import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
  Dimensions,
  Alert,
  Animated,
  Easing,
  StatusBar,
  LayoutAnimation,
  UIManager,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch, clearMobileSession } from "../api/api";
import { setItem, removeItem } from "../utils/storage";
import Constants from "expo-constants";
import Svg, { Path } from "react-native-svg";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import NotificationBell from "./NotificationBell";

const { width } = Dimensions.get("window");

// Smooth automatic layout transitions (edit-mode toggles, hints appearing, etc.)
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const animateLayout = () => {
  LayoutAnimation.configureNext(
    LayoutAnimation.create(
      260,
      LayoutAnimation.Types.easeInEaseOut,
      LayoutAnimation.Properties.opacity,
    ),
  );
};

// ─── Fonts (aligned with Login / Splash / Shop / Announcements / Home) ───────
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

const STRICT_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});
// ─── Brand palette (aligned with Login / Splash / Shop / Announcements / Home) ─
const T = {
  green900: "#2c5c16",
  green800: "#2c5c16",
  green700: "#509820",
  green600: "#5aa628",
  green500: "#66b833",
  green200: "#bfe3a0",
  green100: "#dcefc9",
  green50: "#f1f8e8",
  teal800: "#a9822c",
  teal600: "#d4a63c",
  teal100: "#f6ecd2",
  teal50: "#fbf3df",
  gold1: "#d4a63c",
  gold2: "#b9822a",
  gold3: "#e6c573",
  goldLight: "#f6ecd2",
  goldBg: "#fbf3df",
  goldBorder: "#eedaab",
  yellow: "#d4a63c",
  white: "#FFFFFF",
  bg: "#FFFFFF",
  border: "rgba(44,92,22,0.14)",
  ink: "#2c5c16",
  textDark: "#2c5c16",
  muted: "rgba(44,92,22,0.62)",
  mutedLt: "rgba(44,92,22,0.38)",
  red: "#dc2626",
  redBg: "#FEF2F2",
};

const PROFILE_DEFAULTS = {
  id: null,
  firstName: "",
  lastName: "",
  middleInitial: "",
  role: "",
  branch: "",
  email: "",
  contactNumber: "",
  address: "",
  savedAddress: "",
  age: "",
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const normalizeProfile = (data) => ({
  ...PROFILE_DEFAULTS,
  ...(data || {}),
  age: data?.age === null || data?.age === undefined ? "" : String(data.age),
  savedAddress: data?.savedAddress ?? "",
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

// ─── Animated wave layer ──────────────────────────────────────────────────────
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
      }),
    ).start();
    Animated.loop(
      Animated.timing(a2, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();
  }, []);
  const tx1 = a1.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -width * 2],
  });
  const tx2 = a2.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -width * 2],
  });
  const W = width * 3,
    H = 60;
  const mkW = (yB, amp) =>
    `M0,${yB} ` +
    Array.from({ length: 12 }, (_, i) => {
      const x0 = (i / 12) * W,
        x1 = ((i + 0.5) / 12) * W,
        x2 = ((i + 1) / 12) * W;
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
      <Animated.View
        style={{ position: "absolute", transform: [{ translateX: tx1 }] }}
      >
        <Svg width={W} height={H}>
          <Path d={mkW(24, 10)} fill="rgba(255,255,255,0.18)" />
        </Svg>
      </Animated.View>
      <Animated.View
        style={{ position: "absolute", transform: [{ translateX: tx2 }] }}
      >
        <Svg width={W} height={H}>
          <Path d={mkW(32, 7)} fill="rgba(255,255,255,0.10)" />
        </Svg>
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
        Animated.timing(a, {
          toValue: 1,
          duration: dur,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    ).start();
  }, []);
  const ty = a.interpolate({ inputRange: [0, 1], outputRange: [0, -80] });
  const op = a.interpolate({
    inputRange: [0, 0.1, 0.8, 1],
    outputRange: [0, 0.4, 0.15, 0],
  });
  const sc = a.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.5, 1, 0.2],
  });
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        bottom: 16,
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: "rgba(255,255,255,0.55)",
        transform: [{ translateY: ty }, { scale: sc }],
        opacity: op,
      }}
    />
  );
}

// ─── Pulse ring ───────────────────────────────────────────────────────────────
function PulseRing({ color }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(a, {
          toValue: 1,
          duration: 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(500),
      ]),
    ).start();
  }, []);
  const sc = a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] });
  const op = a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });
  return (
    <View
      style={{
        width: 10,
        height: 10,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: color,
          transform: [{ scale: sc }],
          opacity: op,
        }}
      />
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 3.5,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

// ─── Animated press feedback — used on every tappable button on this screen ──
function AnimatedPressable({ onPress, disabled, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () =>
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 60,
      bounciness: 5,
    }).start();
  const pressOut = () =>
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 32,
      bounciness: 6,
    }).start();

  // Pull width/alignSelf out of the passed style so the outer
  // Animated.View sizes the same way the Pressable would have.
  const flatStyle = StyleSheet.flatten(style) || {};
  const wrapperSizing = {};
  if (flatStyle.width !== undefined) wrapperSizing.width = flatStyle.width;
  if (flatStyle.alignSelf !== undefined)
    wrapperSizing.alignSelf = flatStyle.alignSelf;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, wrapperSizing]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        onPressIn={pressIn}
        onPressOut={pressOut}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

// ─── Animated success / error banners — fade + slide in instead of popping in ─
function SuccessBanner() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);
  return (
    <Animated.View
      style={[
        s.successCard,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-10, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Ionicons
        name="checkmark-circle"
        size={20}
        color={T.green800}
        style={{ marginRight: 8 }}
      />
      <View style={{ flex: 1 }}>
        <Text style={s.successTitle}>Password changed successfully!</Text>
        <Text style={s.successSub}>Please log in your account again.</Text>
      </View>
    </Animated.View>
  );
}

function ErrorBanner({ text }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [text]);
  return (
    <Animated.View
      style={[
        s.errorBox,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-6, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Ionicons
        name="alert-circle"
        size={14}
        color={T.red}
        style={{ marginRight: 6 }}
      />
      <Text style={s.errorText}>{text}</Text>
    </Animated.View>
  );
}

// ─── Section Label ────────────────────────────────────────────────────────────
function SectionLabel({ label }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <LinearGradient
        colors={[T.green700, T.teal600]}
        style={{ width: 4, height: 14, borderRadius: 2 }}
      />
      <Text
        style={{
          fontSize: 11.5,
          color: T.textDark,
          letterSpacing: 0.6,
          textTransform: "uppercase",
          fontFamily: BOLD,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

// ─── Input field ──────────────────────────────────────────────────────────────
const RenderInput = ({
  label,
  value,
  field,
  half,
  keyboardType = "default",
  secure = false,
  isEditing,
  handleChange,
  showPw,
  togglePw,
  isLocked,
  rightIcon,
  placeholder,
  maxLength,
}) => {
  const [focused, setFocused] = useState(false);
  const canFocus = isEditing && !isLocked;
  return (
    <View style={[s.inputGroup, half && { width: "48%" }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={s.label}>{label}</Text>
        {isLocked && (
          <Ionicons
            name="lock-closed"
            size={10}
            color={T.mutedLt}
            style={{ marginLeft: 4, marginBottom: 4 }}
          />
        )}
      </View>
      <View
        style={[
          s.inputWrapper,
          (!isEditing || isLocked) && s.disabledInput,
          focused && canFocus && s.inputWrapperFocused,
        ]}
      >
        <TextInput
          style={s.inputField}
          value={value === null || value === undefined ? "" : String(value)}
          placeholder={placeholder}
          placeholderTextColor={T.mutedLt}
          secureTextEntry={secure && !showPw}
          keyboardType={keyboardType}
          maxLength={maxLength}
          editable={isLocked ? false : isEditing}
          onChangeText={(text) => handleChange(field, text)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {rightIcon && <View style={{ marginRight: 5 }}>{rightIcon}</View>}
        {secure && isEditing && (
          <TouchableOpacity onPress={togglePw} style={s.eyeIcon}>
            <Ionicons
              name={showPw ? "eye-off" : "eye"}
              size={18}
              color={T.green800}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ─── Order Status Card ────────────────────────────────────────────────────────
const ORDER_STEPS = [
  { key: "toShip", label: "To Ship", icon: "cube-outline" },
  { key: "shipping", label: "Shipping", icon: "bicycle-outline" },
  { key: "received", label: "Received", icon: "checkmark-circle-outline" },
];

// ── UPDATED: OrderStatusCard now reads userId from AsyncStorage before navigating ──
function OrderStatusCard({ counts, loadingOrders, navigation }) {
  const navigateToOrders = async (statusFilter = null) => {
    try {
      const userId = await AsyncStorage.getItem("userId");
      navigation.navigate("OrderDetails", {
        userId,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
    } catch (e) {
      console.log("navigateToOrders error:", e);
      navigation.navigate("OrderDetails", { userId: null });
    }
  };

  return (
    <View style={s.orderCard}>
      <LinearGradient
        colors={[T.green800, T.teal600]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ height: 3, borderRadius: 2, marginBottom: 16 }}
      />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginBottom: 16,
        }}
      >
        <LinearGradient
          colors={[T.green700, T.teal600]}
          style={{ width: 4, height: 14, borderRadius: 2 }}
        />
        <Text
          style={{
            fontSize: 11.5,
            color: T.textDark,
            letterSpacing: 0.6,
            textTransform: "uppercase",
            fontFamily: BOLD,
          }}
        >
          My Orders
        </Text>
        {/* ── UPDATED: "View All" passes userId ── */}
        <TouchableOpacity
          style={{ marginLeft: "auto" }}
          onPress={() => navigateToOrders(null)}
        >
          <Text style={{ fontSize: 11, color: T.green700, fontFamily: BOLD }}>
            View All ›
          </Text>
        </TouchableOpacity>
      </View>
      <View style={s.orderSteps}>
        {ORDER_STEPS.map((step, i) => (
          <React.Fragment key={step.key}>
            {/* ── UPDATED: each step tap passes userId + status ── */}
            <TouchableOpacity
              style={s.orderStep}
              activeOpacity={0.7}
              onPress={() => navigateToOrders(step.key)}
            >
              <View style={s.orderIconWrap}>
                {loadingOrders ? (
                  <ActivityIndicator size="small" color={T.green800} />
                ) : (
                  <>
                    <View style={s.orderIconBg}>
                      <Ionicons name={step.icon} size={22} color={T.green800} />
                    </View>
                    {counts[step.key] > 0 && (
                      <View style={s.orderBadge}>
                        <Text style={s.orderBadgeText}>{counts[step.key]}</Text>
                      </View>
                    )}
                  </>
                )}
              </View>
              <Text style={s.orderStepLabel}>{step.label}</Text>
              {!loadingOrders && (
                <Text style={s.orderStepCount}>
                  {counts[step.key] > 0 ? counts[step.key] : "—"}
                </Text>
              )}
            </TouchableOpacity>
            {i < ORDER_STEPS.length - 1 && <View style={s.orderDivider} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function ProfileScreen({ navigation }) {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // Smooth header entrance — presentation only
  const headerAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  // Staggered entrance for the three main cards — presentation only
  const orderCardAnim = useRef(new Animated.Value(0)).current;
  const infoCardAnim = useRef(new Animated.Value(0)).current;
  const securityCardAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.stagger(90, [
      Animated.timing(orderCardAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(infoCardAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(securityCardAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  const cardEntrance = (anim) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [16, 0],
        }),
      },
    ],
  });

  const [loading, setLoading] = useState(false);
  const [showPwConfirmModal, setShowPwConfirmModal] = useState(false);
  const [confirmPw, setConfirmPw] = useState("");
  const [confirmPwVisible, setConfirmPwVisible] = useState(false);
  const [pwChangedCardVisible, setPwChangedCardVisible] = useState(false);
  const [showLogoutCard, setShowLogoutCard] = useState(false);
  const [brand, setBrand] = useState("");
  const [orderCounts, setOrderCounts] = useState({
    toShip: 0,
    shipping: 0,
    received: 0,
  });
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [showFullMap, setShowFullMap] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [region, setRegion] = useState({
    latitude: 14.5995,
    longitude: 120.9842,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  const [pinCoords, setPinCoords] = useState(null);

  const [originalData, setOriginalData] = useState({ ...PROFILE_DEFAULTS });
  const [draftData, setDraftData] = useState({ ...PROFILE_DEFAULTS });
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isEditingPass, setIsEditingPass] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");

  // ── Live "Current Password" validation state ──
  // "idle" | "checking" | "valid" | "invalid"
  const [currentPwStatus, setCurrentPwStatus] = useState("idle");

  const handleChange = (field, value) => {
    if (field === "contactNumber") {
      // Allow numbers only and limit to 11 digits
      value = value.replace(/\D/g, "").slice(0, 11);
    }

    setDraftData((prev) => ({ ...prev, [field]: value }));

    if (error) setError("");
  };

  const handleGetLocation = async () => {
    setLocLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location permission is required.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const { latitude, longitude } = loc.coords;
      setRegion((prev) => ({ ...prev, latitude, longitude }));
      setPinCoords({ latitude, longitude });
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geo.length > 0) {
        const g = geo[0];
        const parts = [
          g.streetNumber,
          g.street,
          g.district,
          g.city,
          g.region,
        ].filter(Boolean);
        handleChange("address", parts.join(", "));
      }
    } catch {
      Alert.alert("Location Error", "Could not get your location.");
    } finally {
      setLocLoading(false);
    }
  };

  const handleMapReverseGeocode = async (coords) => {
    setPinCoords(coords);
    setRegion((prev) => ({ ...prev, ...coords }));
    try {
      const geo = await Location.reverseGeocodeAsync(coords);
      if (geo.length > 0) {
        const g = geo[0];
        const parts = [
          g.streetNumber,
          g.street,
          g.district,
          g.city,
          g.region,
        ].filter(Boolean);
        handleChange("address", parts.join(", "));
      }
    } catch {}
  };

  const passwordsMatch =
    draftData.newPassword === draftData.confirmPassword &&
    draftData.newPassword !== "";

  // Smoothly animated password-strength meter — presentation only
  const meterAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const target = STRICT_REGEX.test(draftData.newPassword)
      ? 100
      : draftData.newPassword.length > 0
        ? 40
        : 0;
    Animated.timing(meterAnim, {
      toValue: target,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [draftData.newPassword]);

  const forceLogout = async () => {
    try {
      try {
        await apiFetch("/mobile/logout", {
          method: "POST",
        });
      } catch (e) {
        console.log("Mobile session revoke failed:", e?.message);
      }

      await clearMobileSession();

      await Promise.all([
        removeItem("userId"),
        removeItem("userEmail"),
        removeItem("otpEmail"),
        AsyncStorage.removeItem("@user"),
      ]);

      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch (e) {
      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    }
  };

  useEffect(() => {
    let t;
    if (pwChangedCardVisible) {
      t = setTimeout(() => {
        setPwChangedCardVisible(false);
        forceLogout();
      }, 3000);
    }
    return () => t && clearTimeout(t);
  }, [pwChangedCardVisible]);

  // ── Debounced live check of "Current Password" against the server ──
  // Fires only while the Security Settings section is unlocked for editing.
  useEffect(() => {
    if (!isEditingPass) {
      setCurrentPwStatus("idle");
      return;
    }
    const pw = draftData.currentPassword;
    if (!pw || pw.length < 4) {
      setCurrentPwStatus("idle");
      return;
    }
    setCurrentPwStatus("checking");
    const handle = setTimeout(async () => {
      try {
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) {
          setCurrentPwStatus("idle");
          return;
        }
        await apiFetch("/auth/verify-password", {
          method: "POST",
          body: JSON.stringify({ userId, password: pw }),
        });
        setCurrentPwStatus("valid");
      } catch (e) {
        setCurrentPwStatus("invalid");
      }
    }, 600); // debounce so we're not hitting the server on every keystroke
    return () => clearTimeout(handle);
  }, [draftData.currentPassword, isEditingPass]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) return;
        const userStr = await AsyncStorage.getItem("@user");
        const cachedUser = userStr ? JSON.parse(userStr) : null;
        setBrand(cachedUser?.brand || "");

        const user = await apiFetch(`/api/users/${userId}`, { method: "GET" });
        const normalized = normalizeProfile(user);
        setOriginalData(normalized);
        setDraftData(normalized);
        if (Device.isDevice) {
          try {
            const { status } = await Notifications.requestPermissionsAsync();
            if (status === "granted") {
              const tokenData = await Notifications.getExpoPushTokenAsync({
                projectId:
                  Constants.expoConfig?.extra?.eas?.projectId ??
                  Constants.easConfig?.projectId,
              });
              await apiFetch(`/users/${userId}/push-token`, {
                method: "POST",
                body: JSON.stringify({ token: tokenData.data }),
              });
            }
          } catch (pushErr) {
            console.log("Push token registration skipped:", pushErr.message);
          }
        }
      } catch (e) {
        console.log("loadProfile error:", e);
      }
    };
    loadProfile();
  }, []);

  useEffect(() => {
    const loadOrderCounts = async () => {
      setLoadingOrders(true);
      try {
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) return;
        const data = await apiFetch(`/api/orders/counts?userId=${userId}`, {
          method: "GET",
        });
        setOrderCounts({
          toShip: data?.toShip ?? 0,
          shipping: data?.shipping ?? 0,
          received: data?.received ?? 0,
        });
      } catch (e) {
        console.log("loadOrderCounts: endpoint not ready yet", e?.message);
      } finally {
        setLoadingOrders(false);
      }
    };
    loadOrderCounts();

    const unsubscribe = navigation.addListener("focus", loadOrderCounts);
    return unsubscribe;
  }, [navigation]);

  const verifyPasswordFromServer = async (password) => {
    const userId = await AsyncStorage.getItem("userId");
    if (!userId) throw new Error("No userId found. Please login again.");
    await apiFetch("/auth/verify-password", {
      method: "POST",
      body: JSON.stringify({ userId, password }),
    });
  };

  const handleInitialSave = async () => {
    setError("");
    const changedInfo =
      JSON.stringify({
        firstName: draftData.firstName,
        lastName: draftData.lastName,
        middleInitial: draftData.middleInitial,
        age: draftData.age !== "" ? String(draftData.age) : "",
        address: draftData.address?.trim() ?? "",
        savedAddress: draftData.savedAddress?.trim() ?? "",
        contactNumber: draftData.contactNumber,
        email: draftData.email,
      }) !==
      JSON.stringify({
        firstName: originalData.firstName,
        lastName: originalData.lastName,
        middleInitial: originalData.middleInitial,
        age: originalData.age ?? "",
        address: originalData.address ?? "",
        savedAddress: originalData.savedAddress ?? "",
        contactNumber: originalData.contactNumber,
        email: originalData.email,
      });

    const changedPassword =
      isEditingPass && (draftData.newPassword?.length || 0) > 0;

    if (!changedInfo && !changedPassword) {
      setError("No changes to save.");
      return;
    }

    if (changedPassword) {
      if (!draftData.currentPassword || draftData.currentPassword.length < 4) {
        setError("Please enter your current password.");
        return;
      }
      if (currentPwStatus === "invalid") {
        setError("Current password is incorrect.");
        return;
      }
      if (!STRICT_REGEX.test(draftData.newPassword)) {
        setError(
          "New password must have: 1 Uppercase, 1 Number, and 1 Special character.",
        );
        return;
      }
      if (draftData.newPassword !== draftData.confirmPassword) {
        setError("New passwords do not match.");
        return;
      }
      try {
        setLoading(true);
        await verifyPasswordFromServer(draftData.currentPassword);
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) throw new Error("No userId found. Please login again.");

        const payload = {
          firstName: draftData.firstName,
          lastName: draftData.lastName,
          middleInitial: draftData.middleInitial,
          age: draftData.age !== "" ? Number(draftData.age) : null,
          address: draftData.address?.trim() ?? "",
          savedAddress: draftData.savedAddress?.trim() ?? "",
          contactNumber: draftData.contactNumber,
          email: draftData.email,
        };
        if (isEditingPass && draftData.newPassword)
          payload.newPassword = draftData.newPassword;

        const stored = await AsyncStorage.getItem("user");
        const parsed = stored ? JSON.parse(stored) : {};
        await AsyncStorage.setItem(
          "user",
          JSON.stringify({
            ...parsed,
            savedAddress: draftData.savedAddress?.trim() ?? "",
          }),
        );

        const updated = await apiFetch(`/api/users/${userId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        const n = normalizeProfile(updated.user ?? updated);

        setOriginalData(n);
        setDraftData(n);
        setIsEditingInfo(false);
        setIsEditingPass(false);
        setDraftData((prev) => ({
          ...prev,
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        }));
        setCurrentPwStatus("idle");
        await removeItem("device_token");
        animateLayout();
        setPwChangedCardVisible(true);
      } catch (e) {
        setError(e.message || "Password update failed.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setConfirmPw("");
    setConfirmPwVisible(false);
    setShowPwConfirmModal(true);
  };

  const confirmPasswordAndSave = async () => {
    try {
      setError("");
      if (!confirmPw || confirmPw.length < 4) {
        setError("Please enter your password to confirm changes.");
        return;
      }
      setLoading(true);
      await verifyPasswordFromServer(confirmPw);
      const userId = await AsyncStorage.getItem("userId");
      if (!userId) throw new Error("No userId found. Please login again.");
      const payload = {
        firstName: draftData.firstName,
        lastName: draftData.lastName,
        middleInitial: draftData.middleInitial,
        age: draftData.age !== "" ? Number(draftData.age) : null,
        address: draftData.address?.trim() ?? "",
        contactNumber: draftData.contactNumber,
        email: draftData.email,
      };
      if (isEditingPass && draftData.newPassword)
        payload.newPassword = draftData.newPassword;
      const updated = await apiFetch(`/api/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      const n = normalizeProfile(updated.user ?? updated);

      const stored = await AsyncStorage.getItem("user");
      const parsed = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(
        "user",
        JSON.stringify({
          ...parsed,
          savedAddress: draftData.savedAddress?.trim() ?? "",
        }),
      );

      setOriginalData(n);
      setDraftData(n);
      setIsEditingInfo(false);
      setIsEditingPass(false);
      setConfirmPw("");
      setDraftData((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
      setCurrentPwStatus("idle");
      setShowPwConfirmModal(false);
      Alert.alert("Success", "Profile updated!");
    } catch (e) {
      setError(e.message || "Password verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => setShowLogoutCard(true);

  // ── Right-side icon for the "Current Password" field, reflecting currentPwStatus ──
  const currentPwIcon =
    currentPwStatus === "checking" ? (
      <ActivityIndicator size="small" color={T.mutedLt} />
    ) : currentPwStatus === "valid" ? (
      <Ionicons name="checkmark-circle" size={16} color={T.green800} />
    ) : currentPwStatus === "invalid" ? (
      <Ionicons name="close-circle" size={16} color={T.red} />
    ) : null;

  if (!fontsLoaded) return null;

  const headerTopPad =
    Platform.OS === "ios" ? 74 : (StatusBar.currentHeight || 24) + 34;

  return (
    <>
      {showFullMap && (
        <View style={s.fullMapOverlay}>
          <StatusBar barStyle="light-content" backgroundColor="#000" />
          <View style={s.fullMapHeader}>
            <TouchableOpacity
              onPress={() => setShowFullMap(false)}
              style={s.fullMapBack}
            >
              <Ionicons name="arrow-back" size={18} color={T.white} />
            </TouchableOpacity>
            <Text style={s.fullMapTitle}>Pin Your Address</Text>
            <TouchableOpacity
              onPress={() => setShowFullMap(false)}
              style={s.fullMapDone}
            >
              <Text style={s.fullMapDoneTxt}>Done</Text>
            </TouchableOpacity>
          </View>
          <MapView
            style={{ flex: 1 }}
            region={region}
            onRegionChangeComplete={setRegion}
            onPress={(e) => handleMapReverseGeocode(e.nativeEvent.coordinate)}
          >
            {pinCoords && (
              <Marker
                coordinate={pinCoords}
                draggable
                onDragEnd={(e) =>
                  handleMapReverseGeocode(e.nativeEvent.coordinate)
                }
                pinColor={T.green800}
              />
            )}
          </MapView>
          <View style={s.fullMapBottom}>
            <Ionicons name="location" size={16} color={T.teal600} />
            <Text style={s.fullMapAddress} numberOfLines={2}>
              {draftData.address || "Tap the map to pin your address"}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleGetLocation}
            disabled={locLoading}
            style={s.fullMapLocBtn}
          >
            {locLoading ? (
              <ActivityIndicator size="small" color={T.white} />
            ) : (
              <Ionicons name="locate" size={16} color={T.white} />
            )}
          </TouchableOpacity>
        </View>
      )}

      <View style={s.root}>
        <StatusBar
          barStyle="light-content"
          translucent
          backgroundColor="transparent"
        />

        {/* ── HEADER — gold gradient with waves, full-bleed flush at the top edge ── */}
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
            colors={[T.gold3, T.gold1, T.gold2]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[s.header, { paddingTop: headerTopPad }]}
          >
            <WaveLayer />
            {[24, 68, 120, 175, 232, 286].map((x, i) => (
              <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
            ))}

            <View style={s.headerTop}>
              <TouchableOpacity
                style={s.backBtn}
                onPress={() => navigation.goBack()}
                activeOpacity={0.8}
              >
                <Ionicons name="chevron-back" size={19} color={T.white} />
              </TouchableOpacity>

              <View style={s.avatarWrap}>
                <LinearGradient
                  colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0.15)"]}
                  style={s.avatarRing}
                >
                  <View style={s.avatarInner}>
                    <Text style={s.avatarInitials}>
                      {(originalData.firstName?.[0] || "U") +
                        (originalData.lastName?.[0] || "")}
                    </Text>
                  </View>
                </LinearGradient>
              </View>

              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={s.eyebrow}>
                  {brand ? brand.toUpperCase() : "IFRANCHISE"}
                </Text>
                <Text style={s.headerName}>
                  {originalData.firstName
                    ? `${originalData.firstName} ${originalData.lastName}`
                    : "Loading..."}
                </Text>
                <Text style={s.headerRole}>{originalData.role || "—"}</Text>
              </View>
              <NotificationBell borderColor="#b9822a" />
            </View>
          </LinearGradient>
        </Animated.View>

        {/* ── SUCCESS BANNER ── */}
        {pwChangedCardVisible && <SuccessBanner />}

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={s.scroll}
            keyboardShouldPersistTaps="always"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View style={cardEntrance(orderCardAnim)}>
              <OrderStatusCard
                counts={orderCounts}
                loadingOrders={loadingOrders}
                navigation={navigation}
              />
            </Animated.View>

            {/* ── Account Information ── */}
            <Animated.View style={[s.card, cardEntrance(infoCardAnim)]}>
              <View style={s.sectionHeader}>
                <SectionLabel label="Account Information" />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {isEditingInfo && (
                    <AnimatedPressable
                      onPress={handleInitialSave}
                      disabled={loading}
                      style={[
                        s.editBtn,
                        {
                          backgroundColor: T.green800,
                          borderColor: T.green800,
                        },
                      ]}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color={T.white} />
                      ) : (
                        <Text style={[s.editBtnText, { color: T.white }]}>
                          Save
                        </Text>
                      )}
                    </AnimatedPressable>
                  )}
                  <AnimatedPressable
                    onPress={() => {
                      animateLayout();
                      if (isEditingInfo)
                        setDraftData((prev) => ({ ...prev, ...originalData }));
                      setIsEditingInfo(!isEditingInfo);
                    }}
                    style={[s.editBtn, isEditingInfo && s.editBtnActive]}
                  >
                    <Text
                      style={[
                        s.editBtnText,
                        isEditingInfo && { color: T.white },
                      ]}
                    >
                      {isEditingInfo ? "Cancel" : "Edit"}
                    </Text>
                  </AnimatedPressable>
                </View>
              </View>
              <View style={s.row}>
                <RenderInput
                  label="First Name"
                  value={draftData.firstName}
                  field="firstName"
                  half
                  isEditing={isEditingInfo}
                  handleChange={handleChange}
                />
                <RenderInput
                  label="Last Name"
                  value={draftData.lastName}
                  field="lastName"
                  half
                  isEditing={isEditingInfo}
                  handleChange={handleChange}
                />
              </View>
              <View style={s.row}>
                <RenderInput
                  label="Role"
                  value={draftData.role}
                  field="role"
                  half
                  isEditing={false}
                  isLocked={true}
                  handleChange={handleChange}
                />
                <RenderInput
                  label="Branch"
                  value={draftData.branch || "—"}
                  field="branch"
                  half
                  isEditing={false}
                  isLocked={true}
                  handleChange={handleChange}
                />
              </View>
              <RenderInput
                label="Contact No."
                value={draftData.contactNumber}
                field="contactNumber"
                keyboardType="phone-pad"
                isEditing={isEditingInfo}
                handleChange={handleChange}
                placeholder="e.g. 09171234567"
                maxLength={11}
              />
              {isEditingInfo && (
                <View style={{ marginBottom: 12 }}>
                  <View style={s.miniMapCard}>
                    <MapView
                      style={{ flex: 1, borderRadius: 14 }}
                      region={region}
                      scrollEnabled={false}
                      zoomEnabled={false}
                      pitchEnabled={false}
                      rotateEnabled={false}
                    >
                      {pinCoords && (
                        <Marker coordinate={pinCoords} pinColor={T.green800} />
                      )}
                    </MapView>
                    <TouchableOpacity
                      style={s.mapExpandOverlay}
                      onPress={() => setShowFullMap(true)}
                      activeOpacity={0.85}
                    >
                      <View style={s.mapExpandHint}>
                        <Ionicons name="expand" size={13} color={T.white} />
                        <Text style={s.mapExpandTxt}>Tap to pin address</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleGetLocation}
                      disabled={locLoading}
                      style={s.locBtn}
                    >
                      {locLoading ? (
                        <ActivityIndicator size="small" color={T.white} />
                      ) : (
                        <Ionicons name="locate" size={16} color={T.white} />
                      )}
                      <Text style={s.locBtnTxt}>
                        {locLoading ? "Getting..." : "Use my location"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              <RenderInput
                label="Address"
                value={draftData.address}
                field="address"
                isEditing={isEditingInfo}
                handleChange={handleChange}
              />
              <RenderInput
                label="Saved Delivery Address"
                value={draftData.savedAddress}
                field="savedAddress"
                isEditing={isEditingInfo}
                handleChange={handleChange}
                placeholder="Auto-filled from checkout map pin"
              />
            </Animated.View>

            <View style={s.divider} />

            {/* ── Security Settings ── */}
            <Animated.View style={[s.card, cardEntrance(securityCardAnim)]}>
              <View style={s.sectionHeader}>
                <SectionLabel label="Security Settings" />
                <AnimatedPressable
                  onPress={() => {
                    animateLayout();
                    if (isEditingPass) {
                      setDraftData((prev) => ({
                        ...prev,
                        currentPassword: "",
                        newPassword: "",
                        confirmPassword: "",
                      }));
                      setCurrentPwStatus("idle");
                    }
                    setIsEditingPass(!isEditingPass);
                  }}
                  style={[s.editBtn, isEditingPass && s.editBtnActive]}
                >
                  <Text
                    style={[s.editBtnText, isEditingPass && { color: T.white }]}
                  >
                    {isEditingPass ? "Cancel" : "Unlock"}
                  </Text>
                </AnimatedPressable>
              </View>

              <RenderInput
                label="Current Password *"
                value={draftData.currentPassword}
                field="currentPassword"
                secure
                placeholder="Enter current password to change password"
                isEditing={isEditingPass}
                handleChange={handleChange}
                showPw={showPw}
                togglePw={() => setShowPw(!showPw)}
                rightIcon={currentPwIcon}
              />
              {isEditingPass && currentPwStatus === "invalid" && (
                <Text style={s.pwHintError}>
                  Current password is incorrect.
                </Text>
              )}
              {isEditingPass && currentPwStatus === "valid" && (
                <Text style={s.pwHintOk}>Password verified.</Text>
              )}

              <View style={s.inputGroup}>
                <Text style={s.label}>New Password</Text>
                <View
                  style={[s.inputWrapper, !isEditingPass && s.disabledInput]}
                >
                  <TextInput
                    style={s.inputField}
                    secureTextEntry={!showPw}
                    placeholder="Enter new password"
                    placeholderTextColor={T.mutedLt}
                    value={draftData.newPassword ?? ""}
                    editable={isEditingPass}
                    onChangeText={(text) => handleChange("newPassword", text)}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {isEditingPass && (
                    <TouchableOpacity
                      onPress={() => setShowPw(!showPw)}
                      style={s.eyeIcon}
                    >
                      <Ionicons
                        name={showPw ? "eye-off" : "eye"}
                        size={18}
                        color={T.green800}
                      />
                    </TouchableOpacity>
                  )}
                </View>
                {isEditingPass && (
                  <View style={s.meterContainer}>
                    <View style={s.meterBg}>
                      <Animated.View
                        style={[
                          s.meterFill,
                          {
                            width: meterAnim.interpolate({
                              inputRange: [0, 100],
                              outputRange: ["0%", "100%"],
                            }),
                            backgroundColor: STRICT_REGEX.test(
                              draftData.newPassword,
                            )
                              ? T.green800
                              : T.red,
                          },
                        ]}
                      />
                    </View>
                    <Text style={s.strengthText}>
                      {STRICT_REGEX.test(draftData.newPassword)
                        ? "Strong"
                        : "Weak"}
                    </Text>
                  </View>
                )}
              </View>

              <RenderInput
                label="Confirm New Password"
                value={draftData.confirmPassword}
                field="confirmPassword"
                secure
                placeholder="Re-type new password"
                isEditing={isEditingPass}
                handleChange={handleChange}
                showPw={showPw}
                togglePw={() => setShowPw(!showPw)}
                rightIcon={
                  draftData.confirmPassword.length > 0 && isEditingPass ? (
                    <Ionicons
                      name={
                        passwordsMatch ? "checkmark-circle" : "close-circle"
                      }
                      size={16}
                      color={passwordsMatch ? T.green800 : T.red}
                    />
                  ) : null
                }
              />
            </Animated.View>

            {error ? <ErrorBanner text={error} /> : null}

            <AnimatedPressable
              style={s.saveBtn}
              onPress={handleInitialSave}
              disabled={loading}
            >
              <LinearGradient
                colors={[T.green800, T.teal600]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.saveBtnGrad}
              >
                {loading ? (
                  <ActivityIndicator color={T.white} />
                ) : (
                  <>
                    <Ionicons
                      name="save-outline"
                      size={17}
                      color={T.white}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={s.saveBtnText}>Save All Changes</Text>
                  </>
                )}
              </LinearGradient>
            </AnimatedPressable>

            <AnimatedPressable style={s.logoutBtn} onPress={handleLogout}>
              <Ionicons
                name="log-out-outline"
                size={17}
                color={T.red}
                style={{ marginRight: 8 }}
              />
              <Text style={s.logoutBtnText}>Logout Account</Text>
            </AnimatedPressable>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* ── Confirm Password Modal ── */}
        <Modal visible={showPwConfirmModal} transparent animationType="fade">
          <View style={s.modalOverlay}>
            <View style={s.modalCard}>
              <LinearGradient
                colors={[T.green800, T.teal600]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ height: 3, borderRadius: 2, marginBottom: 20 }}
              />
              <View style={s.modalIconWrap}>
                <Ionicons
                  name="shield-checkmark"
                  size={28}
                  color={T.green800}
                />
              </View>
              <Text style={s.modalTitle}>Confirm Password</Text>
              <Text style={s.modalSub}>
                Enter your password to save changes.
              </Text>
              <View style={[s.inputWrapper, { width: "100%", marginTop: 14 }]}>
                <TextInput
                  style={s.inputField}
                  placeholder="Your password"
                  placeholderTextColor={T.mutedLt}
                  secureTextEntry={!confirmPwVisible}
                  value={confirmPw}
                  onChangeText={setConfirmPw}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  onPress={() => setConfirmPwVisible((v) => !v)}
                  style={s.eyeIcon}
                >
                  <Ionicons
                    name={confirmPwVisible ? "eye-off" : "eye"}
                    size={18}
                    color={T.green800}
                  />
                </TouchableOpacity>
              </View>
              {error ? (
                <View style={[s.errorBox, { width: "100%", marginTop: 10 }]}>
                  <Text style={s.errorText}>{error}</Text>
                </View>
              ) : null}
              <AnimatedPressable
                style={[
                  s.saveBtn,
                  { marginTop: 16, width: "100%", opacity: loading ? 0.7 : 1 },
                ]}
                onPress={confirmPasswordAndSave}
                disabled={loading}
              >
                <LinearGradient
                  colors={[T.green800, T.teal600]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.saveBtnGrad}
                >
                  {loading ? (
                    <ActivityIndicator color={T.white} />
                  ) : (
                    <Text style={s.saveBtnText}>Save Changes</Text>
                  )}
                </LinearGradient>
              </AnimatedPressable>
              <TouchableOpacity
                onPress={() => {
                  setShowPwConfirmModal(false);
                  setConfirmPw("");
                }}
                style={{ marginTop: 14 }}
              >
                <Text style={s.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ── Logout Modal ── */}
        <Modal visible={showLogoutCard} transparent animationType="fade">
          <View style={s.modalOverlay}>
            <View style={s.modalCard}>
              <View
                style={{
                  height: 3,
                  borderRadius: 2,
                  marginBottom: 20,
                  backgroundColor: T.red,
                }}
              />
              <View
                style={[
                  s.modalIconWrap,
                  { backgroundColor: "#FFF1F1", borderColor: "#FFCDD2" },
                ]}
              >
                <Ionicons name="log-out-outline" size={28} color={T.red} />
              </View>
              <Text style={[s.modalTitle, { color: T.red }]}>Log out?</Text>
              <Text style={s.modalSub}>
                You will be signed out of your account.
              </Text>
              <AnimatedPressable
                style={[s.saveBtn, { marginTop: 16, width: "100%" }]}
                onPress={() => {
                  setShowLogoutCard(false);
                  forceLogout();
                }}
              >
                <LinearGradient
                  colors={["#EF4444", "#DC2626"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.saveBtnGrad}
                >
                  <Text style={s.saveBtnText}>Logout</Text>
                </LinearGradient>
              </AnimatedPressable>
              <TouchableOpacity
                onPress={() => setShowLogoutCard(false)}
                style={{ marginTop: 14 }}
              >
                <Text style={s.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },

  // Header
  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  headerTop: { flexDirection: "row", alignItems: "center" },
  eyebrow: {
    fontSize: 9,
    color: "rgba(255,255,255,0.65)",
    letterSpacing: 2.2,
    fontFamily: BOLD,
  },
  headerName: {
    fontSize: 19,
    color: T.white,
    letterSpacing: -0.4,
    marginTop: 2,
    fontFamily: BOLD,
  },
  headerRole: {
    fontSize: 11,
    color: "rgba(255,255,255,0.75)",
    fontFamily: MONO,
    marginTop: 2,
  },

  avatarWrap: { alignItems: "center", justifyContent: "center" },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 18,
    padding: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInner: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { fontSize: 20, color: T.gold2, fontFamily: BOLD },

  liveChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  liveTxt: {
    fontSize: 9,
    color: T.white,
    letterSpacing: 1.5,
    fontFamily: BOLD,
  },

  // Success banner
  successCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderColor: "#BBF7D0",
    borderWidth: 1,
    marginHorizontal: 18,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
  },
  successTitle: { fontSize: 13, color: "#065F46", fontFamily: BOLD },
  successSub: {
    fontSize: 11,
    color: "#065F46",
    marginTop: 2,
    fontFamily: MONO,
  },

  scroll: { padding: 18 },

  // Order card
  orderCard: {
    backgroundColor: T.white,
    borderRadius: 18,
    marginBottom: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    overflow: "hidden",
  },
  orderSteps: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  orderStep: { flex: 1, alignItems: "center", gap: 6 },
  orderIconWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  orderIconBg: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: T.green50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: T.green100,
  },
  orderBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: T.red,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  orderBadgeText: { color: T.white, fontSize: 10, fontFamily: BOLD },
  orderStepLabel: {
    fontSize: 10,
    color: T.muted,
    textAlign: "center",
    fontFamily: BOLD,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  orderStepCount: { fontSize: 14, color: T.green800, fontFamily: BOLD },
  orderDivider: {
    width: 1,
    height: 44,
    backgroundColor: T.border,
    marginHorizontal: 4,
  },

  // Content cards
  card: {
    backgroundColor: T.white,
    borderRadius: 18,
    padding: 17,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  editBtn: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: T.green800,
  },
  editBtnActive: { backgroundColor: T.green800, borderColor: T.green800 },
  editBtnText: { color: T.green800, fontSize: 10, fontFamily: BOLD },

  row: { flexDirection: "row", justifyContent: "space-between" },
  inputGroup: { marginBottom: 12 },
  label: {
    fontSize: 10,
    color: T.mutedLt,
    marginBottom: 5,
    letterSpacing: 0.6,
    fontFamily: BOLD,
    textTransform: "uppercase",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.white,
    borderWidth: 1.2,
    borderColor: T.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputWrapperFocused: { borderColor: T.green700, backgroundColor: T.white },
  inputField: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13.5,
    color: T.ink,
    fontFamily: MONO,
  },
  disabledInput: { backgroundColor: T.green50, borderColor: T.green100 },
  eyeIcon: { padding: 5 },

  divider: { height: 1, backgroundColor: T.border, marginVertical: 18 },

  meterContainer: { flexDirection: "row", alignItems: "center", marginTop: 7 },
  meterBg: {
    flex: 1,
    height: 4,
    backgroundColor: T.green100,
    borderRadius: 2,
    marginRight: 8,
  },
  meterFill: { height: "100%", borderRadius: 2 },
  strengthText: { fontSize: 10, width: 45, color: T.muted, fontFamily: BOLD },

  pwHintError: {
    fontSize: 10.5,
    color: T.red,
    marginTop: -6,
    marginBottom: 10,
    fontFamily: BOLD,
  },
  pwHintOk: {
    fontSize: 10.5,
    color: T.green800,
    marginTop: -6,
    marginBottom: 10,
    fontFamily: BOLD,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.redBg,
    padding: 10,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: T.red,
    marginBottom: 14,
  },
  errorText: { color: T.red, fontSize: 12, flex: 1, fontFamily: BOLD },

  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: {
    paddingVertical: 15,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  saveBtnText: {
    color: T.white,
    fontSize: 14,
    letterSpacing: 0.2,
    fontFamily: BOLD,
  },

  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    borderRadius: 14,
    marginTop: 12,
    borderWidth: 1.2,
    borderColor: T.red,
    marginBottom: 28,
  },
  logoutBtnText: { color: T.red, fontSize: 13.5, fontFamily: BOLD },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,54,34,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: width * 0.88,
    backgroundColor: T.white,
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    overflow: "hidden",
  },
  modalIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: T.green50,
    borderWidth: 1,
    borderColor: T.green100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    color: T.ink,
    letterSpacing: -0.3,
    fontFamily: BOLD,
  },
  modalSub: {
    fontSize: 12,
    color: T.muted,
    textAlign: "center",
    marginVertical: 8,
    lineHeight: 18,
    fontFamily: MONO,
  },
  cancelTxt: { color: T.mutedLt, fontSize: 12, fontFamily: BOLD },

  // Map picker (Address field)
  miniMapCard: {
    height: 155,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: T.border,
    overflow: "hidden",
    position: "relative",
  },
  mapExpandOverlay: { position: "absolute", inset: 0, borderRadius: 14 },
  mapExpandHint: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  mapExpandTxt: { color: T.white, fontSize: 11, fontFamily: BOLD },
  locBtn: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: T.green800,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  locBtnTxt: { color: T.white, fontSize: 11, fontFamily: BOLD },

  // Full map
  fullMapOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    flex: 1,
  },
  fullMapHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: T.green800,
    paddingTop: Platform.OS === "ios" ? 54 : 32,
    paddingBottom: 14,
    paddingHorizontal: 18,
  },
  fullMapBack: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  fullMapTitle: {
    fontSize: 15,
    color: T.white,
    letterSpacing: 0.2,
    fontFamily: BOLD,
  },
  fullMapDone: {
    backgroundColor: T.yellow,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  fullMapDoneTxt: { fontSize: 13, color: T.green900, fontFamily: BOLD },
  fullMapBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: T.white,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: T.border,
    paddingBottom: Platform.OS === "ios" ? 32 : 16,
  },
  fullMapAddress: { flex: 1, fontSize: 13, color: T.ink, fontFamily: MONO },
  fullMapLocBtn: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 110 : 90,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: T.green800,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    marginRight: 12,
  },
});
