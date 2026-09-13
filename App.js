import "react-native-gesture-handler";
import React, { useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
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

import GlobalNotificationPopup from "./components/GlobalNotificationPopup";

import { Ionicons } from "@expo/vector-icons";
import MaskedView from "@react-native-masked-view/masked-view";

import { GestureHandlerRootView } from "react-native-gesture-handler";

// ── Global JS error handler (catches async/non-render errors) ──
if (!__DEV__) {
  const defaultHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    Alert.alert(
      isFatal ? "Fatal Error" : "Error",
      `${error?.name ?? ""}: ${error?.message ?? String(error)}\n\n${error?.stack ?? ""}`,
      [{ text: "OK" }]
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
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: "#fff" }}>
          <Text style={{ color: "red", fontWeight: "bold", marginBottom: 10, textAlign: "center" }}>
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
    <MaskedView
      maskElement={<Ionicons name={name} size={size} color="#000" />}
    >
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

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#2d6a4f",
        tabBarInactiveTintColor: "#95a5a6",
        tabBarStyle: {
          height: 65,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === "Home") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "Shop") {
            iconName = focused ? "heart" : "heart-outline";
          } else if (route.name === "Announcement") {
            iconName = focused ? "chatbubbles" : "chatbubbles-outline";
          } else if (route.name === "Profile") {
            iconName = focused ? "person" : "person-outline";
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Shop" component={Shop} />
      <Tab.Screen name="Announcement" component={AnnouncementScreen} />
      <Tab.Screen name="Profile" component={Profile} />
    </Tab.Navigator>
  );
}

export default function App() {
  const blurTargetRef = useRef(null);

  return (
   <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <View style={styles.appContainer}>
          <StatusBar style="light" />
          <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
            <NavigationContainer ref={navigationRef}>
              <Stack.Navigator
                initialRouteName="Splash"
                screenOptions={{ headerShown: false }}
              >
                <Stack.Screen name="Splash" component={SplashScreen} />
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Otp" component={OtpScreen} />
                <Stack.Screen name="ApplicationSent" component={ApplicationSent} />
                <Stack.Screen name="Main" component={MainTabs} />
                <Stack.Screen name="Profile" component={Profile} />
                <Stack.Screen name="Cart" component={CartScreen} />
                <Stack.Screen name="Checkout" component={CheckoutScreen} />
                <Stack.Screen name="OrderSuccess" component={OrderSuccessScreen} />
                <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
                <Stack.Screen name="Notifications" component={NotificationScreen} />
                <Stack.Screen name="Shop" component={Shop} />
                <Stack.Screen name="FranchiseForm" component={FranchiseForm} />
                <Stack.Screen name="IPharmaForm" component={IPharmaForm} />
              </Stack.Navigator>  
            </NavigationContainer>
          </BlurTargetView>
          <GlobalNotificationPopup
            navigationRef={navigationRef}
            blurTargetRef={blurTargetRef}
          />
        </View>
      </ErrorBoundary>
   </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  blurTarget: {
    flex: 1,
  },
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
});