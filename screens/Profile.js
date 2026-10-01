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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/api";
import { setItem, removeItem } from "../utils/storage";
import Constants from 'expo-constants';
import Svg, { Defs, Pattern, Circle, Rect } from 'react-native-svg';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import NotificationBell from './NotificationBell';
import { useDrawer } from "../components/DrawerContext";

const { width } = Dimensions.get("window");

// Smooth automatic layout transitions (edit-mode toggles, hints appearing, etc.)
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const animateLayout = () => {
  LayoutAnimation.configureNext(LayoutAnimation.create(260, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
};

// ─── Fonts ────────────────────────────────────────────────────────────────────
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

const STRICT_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ─── Palette — same light, flat, green-tinted look as the Dashboard ──────────
const T = {
  green900: '#1f4310', green800: '#2c5c16', green700: '#2c5c16',
  green600: '#5aa628', green500: '#66b833',
  green200: '#bfe3a0', green100: '#dcefc9', green50: '#f1f8e8',
  action: '#4b8a26',
  activeBg: '#EAF3DC', activeBorder: '#a9d07a',
  gold: '#d4a63c',
  white: '#FFFFFF',
  page: '#F6F9F2',
  chip: '#F3F6F0',
  border: 'rgba(44,92,22,0.13)',
  border2: 'rgba(44,92,22,0.22)',
  ink: '#141c16',
  muted: '#6b7768',
  mutedLt: '#9aa596',
  red: '#dc2626', redBg: '#FEF2F2', redBorder: '#FFCDD2',
};

const PROFILE_DEFAULTS = {
  id: null, firstName: "", lastName: "", middleInitial: "",
  role: "", branch: "", email: "", contactNumber: "", address: "",
  savedAddress: "", age: "",
  currentPassword: "", newPassword: "", confirmPassword: "",
};

const normalizeProfile = (data) => ({
  ...PROFILE_DEFAULTS, ...(data || {}),
  age: data?.age === null || data?.age === undefined ? "" : String(data.age),
  savedAddress: data?.savedAddress ?? "",
  currentPassword: "", newPassword: "", confirmPassword: "",
});

// ─── Small building blocks ────────────────────────────────────────────────────
function IconChip({ name, color = T.ink, bg = T.chip, size = 34 }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size * 0.3,
        backgroundColor: bg, borderWidth: 1, borderColor: `${color}30`,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

// Green bar + icon + title — same card heading as the Dashboard
function SectionHead({ icon, title, sub, right }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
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

// ─── Animated press feedback — used on every tappable button on this screen ──
function AnimatedPressable({ onPress, disabled, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 60, bounciness: 5 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 32, bounciness: 6 }).start();

  // Pull width/alignSelf out of the passed style so the outer
  // Animated.View sizes the same way the Pressable would have.
  const flatStyle = StyleSheet.flatten(style) || {};
  const wrapperSizing = {};
  if (flatStyle.width !== undefined) wrapperSizing.width = flatStyle.width;
  if (flatStyle.alignSelf !== undefined) wrapperSizing.alignSelf = flatStyle.alignSelf;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, wrapperSizing]}>
      <Pressable onPress={onPress} disabled={disabled} onPressIn={pressIn} onPressOut={pressOut} style={style}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

// ─── Animated success / error banners — fade + slide in instead of popping in ─
function SuccessBanner() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[s.successCard, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] }]}>
      <Ionicons name="checkmark-circle" size={20} color={T.green800} style={{ marginRight: 8 }} />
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
    Animated.timing(anim, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [text]);
  return (
    <Animated.View style={[s.errorBox, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] }]}>
      <Ionicons name="alert-circle" size={14} color={T.red} style={{ marginRight: 6 }} />
      <Text style={s.errorText}>{text}</Text>
    </Animated.View>
  );
}

