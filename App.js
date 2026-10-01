import "react-native-gesture-handler";
import React, { useRef, useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  Animated,
  Easing,
  Dimensions,
  Pressable as RNPressable,
} from "react-native";

import {
  NavigationContainer,
  createNavigationContainerRef,
} from "@react-navigation/native";

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import * as ExpoBlur from "expo-blur";
import { DrawerContext } from "./components/DrawerContext";
import OtpScreen from "./screens/OtpScreen";
import SplashScreen from "./screens/SplashScreen";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import Profile from "./screens/Profile";
import CartScreen from "./screens/CartScreen";
import CheckoutScreen from "./screens/CheckoutScreen";
import OrderDetailsScreen from "./screens/OrderDetailsScreen";
import FranchiseForm from "./screens/franchiseform";
import ApplicationSent from "./screens/ApplicationSent";
import OCR from "./screens/OCR";
import AnnouncementScreen from "./screens/AnnouncementScreen";
import IPharmaForm from "./screens/pharmaform";
import Shop from "./screens/Shop";
import OrderSuccessScreen from "./screens/OrderSuccessScreen";
import NotificationScreen from "./screens/NotificationScreen";
import AsyncStorage from "@react-native-async-storage/async-storage";
import GlobalNotificationPopup from "./components/GlobalNotificationPopup";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { apiFetch } from "./api/api";
import {
  setSessionExpiredHandler,
  clearSessionExpiredHandler,
} from "./utils/sessionEvents";
import { Ionicons } from "@expo/vector-icons";
import MaskedView from "@react-native-masked-view/masked-view";
import { Platform, Pressable } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// ── Global JS error handler (catches async/non-render errors) ──
if (!__DEV__) {
  const defaultHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    Alert.alert(
      isFatal ? "Fatal Error" : "Error",
      `${error?.name ?? ""}: ${error?.message ?? String(error)}\n\n${error?.stack ?? ""}`,
      [{ text: "OK" }],
    );
    defaultHandler(error, isFatal);
  });
}

// ── Error boundary (catches render-time errors) ──
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.log("Caught render error:", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
            backgroundColor: "#fff",
          }}
        >
          <Text
            style={{
              color: "red",
              fontWeight: "bold",
              marginBottom: 10,
              textAlign: "center",
            }}
          >
            {this.state.error.name}: {this.state.error.message}
          </Text>
          <Text style={{ fontSize: 11 }}>{this.state.error.stack}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const BlurTargetView = ExpoBlur.BlurTargetView || View;

export const navigationRef = createNavigationContainerRef();

