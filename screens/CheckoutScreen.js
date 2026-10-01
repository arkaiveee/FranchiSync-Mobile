import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Animated,
  Easing,
  Keyboard,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Path } from "react-native-svg";

import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import * as MediaLibrary from "expo-media-library";
import * as FileSystem from "expo-file-system/legacy";
import { Linking } from "react-native";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import NotificationBell from "./NotificationBell";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const { width } = require("react-native").Dimensions.get("window");

// ─── Fonts (aligned with Shop / Cart / Login / Splash) ────────────────────────
const MONO = "PlusJakartaSans_400Regular";
const BOLD = "PlusJakartaSans_700Bold";

// ─── Brand palette (aligned with Shop / Cart — cream + green + gold) ─────────
// blue/red are kept separate — they're semantic (GCash brand blue, error red),
// not part of the iFranchise brand palette, so they stay fixed.
const T = {
  green900: "#2c5c16",
  green800: "#2c5c16",
  green700: "#2c5c16",
  green600: "#5aa628",
  green500: "#66b833",
  green400: "#7fc94f",
  green200: "#bfe3a0",
  green100: "#dcefc9",
  green50: "#f1f8e8",
  teal800: "#a9822c",
  teal700: "#c0983a",
  teal600: "#d4a63c",
  teal200: "#eedaab",
  teal100: "#f6ecd2",
  teal50: "#fbf3df",
  yellow: "#d4a63c",
  yellowBg: "#fbf3df",
  gold: "#d4a63c",
  goldBg: "#fbf3df",
  blue: "#1565C0",
  blueBg: "#E3F2FD",
  blueMid: "#1976D2",
  red: "#C62828",
  redBg: "#FFEBEE",
  white: "#FFFFFF",
  bg: "#FFFFFF",
  border: "rgba(44,92,22,0.14)",
  ink: "#2c5c16",
  textDark: "#2c5c16",
  muted: "rgba(44,92,22,0.62)",
  mutedLt: "rgba(44,92,22,0.38)",
};

const fmtPeso = (n) =>
  "₱ " +
  Number(n || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// ─── Wave layer ───────────────────────────────────────────────────────────────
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
          <Path d={mkW(24, 10)} fill="rgba(255,255,255,0.20)" />
        </Svg>
      </Animated.View>
      <Animated.View
        style={{ position: "absolute", transform: [{ translateX: tx2 }] }}
      >
        <Svg width={W} height={H}>
          <Path d={mkW(32, 7)} fill="rgba(255,255,255,0.12)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ─── Pollen dots ──────────────────────────────────────────────────────────────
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
    outputRange: [0, 0.5, 0.2, 0],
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
        backgroundColor: "rgba(255,255,255,0.6)",
        transform: [{ translateY: ty }, { scale: sc }],
        opacity: op,
      }}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GCASH PAYMENT MODAL  (mirrors web GCashQRModal exactly)