// ─── Input field ──────────────────────────────────────────────────────────────
const RenderInput = ({
  label, value, field, half, keyboardType = "default",
  secure = false, isEditing, handleChange, showPw, togglePw,
  isLocked, rightIcon, placeholder, maxLength,
}) => {
  const [focused, setFocused] = useState(false);
  const canFocus = isEditing && !isLocked;
  return (
    <View style={[s.inputGroup, half && { width: "48%" }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={s.label}>{label}</Text>
        {isLocked && (
          <Ionicons name="lock-closed" size={10} color={T.mutedLt} style={{ marginLeft: 4, marginBottom: 4 }} />
        )}
      </View>
      <View style={[
        s.inputWrapper,
        (!isEditing || isLocked) && s.disabledInput,
        focused && canFocus && s.inputWrapperFocused,
      ]}>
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
            <Ionicons name={showPw ? "eye-off" : "eye"} size={18} color={T.action} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ─── Order Status Card ────────────────────────────────────────────────────────
const ORDER_STEPS = [
  { key: "toShip",   label: "To Ship",  icon: "cube-outline" },
  { key: "shipping", label: "Shipping", icon: "bicycle-outline" },
  { key: "received", label: "Received", icon: "checkmark-circle-outline" },
];

// OrderStatusCard reads userId from AsyncStorage before navigating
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
    <View style={s.card}>
      <SectionHead
        icon="receipt-outline"
        title="My orders"
        right={
          <TouchableOpacity onPress={() => navigateToOrders(null)} style={s.viewAll} activeOpacity={0.8}>
            <Text style={s.viewAllTxt}>View all</Text>
            <Ionicons name="chevron-forward" size={12} color={T.action} />
          </TouchableOpacity>
        }
      />
      <View style={s.orderSteps}>
        {ORDER_STEPS.map((step, i) => (
          <React.Fragment key={step.key}>
            <TouchableOpacity
              style={s.orderStep}
              activeOpacity={0.7}
              onPress={() => navigateToOrders(step.key)}
            >
              <View style={s.orderIconWrap}>
                {loadingOrders ? (
                  <View style={s.orderIconBg}><ActivityIndicator size="small" color={T.action} /></View>
                ) : (
                  <>
                    <View style={s.orderIconBg}>
                      <Ionicons name={step.icon} size={20} color={T.action} />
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
                <Text style={s.orderStepCount}>{counts[step.key] > 0 ? counts[step.key] : "—"}</Text>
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
  const { openDrawer } = useDrawer();
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // Staggered entrance for the main cards — presentation only
  const orderCardAnim = useRef(new Animated.Value(0)).current;
  const infoCardAnim = useRef(new Animated.Value(0)).current;
  const securityCardAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.stagger(90, [
      Animated.timing(orderCardAnim, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(infoCardAnim, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(securityCardAnim, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);
  const cardEntrance = (anim) => ({
    opacity: anim,
    transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  });

  const [loading, setLoading] = useState(false);
  const [showPwConfirmModal, setShowPwConfirmModal] = useState(false);
  const [confirmPw, setConfirmPw] = useState("");
  const [confirmPwVisible, setConfirmPwVisible] = useState(false);
  const [pwChangedCardVisible, setPwChangedCardVisible] = useState(false);
  const [showLogoutCard, setShowLogoutCard] = useState(false);
  const [brand, setBrand] = useState("");
  const [orderCounts, setOrderCounts] = useState({ toShip: 0, shipping: 0, received: 0 });
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [showFullMap, setShowFullMap] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [region, setRegion] = useState({
    latitude: 14.5995, longitude: 120.9842,
    latitudeDelta: 0.01, longitudeDelta: 0.01,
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
      if (status !== 'granted') { Alert.alert('Permission Denied', 'Location permission is required.'); return; }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = loc.coords;
      setRegion(prev => ({ ...prev, latitude, longitude }));
      setPinCoords({ latitude, longitude });
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geo.length > 0) {
        const g = geo[0];
        const parts = [g.streetNumber, g.street, g.district, g.city, g.region].filter(Boolean);
        handleChange("address", parts.join(', '));
      }
    } catch { Alert.alert('Location Error', 'Could not get your location.'); }
    finally { setLocLoading(false); }
  };

  const handleMapReverseGeocode = async (coords) => {
    setPinCoords(coords);
    setRegion(prev => ({ ...prev, ...coords }));
    try {
      const geo = await Location.reverseGeocodeAsync(coords);
      if (geo.length > 0) {
        const g = geo[0];
        const parts = [g.streetNumber, g.street, g.district, g.city, g.region].filter(Boolean);
        handleChange("address", parts.join(', '));
      }
    } catch {}
  };

  const passwordsMatch =
    draftData.newPassword === draftData.confirmPassword && draftData.newPassword !== "";

  // Smoothly animated password-strength meter — presentation only
  const meterAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const target = STRICT_REGEX.test(draftData.newPassword) ? 100 : draftData.newPassword.length > 0 ? 40 : 0;
    Animated.timing(meterAnim, { toValue: target, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [draftData.newPassword]);

  const forceLogout = async () => {
    try {
      await removeItem("userId");
      await removeItem("userEmail");
      await removeItem("otpEmail");
      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
    } catch (e) {
      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
    }
  };

  useEffect(() => {
    let t;
    if (pwChangedCardVisible) {
      t = setTimeout(() => { setPwChangedCardVisible(false); forceLogout(); }, 3000);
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
        if (!userId) { setCurrentPwStatus("idle"); return; }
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
            if (status === 'granted') {
              const tokenData = await Notifications.getExpoPushTokenAsync({
                projectId: Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId,
              });
              await apiFetch(`/users/${userId}/push-token`, {
                method: 'POST',
                body: JSON.stringify({ token: tokenData.data }),
              });
            }
          } catch (pushErr) {
            console.log('Push token registration skipped:', pushErr.message);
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
        const data = await apiFetch(`/api/orders/counts?userId=${userId}`, { method: "GET" });
        setOrderCounts({
          toShip:   data?.toShip   ?? 0,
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
    await apiFetch("/auth/verify-password", { method: "POST", body: JSON.stringify({ userId, password }) });
  };

  const handleInitialSave = async () => {
    setError("");
    const changedInfo =
      JSON.stringify({
        firstName: draftData.firstName, lastName: draftData.lastName,
        middleInitial: draftData.middleInitial,
        age: draftData.age !== "" ? String(draftData.age) : "",
        address: draftData.address?.trim() ?? "",
        savedAddress: draftData.savedAddress?.trim() ?? "",
        contactNumber: draftData.contactNumber,
        email: draftData.email,
      }) !==
      JSON.stringify({
        firstName: originalData.firstName, lastName: originalData.lastName,
        middleInitial: originalData.middleInitial,
        age: originalData.age ?? "",
        address: originalData.address ?? "",
        savedAddress: originalData.savedAddress ?? "",
        contactNumber: originalData.contactNumber,
        email: originalData.email,
      });

    const changedPassword = isEditingPass && (draftData.newPassword?.length || 0) > 0;

    if (!changedInfo && !changedPassword) { setError("No changes to save."); return; }

    if (changedPassword) {
      if (!draftData.currentPassword || draftData.currentPassword.length < 4) {
        setError("Please enter your current password."); return;
      }
      if (currentPwStatus === "invalid") {
        setError("Current password is incorrect."); return;
      }
      if (!STRICT_REGEX.test(draftData.newPassword)) {
        setError("New password must have: 1 Uppercase, 1 Number, and 1 Special character."); return;
      }
      if (draftData.newPassword !== draftData.confirmPassword) {
        setError("New passwords do not match."); return;
      }
      try {
        setLoading(true);
        await verifyPasswordFromServer(draftData.currentPassword);
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) throw new Error("No userId found. Please login again.");

        const payload = {
          firstName: draftData.firstName, lastName: draftData.lastName,
          middleInitial: draftData.middleInitial,
          age: draftData.age !== "" ? Number(draftData.age) : null,
          address: draftData.address?.trim() ?? "",
          savedAddress: draftData.savedAddress?.trim() ?? "",
          contactNumber: draftData.contactNumber,
          email: draftData.email,
        };
        if (isEditingPass && draftData.newPassword) payload.newPassword = draftData.newPassword;

        const stored = await AsyncStorage.getItem('user');
        const parsed = stored ? JSON.parse(stored) : {};
        await AsyncStorage.setItem('user', JSON.stringify({
          ...parsed,
          savedAddress: draftData.savedAddress?.trim() ?? "",
        }));

        const updated = await apiFetch(`/api/users/${userId}`, { method: "PUT", body: JSON.stringify(payload) });
        const n = normalizeProfile(updated.user ?? updated);

        setOriginalData(n); setDraftData(n);
        setIsEditingInfo(false); setIsEditingPass(false);
        setDraftData((prev) => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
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

    setConfirmPw(""); setConfirmPwVisible(false); setShowPwConfirmModal(true);
  };

  const confirmPasswordAndSave = async () => {
    try {
      setError("");
      if (!confirmPw || confirmPw.length < 4) { setError("Please enter your password to confirm changes."); return; }
      setLoading(true);
      await verifyPasswordFromServer(confirmPw);
      const userId = await AsyncStorage.getItem("userId");
      if (!userId) throw new Error("No userId found. Please login again.");
      const payload = {
        firstName: draftData.firstName, lastName: draftData.lastName,
        middleInitial: draftData.middleInitial,
        age: draftData.age !== "" ? Number(draftData.age) : null,
        address: draftData.address?.trim() ?? "",
        contactNumber: draftData.contactNumber,
        email: draftData.email,
      };
      if (isEditingPass && draftData.newPassword) payload.newPassword = draftData.newPassword;
      const updated = await apiFetch(`/api/users/${userId}`, { method: "PUT", body: JSON.stringify(payload) });
      const n = normalizeProfile(updated.user ?? updated);

      const stored = await AsyncStorage.getItem('user');
      const parsed = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem('user', JSON.stringify({
        ...parsed,
        savedAddress: draftData.savedAddress?.trim() ?? "",
      }));

      setOriginalData(n); setDraftData(n);
      setIsEditingInfo(false); setIsEditingPass(false);
      setConfirmPw("");
      setDraftData((prev) => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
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

  const topPad = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 12;
  const initials = ((originalData.firstName?.[0] || "U") + (originalData.lastName?.[0] || "")).toUpperCase();
  const fullName = originalData.firstName ? `${originalData.firstName} ${originalData.lastName}` : "Loading...";

  return (
    <>
      {showFullMap && (
        <View style={s.fullMapOverlay}>
          <StatusBar barStyle="dark-content" backgroundColor={T.white} />
          <View style={s.fullMapHeader}>
            <TouchableOpacity onPress={() => setShowFullMap(false)} style={s.sqBtn}>
              <Ionicons name="chevron-back" size={18} color={T.ink} />
            </TouchableOpacity>
            <Text style={s.fullMapTitle}>Pin your address</Text>
            <TouchableOpacity onPress={() => setShowFullMap(false)} style={s.fullMapDone}>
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
                onDragEnd={(e) => handleMapReverseGeocode(e.nativeEvent.coordinate)}
                pinColor={T.green800}
              />
            )}
          </MapView>
          <View style={s.fullMapBottom}>
            <IconChip name="location" size={34} color={T.action} bg={T.green50} />
            <Text style={s.fullMapAddress} numberOfLines={2}>
              {draftData.address || 'Tap the map to pin your address'}
            </Text>
          </View>
          <TouchableOpacity onPress={handleGetLocation} disabled={locLoading} style={s.fullMapLocBtn}>
            {locLoading ? <ActivityIndicator size="small" color={T.white} /> : <Ionicons name="locate" size={18} color={T.white} />}
          </TouchableOpacity>
        </View>
      )}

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
            <Text style={s.pageTitle}>My Profile</Text>
           
          </View>

          {/* Dark chip keeps NotificationBell's white icon readable on the white bar */}
          <View style={s.bellWrap}>
            <NotificationBell borderColor="#2c5c16" />
          </View>
        </View>

        {/* ── SUCCESS BANNER ── */}
        {pwChangedCardVisible && <SuccessBanner />}

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>

            {/* ── Profile summary ── */}
            <View style={[s.card, s.profileCard]}>
              <View style={s.avatar}>
                <Text style={s.avatarTxt}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.profileName} numberOfLines={1}>{fullName}</Text>
                <Text style={s.profileRole}>{originalData.role || "—"}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <View style={s.pill}>
                    <Ionicons name="ribbon-outline" size={11} color={T.action} />
                    <Text style={s.pillTxt}>{brand || "iFranchise"}</Text>
                  </View>
                  <View style={s.pill}>
                    <Ionicons name="storefront-outline" size={11} color={T.action} />
                    <Text style={s.pillTxt}>{originalData.branch || "—"}</Text>
                  </View>
                </View>
              </View>
            </View>

            <Animated.View style={cardEntrance(orderCardAnim)}>
              <OrderStatusCard
                counts={orderCounts}
                loadingOrders={loadingOrders}
                navigation={navigation}
              />
            </Animated.View>

            {/* ── Account Information ── */}
            <Animated.View style={[s.card, cardEntrance(infoCardAnim)]}>
              <SectionHead
                icon="person-outline"
                title="Account information"
                right={
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {isEditingInfo && (
                      <AnimatedPressable
                        onPress={handleInitialSave}
                        disabled={loading}
                        style={[s.editBtn, s.editBtnActive]}
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color={T.white} />
                        ) : (
                          <Text style={[s.editBtnText, { color: T.white }]}>Save</Text>
                        )}
                      </AnimatedPressable>
                    )}
                    <AnimatedPressable
                      onPress={() => {
                        animateLayout();
                        if (isEditingInfo) setDraftData((prev) => ({ ...prev, ...originalData }));
                        setIsEditingInfo(!isEditingInfo);
                      }}
                      style={s.editBtn}
                    >
                      <Text style={s.editBtnText}>{isEditingInfo ? "Cancel" : "Edit"}</Text>
                    </AnimatedPressable>
                  </View>
                }
              />
              <View style={s.row}>
                <RenderInput label="First Name" value={draftData.firstName} field="firstName" half isEditing={isEditingInfo} handleChange={handleChange} />
                <RenderInput label="Last Name"  value={draftData.lastName}  field="lastName"  half isEditing={isEditingInfo} handleChange={handleChange} />
              </View>
              <View style={s.row}>
                <RenderInput label="Role" value={draftData.role} field="role" half isEditing={false} isLocked={true} handleChange={handleChange} />
                <RenderInput label="Branch" value={draftData.branch || '—'} field="branch" half isEditing={false} isLocked={true} handleChange={handleChange} />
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
                      style={{ flex: 1 }}
                      region={region}
                      scrollEnabled={false}
                      zoomEnabled={false}
                      pitchEnabled={false}
                      rotateEnabled={false}
                    >
                      {pinCoords && <Marker coordinate={pinCoords} pinColor={T.green800} />}
                    </MapView>
                    <TouchableOpacity style={s.mapExpandOverlay} onPress={() => setShowFullMap(true)} activeOpacity={0.85}>
                      <View style={s.mapExpandHint}>
                        <Ionicons name="expand" size={13} color={T.ink} />
                        <Text style={s.mapExpandTxt}>Tap to pin address</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleGetLocation} disabled={locLoading} style={s.locBtn}>
                      {locLoading ? <ActivityIndicator size="small" color={T.white} /> : <Ionicons name="locate" size={15} color={T.white} />}
                      <Text style={s.locBtnTxt}>{locLoading ? 'Getting...' : 'Use my location'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              <RenderInput label="Address" value={draftData.address} field="address" isEditing={isEditingInfo} handleChange={handleChange} />
              <RenderInput
                label="Saved Delivery Address"
                value={draftData.savedAddress}
                field="savedAddress"
                isEditing={isEditingInfo}
                handleChange={handleChange}
                placeholder="Auto-filled from checkout map pin"
              />
            </Animated.View>

            {/* ── Security Settings ── */}
            <Animated.View style={[s.card, cardEntrance(securityCardAnim)]}>
              <SectionHead
                icon="shield-checkmark-outline"
                title="Security settings"
                right={
                  <AnimatedPressable
                    onPress={() => {
                      animateLayout();
                      if (isEditingPass) {
                        setDraftData((prev) => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
                        setCurrentPwStatus("idle");
                      }
                      setIsEditingPass(!isEditingPass);
                    }}
                    style={s.editBtn}
                  >
                    <Text style={s.editBtnText}>{isEditingPass ? "Cancel" : "Unlock"}</Text>
                  </AnimatedPressable>
                }
              />

              <RenderInput
                label="Current Password *" value={draftData.currentPassword} field="currentPassword"
                secure placeholder="Enter current password to change password"
                isEditing={isEditingPass} handleChange={handleChange}
                showPw={showPw} togglePw={() => setShowPw(!showPw)}
                rightIcon={currentPwIcon}
              />
              {isEditingPass && currentPwStatus === "invalid" && (
                <Text style={s.pwHintError}>Current password is incorrect.</Text>
              )}
              {isEditingPass && currentPwStatus === "valid" && (
                <Text style={s.pwHintOk}>Password verified.</Text>
              )}

              <View style={s.inputGroup}>
                <Text style={s.label}>New Password</Text>
                <View style={[s.inputWrapper, !isEditingPass && s.disabledInput]}>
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
                    <TouchableOpacity onPress={() => setShowPw(!showPw)} style={s.eyeIcon}>
                      <Ionicons name={showPw ? "eye-off" : "eye"} size={18} color={T.action} />
                    </TouchableOpacity>
                  )}
                </View>
                {isEditingPass && (
                  <View style={s.meterContainer}>
                    <View style={s.meterBg}>
                      <Animated.View style={[s.meterFill, {
                        width: meterAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
                        backgroundColor: STRICT_REGEX.test(draftData.newPassword) ? T.action : T.red,
                      }]} />
                    </View>
                    <Text style={s.strengthText}>
                      {STRICT_REGEX.test(draftData.newPassword) ? "Strong" : "Weak"}
                    </Text>
                  </View>
                )}
              </View>

              <RenderInput
                label="Confirm New Password" value={draftData.confirmPassword} field="confirmPassword"
                secure placeholder="Re-type new password"
                isEditing={isEditingPass} handleChange={handleChange}
                showPw={showPw} togglePw={() => setShowPw(!showPw)}
                rightIcon={
                  draftData.confirmPassword.length > 0 && isEditingPass ? (
                    <Ionicons
                      name={passwordsMatch ? "checkmark-circle" : "close-circle"}
                      size={16}
                      color={passwordsMatch ? T.green800 : T.red}
                    />
                  ) : null
                }
              />
            </Animated.View>

            {error ? <ErrorBanner text={error} /> : null}

            <AnimatedPressable style={s.saveBtn} onPress={handleInitialSave} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={T.white} />
              ) : (
                <>
                  <Ionicons name="save-outline" size={17} color={T.white} style={{ marginRight: 8 }} />
                  <Text style={s.saveBtnText}>Save All Changes</Text>
                </>
              )}
            </AnimatedPressable>

            <AnimatedPressable style={s.logoutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={17} color={T.red} style={{ marginRight: 8 }} />
              <Text style={s.logoutBtnText}>Logout Account</Text>
            </AnimatedPressable>

          </ScrollView>
        </KeyboardAvoidingView>

        {/* ── Confirm Password Modal ── */}
        <Modal visible={showPwConfirmModal} transparent animationType="fade">
          <View style={s.modalOverlay}>
            <View style={s.modalCard}>
              <IconChip name="shield-checkmark" size={52} color={T.action} bg={T.green50} />
              <Text style={s.modalTitle}>Confirm password</Text>
              <Text style={s.modalSub}>Enter your password to save changes.</Text>
              <View style={[s.inputWrapper, { width: "100%", marginTop: 8 }]}>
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
                <TouchableOpacity onPress={() => setConfirmPwVisible(v => !v)} style={s.eyeIcon}>
                  <Ionicons name={confirmPwVisible ? "eye-off" : "eye"} size={18} color={T.action} />
                </TouchableOpacity>
              </View>
              {error ? (
                <View style={[s.errorBox, { width: "100%", marginTop: 10, marginBottom: 0 }]}>
                  <Text style={s.errorText}>{error}</Text>
                </View>
              ) : null}
              <AnimatedPressable
                style={[s.saveBtn, { marginTop: 16, width: "100%", opacity: loading ? 0.7 : 1 }]}
                onPress={confirmPasswordAndSave} disabled={loading}
              >
                {loading ? <ActivityIndicator color={T.white} /> : <Text style={s.saveBtnText}>Save Changes</Text>}
              </AnimatedPressable>
              <TouchableOpacity onPress={() => { setShowPwConfirmModal(false); setConfirmPw(""); }} style={{ marginTop: 14 }}>
                <Text style={s.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ── Logout Modal ── */}
        <Modal visible={showLogoutCard} transparent animationType="fade">
          <View style={s.modalOverlay}>
            <View style={s.modalCard}>
              <IconChip name="log-out-outline" size={52} color={T.red} bg={T.redBg} />
              <Text style={[s.modalTitle, { color: T.red }]}>Log out?</Text>
              <Text style={s.modalSub}>You will be signed out of your account.</Text>
              <AnimatedPressable
                style={[s.saveBtn, { marginTop: 12, width: "100%", backgroundColor: T.red }]}
                onPress={() => { setShowLogoutCard(false); forceLogout(); }}
              >
                <Text style={s.saveBtnText}>Logout</Text>
              </AnimatedPressable>
              <TouchableOpacity onPress={() => setShowLogoutCard(false)} style={{ marginTop: 14 }}>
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
  root: { flex: 1, backgroundColor: T.page },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 18, paddingBottom: 12,
    backgroundColor: T.white, borderBottomWidth: 1, borderBottomColor: T.border,
  },
  sqBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.white,
    borderWidth: 1, borderColor: T.border2, alignItems: 'center', justifyContent: 'center',
  },
  bellWrap: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: T.green800,
    alignItems: 'center', justifyContent: 'center',
  },
  pageTitle: { fontSize: 20, color: T.ink, letterSpacing: -.5, fontFamily: BOLD },
  pageSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Headings
  headBar: { width: 5, height: 22, borderRadius: 3, backgroundColor: T.action, marginRight: 10 },
  headTitle: { fontSize: 15, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  headSub: { fontSize: 10.5, color: T.muted, marginTop: 1, fontFamily: MONO },

  // Success banner
  successCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#ECFDF5',
    borderColor: '#BBF7D0', borderWidth: 1, borderLeftWidth: 4, borderLeftColor: T.action,
    marginHorizontal: 18, marginTop: 12, padding: 12, borderRadius: 14,
  },
  successTitle: { fontSize: 13, color: '#065F46', fontFamily: BOLD },
  successSub: { fontSize: 11, color: '#065F46', marginTop: 2, fontFamily: MONO },

  scroll: { padding: 18, paddingBottom: 60 },

  // Cards
  card: {
    backgroundColor: T.white, borderRadius: 14, padding: 16, marginBottom: 14,
    borderWidth: 1, borderColor: T.border,
  },

  // Profile summary
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 60, height: 60, borderRadius: 18, backgroundColor: '#12200c', alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 22, color: '#d7f08a', fontFamily: BOLD },
  profileName: { fontSize: 17, color: T.ink, letterSpacing: -.3, fontFamily: BOLD },
  profileRole: { fontSize: 11.5, color: T.muted, fontFamily: MONO, marginTop: 2 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: T.green50,
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: T.green100,
  },
  pillTxt: { fontSize: 10.5, color: T.green800, fontFamily: BOLD },

  // Orders
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllTxt: { fontSize: 11.5, color: T.action, fontFamily: BOLD },
  orderSteps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  orderStep: { flex: 1, alignItems: 'center', gap: 6 },
  orderIconWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  orderIconBg: {
    width: 44, height: 44, borderRadius: 13, backgroundColor: T.green50,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: T.green100,
  },
  orderBadge: {
    position: 'absolute', top: -5, right: -5, backgroundColor: T.red, borderRadius: 8, minWidth: 16, height: 16,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: T.white,
  },
  orderBadgeText: { color: T.white, fontSize: 9.5, fontFamily: BOLD },
  orderStepLabel: { fontSize: 11, color: T.muted, textAlign: 'center', fontFamily: MONO },
  orderStepCount: { fontSize: 15, color: T.ink, fontFamily: BOLD },
  orderDivider: { width: 1, height: 44, backgroundColor: T.green100, marginHorizontal: 4 },

  // Buttons in card headers
  editBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: T.action, backgroundColor: T.white, minWidth: 56, alignItems: 'center' },
  editBtnActive: { backgroundColor: T.action, borderColor: T.action },
  editBtnText: { color: T.action, fontSize: 11, fontFamily: BOLD },

  // Inputs
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 10, color: T.muted, marginBottom: 5, letterSpacing: .7, fontFamily: BOLD, textTransform: 'uppercase' },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.white, borderWidth: 1, borderColor: T.border2, borderRadius: 12, paddingHorizontal: 12 },
  inputWrapperFocused: { borderColor: T.action, backgroundColor: T.white },
  inputField: { flex: 1, paddingVertical: 11, fontSize: 13.5, color: T.ink, fontFamily: MONO },
  disabledInput: { backgroundColor: T.chip, borderColor: T.border },
  eyeIcon: { padding: 5 },

  meterContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  meterBg: { flex: 1, height: 4, backgroundColor: T.green100, borderRadius: 2, marginRight: 8 },
  meterFill: { height: '100%', borderRadius: 2 },
  strengthText: { fontSize: 10.5, width: 46, color: T.muted, fontFamily: BOLD },

  pwHintError: { fontSize: 10.5, color: T.red, marginTop: -6, marginBottom: 10, fontFamily: BOLD },
  pwHintOk: { fontSize: 10.5, color: T.green800, marginTop: -6, marginBottom: 10, fontFamily: BOLD },

  errorBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.redBg, padding: 10, borderRadius: 12, borderLeftWidth: 3, borderLeftColor: T.red, marginBottom: 14 },
  errorText: { color: T.red, fontSize: 12, flex: 1, fontFamily: BOLD },

  // Save / logout
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: T.action, borderRadius: 14, paddingVertical: 15, marginTop: 4 },
  saveBtnText: { color: T.white, fontSize: 14, fontFamily: BOLD },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 14, marginTop: 12, borderWidth: 1, borderColor: T.redBorder, backgroundColor: T.white, marginBottom: 12 },
  logoutBtnText: { color: T.red, fontSize: 13.5, fontFamily: BOLD },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,30,10,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalCard: { width: width * 0.88, backgroundColor: T.white, borderRadius: 20, padding: 22, alignItems: 'center', overflow: 'hidden' },
  modalTitle: { fontSize: 17, color: T.ink, letterSpacing: -.3, marginTop: 14, fontFamily: BOLD },
  modalSub: { fontSize: 12, color: T.muted, textAlign: 'center', marginVertical: 8, lineHeight: 18, fontFamily: MONO },
  cancelTxt: { color: T.muted, fontSize: 12.5, fontFamily: BOLD },

  // Map picker (Address field)
  miniMapCard: { height: 155, borderRadius: 14, borderWidth: 1, borderColor: T.border, overflow: 'hidden', position: 'relative' },
  mapExpandOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  mapExpandHint: {
    position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: T.white, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: T.border2,
  },
  mapExpandTxt: { color: T.ink, fontSize: 11, fontFamily: BOLD },
  locBtn: {
    position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: T.action, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  locBtnTxt: { color: T.white, fontSize: 11, fontFamily: BOLD },

  // Full map
  fullMapOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999, flex: 1, backgroundColor: T.white },
  fullMapHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: T.white,
    paddingTop: Platform.OS === 'ios' ? 54 : 32, paddingBottom: 12, paddingHorizontal: 18,
    borderBottomWidth: 1, borderBottomColor: T.border,
  },
  fullMapTitle: { fontSize: 16, color: T.ink, letterSpacing: -.2, fontFamily: BOLD },
  fullMapDone: { backgroundColor: T.action, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12 },
  fullMapDoneTxt: { fontSize: 13, color: T.white, fontFamily: BOLD },
  fullMapBottom: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: T.white,
    paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: T.border,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16,
  },
  fullMapAddress: { flex: 1, fontSize: 13, color: T.ink, fontFamily: MONO },
  fullMapLocBtn: {
    position: 'absolute', bottom: Platform.OS === 'ios' ? 116 : 96, right: 16, width: 44, height: 44,
    borderRadius: 14, backgroundColor: T.action, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 5,
  },
});