function GradientIcon({ name, size }) {
  return (
    <MaskedView maskElement={<Ionicons name={name} size={size} color="#000" />}>
      <LinearGradient
        colors={["#2d6a4f", "#52b788", "#95d5b2"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Ionicons name={name} size={size} color="transparent" />
      </LinearGradient>
    </MaskedView>
  );
}

function ScannerButton({ onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.scannerWrapper}>
      <LinearGradient
        colors={["#2d6a4f", "#52b788", "#95d5b2"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientRing}
      >
        <View style={styles.scannerCircle}>
          <GradientIcon name="scan" size={30} />
        </View>
      </LinearGradient>

      <LinearGradient
        colors={["#ffffff", "#fcfffe"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.labelGradient}
      >
        <Text style={styles.scannerLabel}>Scanner</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const TAB_ICONS = {
  Home: ["home", "home-outline"],
  Shop: ["storefront", "storefront-outline"],
  Announcement: ["megaphone", "megaphone-outline"],
  Profile: ["person", "person-outline"],
};

function safeIcon(name, fallback) {
  return Ionicons.glyphMap[name] ? name : fallback;
}

function FloatingTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const useBlur = Platform.OS === "ios" && !!ExpoBlur.BlurView;
  const Bar = useBlur ? ExpoBlur.BlurView : View;
  const barProps = useBlur ? { intensity: 40, tint: "systemThinMaterial" } : {};

  return (
    <View
      pointerEvents="box-none"
      style={[styles.floatingWrap, { bottom: Math.max(insets.bottom, 12) }]}
    >
      <View style={styles.floatingShadow}>
        <View style={styles.floatingClip}>
          <Bar {...barProps} style={styles.floatingBar}>
            {state.routes.map((route, index) => {
              const focused = state.index === index;
              const [on, off] = TAB_ICONS[route.name] || [
                "ellipse",
                "ellipse-outline",
              ];

              const onPress = () => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  onLongPress={() =>
                    navigation.emit({ type: "tabLongPress", target: route.key })
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={
                    descriptors[route.key].options.tabBarAccessibilityLabel ??
                    route.name
                  }
                  style={[styles.tabItem, focused && styles.tabItemActive]}
                >
                  <Ionicons
                    name={
                      focused
                        ? safeIcon(on, "cube")
                        : safeIcon(off, "cube-outline")
                    }
                    size={26}
                    color={focused ? "#5a8836" : "#6f7d63"}
                  />
                </Pressable>
              );
            })}
          </Bar>
        </View>
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { position: "absolute" },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Shop" component={Shop} />
      <Tab.Screen name="Announcement" component={AnnouncementScreen} />
      <Tab.Screen name="Profile" component={Profile} />
    </Tab.Navigator>
  );
}

// ─── Side drawer ──────────────────────────────────────────────────────────────
const DRAWER_WIDTH = Math.min(Dimensions.get("window").width * 0.78, 320);

const MENU_ITEMS = [
  { label: "Dashboard", icon: "home-outline", tab: "Home" },
  { label: "Shop", icon: "storefront-outline", tab: "Shop" },
  { label: "Announcements", icon: "megaphone-outline", tab: "Announcement" },
  { label: "Profile", icon: "person-outline", tab: "Profile" },
];

function DrawerPanel({ open, onNavigate, onLogout }) {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const userId = await AsyncStorage.getItem("userId");
        if (!userId) return;
        const cachedStr = await AsyncStorage.getItem("@user");
        const cached = cachedStr ? JSON.parse(cachedStr) : null;
        if (!cancelled && cached) setUser(cached);

        const fresh = await apiFetch(`/api/users/${userId}`, { method: "GET" });
        if (!cancelled && fresh && !fresh.error)
          setUser({ ...cached, ...fresh });
      } catch (e) {
        console.log("drawer user error:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const name = user
    ? user.firstName
      ? `${user.firstName} ${user.lastName || ""}`.trim()
      : user.name || "Welcome"
    : "Welcome";
  const role = (user?.role || "").trim();
  const brand = (user?.brand || "").trim();
  const branch = (user?.branch || "").trim();

  return (
    <View style={[styles.drawer, { paddingTop: insets.top + 24 }]}>
      <Image
        source={require("./assets/franchisync.png")}
        style={styles.logoImg}
        resizeMode="contain"
      />

      <View style={styles.drawerHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTxt}>{(name[0] || "F").toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.drawerName} numberOfLines={1}>
            {name}
          </Text>
          {!!role && (
            <View style={styles.rolePill}>
              <Text style={styles.rolePillTxt} numberOfLines={1}>
                {role}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Ionicons name="storefront-outline" size={18} color="#387018" />
          <Text style={styles.infoTxt} numberOfLines={1}>
            {brand || "—"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={18} color="#387018" />
          <Text style={styles.infoTxt} numberOfLines={1}>
            {branch || "—"}
          </Text>
        </View>
      </View>

      <View style={{ flex: 1, marginTop: 20 }}>
        {MENU_ITEMS.map((item) => (
          <React.Fragment key={item.label}>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.drawerItem}
              onPress={() => onNavigate(item)}
            >
              <Ionicons name={item.icon} size={24} color="#387018" />
              <Text style={styles.drawerLabel}>{item.label}</Text>
            </TouchableOpacity>
          </React.Fragment>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.drawerItem, { marginBottom: insets.bottom + 16 }]}
        onPress={onLogout}
      >
        <Ionicons name="log-out-outline" size={24} color="#387018" />
        <Text style={styles.drawerLabel}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const blurTargetRef = useRef(null);
  const progress = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);
  const [routeName, setRouteName] = useState(null);

  useEffect(() => {
    setSessionExpiredHandler(async () => {
      try {
        // Clear locally stored authenticated-user information.
        await AsyncStorage.multiRemove([
          "userId",
          "userEmail",
          "@user",
          "otpEmail",
        ]);
      } catch (error) {
        console.log("Failed to clear expired session data:", error);
      }

      // Close drawer if currently open.
      animateTo(0);

      // Completely remove authenticated screens from navigation history.
      if (navigationRef.isReady()) {
        navigationRef.reset({
          index: 0,
          routes: [{ name: "Login" }],
        });
      }
    });

    return () => {
      clearSessionExpiredHandler();
    };
  }, []);

  const animateTo = (to) => {
    setOpen(to === 1);
    Animated.timing(progress, {
      toValue: to,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const ctx = useMemo(
    () => ({
      openDrawer: () => animateTo(1),
      closeDrawer: () => animateTo(0),
    }),
    [],
  );

  const handleNavigate = (item) => {
    animateTo(0);
    if (item.tab) {
      navigationRef.navigate("Main", { screen: item.tab });
    } else {
      navigationRef.navigate(item.stack);
    }
  };

  const handleLogout = () => {
    animateTo(0);
    // TODO: clear your stored token/session here (AsyncStorage / SecureStore)
    navigationRef.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  // Drawer slides in from the left; the extra 30 hides its shadow when closed
  const drawerX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-DRAWER_WIDTH - 30, 0],
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <DrawerContext.Provider value={ctx}>
            <View style={styles.appContainer}>
              <StatusBar style={open ? "light" : "light"} />

              {/* The app stays still */}
              <View style={styles.appContent}>
                <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
                  <NavigationContainer
                    ref={navigationRef}
                    onStateChange={() =>
                      setRouteName(
                        navigationRef.getCurrentRoute()?.name ?? null,
                      )
                    }
                  >
                    <Stack.Navigator
                      initialRouteName="Splash"
                      screenOptions={{ headerShown: false }}
                    >
                      <Stack.Screen name="Splash" component={SplashScreen} />
                      <Stack.Screen name="Login" component={LoginScreen} />
                      <Stack.Screen name="Otp" component={OtpScreen} />
                      <Stack.Screen
                        name="ApplicationSent"
                        component={ApplicationSent}
                      />
                      <Stack.Screen name="Main" component={MainTabs} />
                      <Stack.Screen name="Profile" component={Profile} />
                      <Stack.Screen name="Cart" component={CartScreen} />
                      <Stack.Screen
                        name="Checkout"
                        component={CheckoutScreen}
                      />
                      <Stack.Screen
                        name="OrderSuccess"
                        component={OrderSuccessScreen}
                      />
                      <Stack.Screen
                        name="OrderDetails"
                        component={OrderDetailsScreen}
                      />
                      <Stack.Screen
                        name="Notifications"
                        component={NotificationScreen}
                      />
                      <Stack.Screen name="Shop" component={Shop} />
                      <Stack.Screen
                        name="FranchiseForm"
                        component={FranchiseForm}
                      />
                      <Stack.Screen
                        name="IPharmaForm"
                        component={IPharmaForm}
                      />
                    </Stack.Navigator>
                  </NavigationContainer>
                </BlurTargetView>
              </View>

              {/* Dark layer over the app, tap to close */}
              <Animated.View
                pointerEvents={open ? "auto" : "none"}
                style={[
                  StyleSheet.absoluteFill,
                  styles.backdrop,
                  { opacity: progress },
                ]}
              >
                <RNPressable
                  style={StyleSheet.absoluteFill}
                  onPress={() => animateTo(0)}
                />
              </Animated.View>

              {/* Drawer slides in on top */}
              <Animated.View
                pointerEvents={open ? "auto" : "none"}
                style={[
                  styles.drawerWrap,
                  { width: DRAWER_WIDTH, transform: [{ translateX: drawerX }] },
                ]}
              >
                <DrawerPanel
                  open={open}
                  onNavigate={handleNavigate}
                  onLogout={handleLogout}
                />
              </Animated.View>

              <GlobalNotificationPopup
                navigationRef={navigationRef}
                blurTargetRef={blurTargetRef}
              />
            </View>
          </DrawerContext.Provider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  appContent: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  blurTarget: {
    flex: 1,
  },

  // Scanner button
  scannerWrapper: {
    top: -22,
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  gradientRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    padding: 3,
    shadowColor: "#52b788",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  scannerCircle: {
    flex: 1,
    borderRadius: 35,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  labelGradient: {
    borderRadius: 4,
    paddingHorizontal: 2,
  },
  scannerLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#888a89",
    letterSpacing: 0.5,
  },

  // Floating tab bar
  floatingWrap: {
    position: "absolute",
    left: 20,
    right: 20,
  },
  floatingShadow: {
    borderRadius: 36,
    backgroundColor: "#eef3e4",
    shadowColor: "#3d5c22",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 10,
  },
  floatingClip: {
    borderRadius: 36,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(90,136,54,0.30)",
  },
  floatingBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    height: 68,
    paddingHorizontal: 8,
    backgroundColor: "rgba(232,241,218,0.82)",
  },
  tabItem: {
    flex: 1,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
  },
  tabItemActive: {
    backgroundColor: "rgba(90,136,54,0.15)",
  },

  // Drawer overlay
  backdrop: {
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  drawerWrap: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#ffffff",
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  drawer: {
    flex: 1,
    paddingHorizontal: 20,
  },

  // Drawer content
  logoImg: {
    width: DRAWER_WIDTH - 150,
    height: (DRAWER_WIDTH - 150) * 0.4,
    marginLeft: 3,
    marginBottom: 40,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(56,112,24,0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarTxt: { fontSize: 22, color: "#387018", fontWeight: "700" },
  drawerName: { color: "#387018", fontSize: 18, fontWeight: "700" },
  rolePill: {
    alignSelf: "flex-start",
    marginTop: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: "rgba(56,112,24,0.10)",
    borderWidth: 1,
    borderColor: "rgba(56,112,24,0.18)",
  },
  rolePillTxt: { color: "#387018", fontSize: 11, fontWeight: "600" },
  infoCard: {
    marginTop: 18,
    padding: 14,
    borderRadius: 14,
    gap: 12,
    backgroundColor: "rgba(56,112,24,0.07)",
    borderWidth: 1,
    borderColor: "rgba(56,112,24,0.15)",
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  infoTxt: { flex: 1, color: "#387018", fontSize: 14 },
  drawerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 18,
  },
  drawerLabel: { color: "#387018", fontSize: 17, fontWeight: "500" },
  divider: {
    height: 1,
    backgroundColor: "#C7E3AE",
  },
});