// ─────────────────────────────────────────────────────────────────────────────
function GCashPaymentModal({ visible, totalAmt, onConfirm, onCancel }) {
  const [step, setStep] = useState("loading"); // loading | ready | paid | error
  const [qrUrl, setQrUrl] = useState("");
  const [linkId, setLinkId] = useState("");
  const [refNo, setRefNo] = useState("");
  const [gcashRef, setGcashRef] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [countdown, setCountdown] = useState(180);
  const pollRef = useRef(null);
  const timerRef = useRef(null);
  const spinAnim = useRef(new Animated.Value(0)).current;

  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [qrSaved, setQrSaved] = useState(false);

  const handleSaveQR = async () => {
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Needed",
          "Allow photo access to save the QR code.",
        );
        return;
      }
      const fileUri = FileSystem.cacheDirectory + "gcash-qr.png";
      await FileSystem.downloadAsync(qrUrl, fileUri);
      await MediaLibrary.saveToLibraryAsync(fileUri);
      setQrSaved(true);
      Alert.alert("Saved!", "QR code saved to your Photos.");
    } catch {
      Alert.alert("Error", "Could not save QR code.");
    }
  };

  const handleOpenGCash = () => {
    if (checkoutUrl) Linking.openURL(checkoutUrl);
  };

  // Spinner loop
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Create link when modal opens
  useEffect(() => {
    if (!visible) return;
    setStep("loading");
    setCountdown(180);
    setErrorMsg("");
    setQrUrl("");
    createLink();
    return () => {
      clearInterval(pollRef.current);
      clearInterval(timerRef.current);
    };
  }, [visible]);

  const createLink = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/paymongo/create-gcash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: totalAmt,
          description: "iFranchise Supply Order",
          orderId: Date.now(),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMsg(data.error || "Failed to create payment link.");
        setStep("error");
        return;
      }
      setCheckoutUrl(data.checkoutUrl);
      const qr = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(data.checkoutUrl)}`;
      setQrUrl(qr);
      setLinkId(data.linkId);
      setRefNo(data.referenceNo);
      setStep("ready");
      startPolling(data.linkId);
      startCountdown();
    } catch {
      setErrorMsg("Could not reach payment server. Check your connection.");
      setStep("error");
    }
  };

  const startPolling = (id) => {
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/paymongo/link-status/${id}`);
        const data = await res.json();
        if (data.status === "paid") {
          clearInterval(pollRef.current);
          clearInterval(timerRef.current);
          setGcashRef(data.gcashRef || refNo);
          setStep("paid");
          setTimeout(() => onConfirm(data.gcashRef || refNo), 1500);
        }
      } catch {}
    }, 3000);
  };

  const startCountdown = () => {
    timerRef.current = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(timerRef.current);
          clearInterval(pollRef.current);
          setStep("error");
          setErrorMsg("Payment window expired. Please try again.");
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const fmtCountdown = (s) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const handleRetry = () => {
    clearInterval(pollRef.current);
    clearInterval(timerRef.current);
    setStep("loading");
    setCountdown(180);
    setErrorMsg("");
    createLink();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={gS.overlay}>
        <View style={gS.sheet}>
          {/* Header — GCash brand blue stays fixed regardless of app theme */}
          <LinearGradient
            colors={["#1565C0", "#0D47A1"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={gS.header}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View style={gS.gLogo}>
                <Text
                  style={{ fontFamily: BOLD, fontSize: 16, color: "#1565C0" }}
                >
                  G
                </Text>
              </View>
              <View>
                <Text
                  style={{ fontFamily: BOLD, fontSize: 15, color: T.white }}
                >
                  GCash via PayMongo
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: "rgba(255,255,255,0.7)",
                    marginTop: 1,
                    fontFamily: MONO,
                  }}
                >
                  {step === "loading" && "Creating payment link…"}
                  {step === "ready" &&
                    `Waiting for payment · ${fmtCountdown(countdown)}`}
                  {step === "paid" && "Payment confirmed ✓"}
                  {step === "error" && "Payment failed"}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onCancel} style={gS.closeBtn}>
              <Ionicons name="close" size={16} color={T.white} />
            </TouchableOpacity>
          </LinearGradient>

          {/* Amount bar */}
          <View style={gS.amtBar}>
            <Text style={gS.amtLabel}>Amount to Pay</Text>
            <Text style={gS.amtValue}>{fmtPeso(totalAmt)}</Text>
          </View>

          {/* Body */}
          <View style={gS.body}>
            {/* LOADING */}
            {step === "loading" && (
              <View style={gS.centerBox}>
                <Animated.View
                  style={{
                    transform: [{ rotate: spinRotate }],
                    marginBottom: 14,
                  }}
                >
                  <Ionicons
                    name="reload-circle-outline"
                    size={40}
                    color={T.blue}
                  />
                </Animated.View>
                <Text style={gS.statusTxt}>Creating payment link…</Text>
              </View>
            )}

            {/* READY — QR */}
            {step === "ready" && !!qrUrl && (
              <>
                <Text style={gS.instructTxt}>
                  Scan QR below, save it, or tap "Open in GCash"
                </Text>

                {/* QR Image */}
                <View style={gS.qrWrapper}>
                  <Image
                    source={{ uri: qrUrl }}
                    style={gS.qrImg}
                    resizeMode="contain"
                  />
                </View>

                {refNo ? (
                  <Text style={gS.refTxt}>
                    Ref #{" "}
                    <Text style={{ color: T.ink, fontFamily: MONO }}>
                      {refNo}
                    </Text>
                  </Text>
                ) : null}

                {/* Countdown */}
                <View
                  style={[
                    gS.countdownChip,
                    countdown < 30 && {
                      backgroundColor: T.redBg,
                      borderColor: "#FFCDD2",
                    },
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={13}
                    color={countdown < 30 ? T.red : T.blue}
                  />
                  <Text
                    style={[
                      gS.countdownTxt,
                      countdown < 30 && { color: T.red },
                    ]}
                  >
                    Expires in {fmtCountdown(countdown)}
                  </Text>
                </View>

                {/* Action buttons row */}
                <View style={gS.actionRow}>
                  {/* Open in GCash */}
                  <TouchableOpacity
                    onPress={handleOpenGCash}
                    style={gS.gcashBtn}
                    activeOpacity={0.85}
                  >
                    <View style={gS.gLogoBig}>
                      <Text
                        style={{
                          fontFamily: BOLD,
                          fontSize: 15,
                          color: "#1565C0",
                        }}
                      >
                        G
                      </Text>
                    </View>
                    <Text style={gS.gcashBtnTxt}>Open in GCash</Text>
                  </TouchableOpacity>

                  {/* Save QR */}
                  <TouchableOpacity
                    onPress={handleSaveQR}
                    style={gS.saveBtn}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={qrSaved ? "checkmark-circle" : "download-outline"}
                      size={16}
                      color={qrSaved ? T.green600 : T.muted}
                    />
                    <Text
                      style={[gS.saveBtnTxt, qrSaved && { color: T.green600 }]}
                    >
                      {qrSaved ? "QR Saved!" : "Save QR"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Polling indicator */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    justifyContent: "center",
                    marginTop: 10,
                  }}
                >
                  <Animated.View
                    style={{ transform: [{ rotate: spinRotate }] }}
                  >
                    <Ionicons
                      name="reload-circle-outline"
                      size={14}
                      color={T.blue}
                    />
                  </Animated.View>
                  <Text
                    style={{ fontSize: 12, color: T.muted, fontFamily: MONO }}
                  >
                    Waiting for payment confirmation…
                  </Text>
                </View>

                <TouchableOpacity onPress={onCancel} style={gS.cancelBtn}>
                  <Text style={gS.cancelBtnTxt}>Cancel payment</Text>
                </TouchableOpacity>
              </>
            )}

            {/* PAID */}
            {step === "paid" && (
              <View style={gS.centerBox}>
                <View style={gS.successCircle}>
                  <Ionicons name="checkmark" size={32} color={T.white} />
                </View>
                <Text style={gS.successTitle}>Payment Received!</Text>
                <Text style={gS.successAmt}>{fmtPeso(totalAmt)} via GCash</Text>
                {gcashRef ? (
                  <View style={gS.refChip}>
                    <Text style={gS.refChipTxt}>Ref: {gcashRef}</Text>
                  </View>
                ) : null}
                <Text
                  style={{
                    fontSize: 12,
                    color: T.muted,
                    marginTop: 10,
                    fontFamily: MONO,
                  }}
                >
                  Processing your order…
                </Text>
              </View>
            )}

            {/* ERROR */}
            {step === "error" && (
              <View style={gS.centerBox}>
                <View style={gS.errorCircle}>
                  <Ionicons name="close" size={26} color={T.red} />
                </View>
                <Text style={gS.errorTitle}>Payment Failed</Text>
                <Text style={gS.errorMsg}>{errorMsg}</Text>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
                  <TouchableOpacity onPress={onCancel} style={gS.cancelBtn2}>
                    <Text style={gS.cancelBtn2Txt}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleRetry} style={gS.retryBtn}>
                    <Text style={gS.retryBtnTxt}>Try Again</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const gS = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,54,34,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: T.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    paddingBottom: Platform.OS === "ios" ? 34 : 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
  },
  gLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: T.white,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  amtBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: T.blueBg,
    borderBottomWidth: 1,
    borderBottomColor: "#BFDBFE",
  },
  amtLabel: {
    fontSize: 11,
    color: T.blue,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    fontFamily: BOLD,
  },
  amtValue: { fontSize: 22, color: "#0D47A1", fontFamily: BOLD },
  body: { padding: 24, minHeight: 280, justifyContent: "center" },
  centerBox: { alignItems: "center" },
  statusTxt: { fontSize: 14, color: T.muted, marginTop: 8, fontFamily: BOLD },
  instructTxt: {
    fontSize: 13,
    color: T.muted,
    textAlign: "center",
    marginBottom: 16,
    fontFamily: MONO,
  },
  qrWrapper: {
    width: 220,
    height: 220,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: T.blue,
    overflow: "hidden",
    alignSelf: "center",
    marginBottom: 14,
  },
  qrImg: { width: "100%", height: "100%" },
  refTxt: {
    fontSize: 11,
    color: T.muted,
    textAlign: "center",
    marginBottom: 10,
    fontFamily: MONO,
  },
  countdownChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    backgroundColor: T.blueBg,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 4,
  },
  countdownTxt: { fontSize: 12, color: T.blue, fontFamily: BOLD },
  cancelBtn: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.green50,
    alignSelf: "stretch",
  },
  cancelBtnTxt: {
    fontSize: 13,
    color: T.muted,
    textAlign: "center",
    fontFamily: BOLD,
  },
  successCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: T.green600,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: T.green600,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  successTitle: {
    fontSize: 18,
    color: T.ink,
    marginBottom: 6,
    fontFamily: BOLD,
  },
  successAmt: {
    fontSize: 14,
    color: T.muted,
    marginBottom: 10,
    fontFamily: MONO,
  },
  refChip: {
    backgroundColor: T.green50,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: T.green100,
  },
  refChipTxt: { fontSize: 12, color: T.green800, fontFamily: BOLD },
  errorCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: T.redBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  errorTitle: { fontSize: 15, color: T.ink, marginBottom: 6, fontFamily: BOLD },
  errorMsg: {
    fontSize: 13,
    color: T.muted,
    textAlign: "center",
    lineHeight: 20,
    fontFamily: MONO,
  },
  cancelBtn2: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.green50,
  },
  cancelBtn2Txt: {
    fontSize: 13,
    color: T.muted,
    textAlign: "center",
    fontFamily: BOLD,
  },
  retryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: T.blue,
  },
  retryBtnTxt: {
    fontSize: 13,
    color: T.white,
    textAlign: "center",
    fontFamily: BOLD,
  },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 14, marginBottom: 4 },
  gcashBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#1565C0",
    paddingVertical: 13,
    borderRadius: 14,
  },
  gcashBtnTxt: { fontSize: 13, color: T.white, fontFamily: BOLD },
  gLogoBig: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: T.white,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: T.green50,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: T.border,
  },
  saveBtnTxt: { fontSize: 13, color: T.muted, fontFamily: BOLD },
});

// ─────────────────────────────────────────────────────────────────────────────
// E-RECEIPT MODAL
// ─────────────────────────────────────────────────────────────────────────────
function EReceiptModal({ visible, receipt, onClose, onGoToOrders }) {
  if (!receipt) return null;
  const isGCash = receipt.paymentMethod === "gcash";

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={rS.overlay}>
        <View style={rS.sheet}>
          {/* Accent bar */}
          <LinearGradient
            colors={[T.green800, T.teal600]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 4 }}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 24, paddingBottom: 8 }}
          >
            {/* Logo area */}
            <View style={rS.logoRow}>
              <View style={rS.logoCircle}>
                <Text style={rS.logoTxt}>iF</Text>
              </View>
              <View>
                <Text style={rS.brandName}>iFranchise</Text>
                <Text style={rS.brandSub}>Supply Store</Text>
              </View>
              <View style={rS.successBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={T.green600}
                />
                <Text style={rS.successBadgeTxt}>
                  Order successfully placed
                </Text>
              </View>
            </View>

            {/* Divider */}
            <View style={rS.dottedDiv} />

            {/* Order info */}
            <View style={rS.infoRow}>
              <Text style={rS.infoLabel}>Order ID</Text>
              <Text style={rS.infoVal}>#{receipt.orderId}</Text>
            </View>
            <View style={rS.infoRow}>
              <Text style={rS.infoLabel}>Date</Text>
              <Text style={rS.infoVal}>{receipt.date}</Text>
            </View>
            <View style={rS.infoRow}>
              <Text style={rS.infoLabel}>Customer</Text>
              <Text style={rS.infoVal}>{receipt.customerName}</Text>
            </View>
            <View style={rS.infoRow}>
              <Text style={rS.infoLabel}>Branch</Text>
              <Text style={rS.infoVal}>{receipt.branch}</Text>
            </View>
            <View style={rS.infoRow}>
              <Text style={rS.infoLabel}>Delivery to</Text>
              <Text
                style={[
                  rS.infoVal,
                  { flex: 1, textAlign: "right", marginLeft: 12 },
                ]}
                numberOfLines={2}
              >
                {receipt.address}
              </Text>
            </View>

            <View style={rS.dottedDiv} />

            {/* Items */}
            <Text style={rS.sectionHd}>Items Ordered</Text>
            {(receipt.items || []).map((item, i) => (
              <View key={i} style={rS.itemRow}>
                <Text style={rS.itemName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={rS.itemQty}>×{item.quantity}</Text>
                <Text style={rS.itemPrice}>
                  {fmtPeso(Number(item.price) * item.quantity)}
                </Text>
              </View>
            ))}

            <View style={rS.dottedDiv} />

            {/* Total */}
            <View style={[rS.infoRow, { marginTop: 4 }]}>
              <Text style={rS.totalLabel}>Total</Text>
              <Text style={rS.totalValue}>{fmtPeso(receipt.total)}</Text>
            </View>

            {/* Payment */}
            <View style={[rS.infoRow, { marginTop: 8 }]}>
              <Text style={rS.infoLabel}>Payment</Text>
              <View
                style={[
                  rS.payBadge,
                  isGCash ? rS.payBadgeGcash : rS.payBadgeCash,
                ]}
              >
                <Text
                  style={[
                    rS.payBadgeTxt,
                    isGCash ? { color: T.blue } : { color: T.green800 },
                  ]}
                >
                  {isGCash ? "GCash" : "Cash on Delivery"}
                </Text>
              </View>
            </View>

            {isGCash && receipt.gcashRef ? (
              <View style={rS.infoRow}>
                <Text style={rS.infoLabel}>GCash Ref #</Text>
                <Text style={[rS.infoVal, { fontFamily: MONO, color: T.blue }]}>
                  {receipt.gcashRef}
                </Text>
              </View>
            ) : null}

            <View style={rS.dottedDiv} />

            <Text style={rS.footer}>
              Thank you for your order! 🌿{"\n"}
              Your supplies are on their way.
            </Text>
          </ScrollView>

          {/* Action buttons */}
          <View
            style={{
              paddingHorizontal: 24,
              paddingBottom: Platform.OS === "ios" ? 34 : 20,
              paddingTop: 12,
              gap: 10,
            }}
          >
            <TouchableOpacity onPress={onGoToOrders} activeOpacity={0.85}>
              <LinearGradient
                colors={[T.green800, T.teal600]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={rS.primaryBtn}
              >
                <Ionicons
                  name="receipt-outline"
                  size={18}
                  color={T.white}
                  style={{ marginRight: 8 }}
                />
                <Text style={rS.primaryBtnTxt}>View My Orders</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={rS.secondaryBtn}
              activeOpacity={0.8}
            >
              <Text style={rS.secondaryBtnTxt}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const rS = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,54,34,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: T.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    maxHeight: "92%",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: T.green800,
    alignItems: "center",
    justifyContent: "center",
  },
  logoTxt: { fontSize: 16, color: T.white, fontFamily: BOLD },
  brandName: { fontSize: 16, color: T.ink, flex: 1, fontFamily: BOLD },
  brandSub: { fontSize: 11, color: T.muted, marginTop: 1, fontFamily: MONO },
  successBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: T.green50,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: T.green100,
  },
  successBadgeTxt: { fontSize: 11, color: T.green600, fontFamily: BOLD },
  dottedDiv: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: T.border,
    marginVertical: 16,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  infoLabel: { fontSize: 12, color: T.muted, fontFamily: MONO },
  infoVal: { fontSize: 12, color: T.ink, fontFamily: BOLD },
  sectionHd: {
    fontSize: 10,
    color: T.muted,
    textTransform: "uppercase",
    letterSpacing: 0.9,
    marginBottom: 10,
    fontFamily: BOLD,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 6,
  },
  itemName: { flex: 1, fontSize: 13, color: T.ink, fontFamily: BOLD },
  itemQty: {
    fontSize: 12,
    color: T.muted,
    width: 28,
    textAlign: "center",
    fontFamily: MONO,
  },
  itemPrice: {
    fontSize: 13,
    color: T.green800,
    width: 80,
    textAlign: "right",
    fontFamily: BOLD,
  },
  totalLabel: { fontSize: 15, color: T.ink, fontFamily: BOLD },
  totalValue: { fontSize: 20, color: T.green800, fontFamily: BOLD },
  payBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  payBadgeGcash: {
    backgroundColor: T.blueBg,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  payBadgeCash: {
    backgroundColor: T.green50,
    borderWidth: 1,
    borderColor: T.green100,
  },
  payBadgeTxt: { fontSize: 12, fontFamily: BOLD },
  footer: {
    fontSize: 12,
    color: T.muted,
    textAlign: "center",
    lineHeight: 20,
    fontFamily: MONO,
  },
  primaryBtn: {
    paddingVertical: 18,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnTxt: { color: T.white, fontSize: 15, fontFamily: BOLD },
  secondaryBtn: {
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.green50,
    alignItems: "center",
  },
  secondaryBtnTxt: { fontSize: 13, color: T.muted, fontFamily: BOLD },
});

// ─────────────────────────────────────────────────────────────────────────────
// MAIN SCREEN
// ─────────────────────────────────────────────────────────────────────────────
export default function CheckoutScreen({ navigation, route }) {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState("gcash");

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  // GCash modal
  const [showGCash, setShowGCash] = useState(false);

  // E-receipt modal
  const [showReceipt, setShowReceipt] = useState(false);
  const [receipt, setReceipt] = useState(null);

  // Pending order data (built before payment, submitted after)
  const pendingOrderRef = useRef(null);

  const total = route?.params?.total ?? 0;
  const items = route?.params?.items ?? [];

  const [showFullMap, setShowFullMap] = useState(false);
  const scrollRef = useRef(null);

  const [region, setRegion] = useState({
    latitude: 14.5995,
    longitude: 120.9842,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  const [pinCoords, setPinCoords] = useState(null);
  const [locLoading, setLocLoading] = useState(false);

  // Smooth entrance for header — matches Shop / Cart stagger
  const headerAnim = useRef(new Animated.Value(0)).current;
  const bodyAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.stagger(90, [
      Animated.timing(headerAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bodyAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {});
    const hide = Keyboard.addListener("keyboardDidHide", () => {});
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const stored = await AsyncStorage.getItem("@user");
        if (stored) {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.savedAddress) setAddress(parsed.savedAddress);
        }
      } catch {}
    };
    loadUser();
  }, []);

  // ── Location helpers ─────────────────────────────────────────────────────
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
        const newAddress = parts.join(", ");
        setAddress(newAddress);
        saveAddressToServer(newAddress);
      }
    } catch {
      Alert.alert("Location Error", "Could not get your location.");
    } finally {
      setLocLoading(false);
    }
  };

  const saveAddressToServer = async (newAddress) => {
    try {
      const stored = await AsyncStorage.getItem("@user");
      const parsed = stored ? JSON.parse(stored) : {};
      const userId = parsed.id ?? (await AsyncStorage.getItem("userId"));
      await AsyncStorage.setItem(
        "@user",
        JSON.stringify({ ...parsed, savedAddress: newAddress }),
      );
      if (userId) {
        await fetch(`${API_BASE_URL}/users/${userId}/saved-address`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ savedAddress: newAddress }),
        });
      }
    } catch {}
  };

  // ── Validation + kick off payment flow ──────────────────────────────────
  const handlePlaceOrder = () => {
    if (!address.trim()) {
      Alert.alert("Missing Address", "Please enter your delivery address.");
      return;
    }
    // Store order payload so we can submit it after payment
    pendingOrderRef.current = {
      user_id: user?.id ?? null,
      user_name: user?.name ?? null,
      phone: user?.phone ?? null,
      brand: user?.brand ?? null,
      branch: user?.branch ?? null,
      address: address.trim(),
      latitude: pinCoords?.latitude ?? null,
      longitude: pinCoords?.longitude ?? null,
      total_amount: total,
      payment_method: selectedPayment,
      items: items.map((i) => ({
        shop_item_id: i.id,
        quantity: i.quantity,
        price: Number(i.price),
      })),
    };

    if (selectedPayment === "gcash") {
      setShowGCash(true);
    } else {
      // COD — confirm then submit directly
      Alert.alert(
        "Confirm Order",
        `Payment: Cash on Delivery\nTotal: ${fmtPeso(total)}\n\nProceed?`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Place Order", onPress: () => submitOrder(null) },
        ],
      );
    }
  };

  // ── Called after GCash confirms ──────────────────────────────────────────
  const handleGCashConfirmed = (gcashRef) => {
    setShowGCash(false);
    submitOrder(gcashRef);
  };

  // ── Submit order to backend ──────────────────────────────────────────────
  const submitOrder = async (gcashRef) => {
    if (!pendingOrderRef.current) return;
    setLoading(true);
    try {
      const payload = {
        ...pendingOrderRef.current,
        gcash_ref: gcashRef || null,
      };

      const response = await fetch(`${API_BASE_URL}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to place order");

      // Clear checked-out items from cart
      const checkedOutIds = new Set(items.map((i) => i.id));
      const saved = await AsyncStorage.getItem("@cart_orders");
      const fullCart = saved ? JSON.parse(saved) : [];
      const remaining = fullCart.filter((i) => !checkedOutIds.has(i.id));
      await AsyncStorage.setItem("@cart_orders", JSON.stringify(remaining));

      // Build receipt object
      const receiptData = {
        orderId: data.order?.id ?? "—",
        date: new Date().toLocaleString("en-PH", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        customerName: user?.name ?? "—",
        branch: user?.branch ?? "—",
        address: address.trim(),
        items,
        total,
        paymentMethod: selectedPayment,
        gcashRef: gcashRef || null,
      };

      setReceipt(receiptData);
      setShowReceipt(true);

      // Optionally send receipt email (non-blocking)
      if (user?.email) {
        sendReceiptEmail(receiptData, user.email).catch(() => {});
      }
    } catch (err) {
      Alert.alert(
        "Order Failed",
        err.message || "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  // ── Send receipt email via backend ────────────────────────────────────────
  const sendReceiptEmail = async (receiptData, email) => {
    const itemRows = receiptData.items
      .map(
        (i) =>
          `<tr>
        <td style="padding:6px 10px;border-bottom:1px solid #e8f5e9;">${i.name}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e8f5e9;text-align:center;">×${i.quantity}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e8f5e9;text-align:right;font-weight:700;color:#2c5c16;">${fmtPeso(Number(i.price) * i.quantity)}</td>
      </tr>`,
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;background:#fff;padding:24px;border-radius:12px;border:1px solid #dcefc9;">
        <div style="text-align:center;margin-bottom:20px;">
          <div style="display:inline-block;background:#2c5c16;color:#fff;font-weight:900;font-size:20px;padding:10px 18px;border-radius:10px;letter-spacing:1px;">iFranchise</div>
          <p style="color:#5a7a65;font-size:12px;margin-top:6px;">Supply Store E-Receipt</p>
        </div>
        <div style="background:#fbf3df;border-radius:8px;padding:12px 16px;margin-bottom:16px;">
          <p style="margin:0;font-size:13px;color:#a9822c;"><strong>Order #${receiptData.orderId}</strong> — ${receiptData.date}</p>
          <p style="margin:4px 0 0;font-size:12px;color:#5a7a65;">${receiptData.customerName} · ${receiptData.branch}</p>
          <p style="margin:4px 0 0;font-size:12px;color:#5a7a65;">📍 ${receiptData.address}</p>
        </div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead><tr style="background:#f1f8e8;">
            <th style="padding:8px 10px;text-align:left;font-size:11px;color:#5a7a65;text-transform:uppercase;">Item</th>
            <th style="padding:8px 10px;text-align:center;font-size:11px;color:#5a7a65;text-transform:uppercase;">Qty</th>
            <th style="padding:8px 10px;text-align:right;font-size:11px;color:#5a7a65;text-transform:uppercase;">Amount</th>
          </tr></thead>
          <tbody>${itemRows}</tbody>
        </table>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:2px solid #dcefc9;">
          <span style="font-size:15px;font-weight:800;color:#2c5c16;">Total</span>
          <span style="font-size:20px;font-weight:900;color:#2c5c16;">${fmtPeso(receiptData.total)}</span>
        </div>
        <div style="background:#f1f8e8;border-radius:8px;padding:10px 14px;margin-top:12px;font-size:12px;color:#5a7a65;">
          Payment: <strong style="color:#2c5c16;">${receiptData.paymentMethod === "gcash" ? "GCash" : "Cash on Delivery"}</strong>
          ${receiptData.gcashRef ? `<br/>GCash Ref: <code>${receiptData.gcashRef}</code>` : ""}
        </div>
        <p style="text-align:center;font-size:12px;color:#94a3b8;margin-top:20px;">Thank you for ordering from iFranchise Supply Store 🌿</p>
      </div>`;

    await fetch(`${API_BASE_URL}/send-receipt-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: email,
        subject: `Your iFranchise Order #${receiptData.orderId} Receipt`,
        html,
      }),
    });
  };

  // ── Receipt modal actions ────────────────────────────────────────────────
  const handleReceiptClose = () => {
    setShowReceipt(false);
    navigation.navigate("Shop");
  };

  const handleGoToOrders = () => {
    setShowReceipt(false);
    navigation.navigate("Profile"); // adjust to your orders screen name
  };

  if (!fontsLoaded) return null;

  const headerTopPad =
    Platform.OS === "ios" ? 54 : (StatusBar.currentHeight || 24) + 14;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* GCash Payment Modal */}
      <GCashPaymentModal
        visible={showGCash}
        totalAmt={total}
        onConfirm={handleGCashConfirmed}
        onCancel={() => setShowGCash(false)}
      />

      {/* E-Receipt Modal */}
      <EReceiptModal
        visible={showReceipt}
        receipt={receipt}
        onClose={handleReceiptClose}
        onGoToOrders={handleGoToOrders}
      />

      {/* ── FULLSCREEN MAP MODAL ── */}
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
            <Text style={s.fullMapTitle}>Pin Your Location</Text>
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
            onPress={(e) => {
              const coords = e.nativeEvent.coordinate;
              setPinCoords(coords);
              setRegion((prev) => ({ ...prev, ...coords }));
              Location.reverseGeocodeAsync(coords).then((geo) => {
                if (geo.length > 0) {
                  const g = geo[0];
                  const parts = [
                    g.streetNumber,
                    g.street,
                    g.district,
                    g.city,
                    g.region,
                  ].filter(Boolean);
                  const newAddress = parts.join(", ");
                  setAddress(newAddress);
                  saveAddressToServer(newAddress);
                }
              });
            }}
          >
            {pinCoords && (
              <Marker
                coordinate={pinCoords}
                draggable
                onDragEnd={(e) => {
                  const coords = e.nativeEvent.coordinate;
                  setPinCoords(coords);
                  Location.reverseGeocodeAsync(coords).then((geo) => {
                    if (geo.length > 0) {
                      const g = geo[0];
                      const parts = [
                        g.streetNumber,
                        g.street,
                        g.district,
                        g.city,
                        g.region,
                      ].filter(Boolean);
                      const newAddress = parts.join(", ");
                      setAddress(newAddress);
                      saveAddressToServer(newAddress);
                    }
                  });
                }}
                pinColor={T.green800}
              />
            )}
          </MapView>
          <View style={s.fullMapBottom}>
            <Ionicons name="location" size={16} color={T.teal600} />
            <Text style={s.fullMapAddress} numberOfLines={2}>
              {address || "Tap the map to pin your delivery location"}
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

        {/* HEADER */}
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
            {[28, 75, 130, 188, 248, 305].map((x, i) => (
              <Pollen key={i} x={x} delay={i * 440} dur={2400 + i * 320} />
            ))}
            <View style={s.headerTop}>
              <TouchableOpacity
                style={s.backBtn}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="arrow-back" size={17} color={T.white} />
              </TouchableOpacity>
              <View>
                <Text style={s.eyebrow}>IFRANCHISE</Text>
                <Text style={s.headerTitle}>Check Out</Text>
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <View style={s.countChip}>
                  <Text style={s.countTxt}>
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </Text>
                </View>
                <NotificationBell />
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* CONTENT */}
        <Animated.View
          style={{
            flex: 1,
            opacity: bodyAnim,
            transform: [
              {
                translateY: bodyAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 0],
                }),
              },
            ],
          }}
        >
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 22,
              paddingBottom: 80,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {/* User card */}
            {user && (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <LinearGradient
                    colors={[T.green700, T.teal600]}
                    style={{ width: 4, height: 14, borderRadius: 2 }}
                  />
                  <Text style={s.sectionLabel}>Franchisee</Text>
                </View>
                <View style={s.userCard}>
                  <View style={s.userThumb}>
                    <Ionicons name="person" size={22} color={T.green700} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.userName}>{user.name}</Text>
                    <Text style={s.userMeta}>{user.role}</Text>
                    {user.branch && (
                      <Text style={s.userMeta}>{user.branch}</Text>
                    )}
                  </View>
                </View>
              </>
            )}

            {/* Order summary */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginBottom: 14,
                marginTop: 22,
              }}
            >
              <LinearGradient
                colors={[T.green700, T.teal600]}
                style={{ width: 4, height: 14, borderRadius: 2 }}
              />
              <Text style={s.sectionLabel}>Order Summary</Text>
            </View>
            <View style={s.summaryCard}>
              {items.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    s.orderRow,
                    idx < items.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: T.border,
                    },
                  ]}
                >
                  <View style={s.orderThumb}>
                    {item.image_url ? (
                      <Image
                        source={{ uri: item.image_url }}
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: 10,
                        }}
                        resizeMode="contain"
                      />
                    ) : (
                      <Ionicons
                        name="cube-outline"
                        size={16}
                        color={T.green700}
                      />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.orderItemName}>{item.name}</Text>
                    <Text style={s.orderItemUnit}>×{item.quantity}</Text>
                  </View>
                  <Text style={s.orderItemPrice}>
                    {fmtPeso(Number(item.price) * item.quantity)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Map */}
            <View style={{ marginTop: 22 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <LinearGradient
                  colors={[T.green700, T.teal600]}
                  style={{ width: 4, height: 14, borderRadius: 2 }}
                />
                <Text style={s.sectionLabel}>Delivery Location</Text>
              </View>
              <View style={s.mapCard}>
                <MapView
                  style={{ flex: 1, borderRadius: 16 }}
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
                    <Text style={s.mapExpandTxt}>Tap to pin location</Text>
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
              <Text style={s.mapHint}>
                Tap the map or drag the pin to set your exact delivery location.
              </Text>
              <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
              >
                <View style={s.addressCard} onLayout={() => {}}>
                  <Ionicons
                    name="location"
                    size={20}
                    color={T.green700}
                    style={{ marginTop: 2 }}
                  />
                  <TextInput
                    style={s.addressInput}
                    placeholder="Address auto-fills from pin, or type manually"
                    placeholderTextColor={T.mutedLt}
                    value={address}
                    onChangeText={setAddress}
                    multiline
                    onFocus={() =>
                      setTimeout(
                        () =>
                          scrollRef.current?.scrollToEnd({ animated: true }),
                        500,
                      )
                    }
                  />
                </View>
              </KeyboardAvoidingView>
              <TouchableOpacity
                onPress={async () => {
                  try {
                    const stored = await AsyncStorage.getItem("@user");
                    const parsed = stored ? JSON.parse(stored) : {};
                    const userId =
                      parsed.id ?? (await AsyncStorage.getItem("userId"));
                    await AsyncStorage.setItem(
                      "@user",
                      JSON.stringify({
                        ...parsed,
                        savedAddress: address.trim(),
                      }),
                    );
                    if (userId) {
                      await fetch(
                        `${API_BASE_URL}/users/${userId}/saved-address`,
                        {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            savedAddress: address.trim(),
                          }),
                        },
                      );
                    }
                    Alert.alert(
                      "Address Saved",
                      "Your address has been saved for future orders.",
                    );
                  } catch {}
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 10,
                  alignSelf: "flex-end",
                }}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={14}
                  color={T.green700}
                />
                <Text style={s.saveAddrTxt}>Save this address</Text>
              </TouchableOpacity>
            </View>

            {/* Payment method */}
            <View style={{ marginTop: 24 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <LinearGradient
                  colors={[T.green700, T.teal600]}
                  style={{ width: 4, height: 14, borderRadius: 2 }}
                />
                <Text style={s.sectionLabel}>Payment Method</Text>
              </View>

              {/* GCash option */}
              <TouchableOpacity
                onPress={() => setSelectedPayment("gcash")}
                style={[
                  s.payCard,
                  selectedPayment === "gcash" && s.payCardSelected,
                ]}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    s.payThumb,
                    { backgroundColor: T.blueBg, borderColor: "#BFDBFE" },
                  ]}
                >
                  <Text
                    style={{ fontFamily: BOLD, fontSize: 16, color: T.blue }}
                  >
                    G
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.payLabel}>GCash</Text>
                  <Text style={s.payDesc}>
                    Pay via QR code — instant confirmation
                  </Text>
                </View>
                <View
                  style={[
                    s.radioOuter,
                    selectedPayment === "gcash" && { borderColor: T.green700 },
                  ]}
                >
                  {selectedPayment === "gcash" && <View style={s.radioInner} />}
                </View>
              </TouchableOpacity>

              {/* COD option */}
              <TouchableOpacity
                onPress={() => setSelectedPayment("cod")}
                style={[
                  s.payCard,
                  selectedPayment === "cod" && s.payCardSelected,
                ]}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    s.payThumb,
                    { backgroundColor: T.green50, borderColor: T.green100 },
                  ]}
                >
                  <Ionicons name="cash-outline" size={20} color={T.green800} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.payLabel}>Cash on Delivery</Text>
                  <Text style={s.payDesc}>Pay when your order arrives</Text>
                </View>
                <View
                  style={[
                    s.radioOuter,
                    selectedPayment === "cod" && { borderColor: T.green700 },
                  ]}
                >
                  {selectedPayment === "cod" && <View style={s.radioInner} />}
                </View>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Animated.View>

        {/* BOTTOM SUMMARY */}
        <View style={s.bottomCard}>
          <LinearGradient
            colors={[T.green800, T.teal600]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 3, borderRadius: 2, marginBottom: 18 }}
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
            <Text style={s.sectionLabel}>Order Total</Text>
          </View>
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Total Amount</Text>
            <Text style={s.totalAmt}>{fmtPeso(total)}</Text>
          </View>

          {/* Payment method summary chip */}
          <View style={s.payMethodChip}>
            {selectedPayment === "gcash" ? (
              <>
                <Text style={{ fontFamily: BOLD, fontSize: 13, color: T.blue }}>
                  G
                </Text>
                <Text style={[s.payMethodChipTxt, { color: T.blue }]}>
                  {" "}
                  GCash payment
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="cash-outline" size={14} color={T.green800} />
                <Text style={[s.payMethodChipTxt, { color: T.green800 }]}>
                  {" "}
                  Cash on Delivery
                </Text>
              </>
            )}
          </View>

          <TouchableOpacity
            style={[s.placeBtn, loading && { opacity: 0.7 }]}
            activeOpacity={0.88}
            onPress={handlePlaceOrder}
            disabled={loading}
          >
            <LinearGradient
              colors={[T.green800, T.teal600]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.placeGrad}
            >
              {loading ? (
                <ActivityIndicator color={T.white} />
              ) : (
                <>
                  <Ionicons
                    name={
                      selectedPayment === "gcash"
                        ? "qr-code-outline"
                        : "checkmark-circle-outline"
                    }
                    size={18}
                    color={T.white}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={s.placeTxt}>
                    {selectedPayment === "gcash"
                      ? "Pay with GCash"
                      : "Place Order (COD)"}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  header: { paddingBottom: 24, paddingHorizontal: 20, overflow: "hidden" },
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  countChip: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  countTxt: {
    fontSize: 9,
    color: T.yellow,
    letterSpacing: 1.2,
    fontFamily: BOLD,
  },

  sectionLabel: {
    fontSize: 11,
    color: T.textDark,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontFamily: BOLD,
  },

  userCard: {
    flexDirection: "row",
    backgroundColor: T.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 7,
    elevation: 3,
    gap: 12,
  },
  userThumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: T.green50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: T.green100,
  },
  userName: {
    fontSize: 14,
    color: T.ink,
    letterSpacing: -0.2,
    fontFamily: BOLD,
  },
  userMeta: { fontSize: 10, color: T.mutedLt, fontFamily: MONO, marginTop: 2 },

  summaryCard: {
    backgroundColor: T.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border,
    overflow: "hidden",
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 7,
    elevation: 3,
  },
  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  orderThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: T.green50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: T.green100,
  },
  orderItemName: { fontSize: 13, color: T.ink, fontFamily: BOLD },
  orderItemUnit: {
    fontSize: 10,
    color: T.mutedLt,
    fontFamily: MONO,
    marginTop: 2,
  },
  orderItemPrice: { fontSize: 14, color: T.green800, fontFamily: BOLD },

  mapCard: {
    height: 220,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border,
    overflow: "hidden",
    position: "relative",
  },
  mapExpandOverlay: { position: "absolute", inset: 0, borderRadius: 16 },
  mapExpandHint: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(44,92,22,0.55)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  mapExpandTxt: { color: T.white, fontSize: 11, fontFamily: BOLD },
  locBtn: {
    position: "absolute",
    bottom: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: T.green800,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  locBtnTxt: { color: T.white, fontSize: 11, fontFamily: BOLD },
  mapHint: {
    fontSize: 11,
    color: T.mutedLt,
    fontFamily: MONO,
    marginBottom: 10,
    marginTop: 6,
  },

  addressCard: {
    flexDirection: "row",
    backgroundColor: T.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 2,
    borderColor: T.teal600,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 7,
    elevation: 3,
    gap: 10,
  },
  addressInput: {
    flex: 1,
    fontSize: 13,
    color: T.ink,
    fontFamily: MONO,
    minHeight: 48,
  },
  saveAddrTxt: { fontSize: 11, color: T.green700, fontFamily: BOLD },

  // Payment cards
  payCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 7,
    elevation: 3,
    gap: 12,
  },
  payCardSelected: { borderWidth: 2, borderColor: T.teal600 },
  payThumb: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  payLabel: { fontSize: 14, color: T.ink, fontFamily: BOLD },
  payDesc: { fontSize: 11, color: T.mutedLt, marginTop: 2, fontFamily: MONO },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: T.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: T.green700,
  },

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

  // Bottom
  bottomCard: {
    backgroundColor: T.white,
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: T.green800,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  totalLabel: {
    fontSize: 12,
    color: T.muted,
    fontFamily: MONO,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  totalAmt: {
    fontSize: 26,
    color: T.green800,
    letterSpacing: -0.5,
    fontFamily: BOLD,
  },
  payMethodChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.green50,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: T.border,
    marginBottom: 14,
    alignSelf: "flex-start",
  },
  payMethodChipTxt: { fontSize: 12, fontFamily: BOLD },
  placeBtn: { borderRadius: 15, overflow: "hidden" },
  placeGrad: {
    paddingVertical: 16,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  placeTxt: {
    color: T.white,
    fontSize: 14,
    letterSpacing: 0.3,
    fontFamily: BOLD,
  },
});
