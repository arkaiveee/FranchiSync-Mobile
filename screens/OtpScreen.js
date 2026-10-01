import React, { useState, useEffect, useRef } from "react";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ImageBackground,
  Animated,
  Easing,
  Dimensions,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { markDeviceSeen, setOtpTrust } from "../utils/deviceTrust";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { apiFetch, saveMobileSession } from "../api/api.js";
import { setItem } from "../utils/storage";

const { width } = Dimensions.get("window");
const MAX_OTP_FAILS_BEFORE_LOCK = 4;
const LOCK_MINUTES = 120;

/* ---------- Brand tokens (matched 1:1 with LoginScreen) ---------- */
const COLORS = {
  cream: "#fff7ed",
  white: "#ffffff",
  ink: "#2c5c16",
  muted: "rgba(44,92,22,0.62)",
  green900: "#3b791e",
  greenDeep: "#2c5c16",
  green700: "#509820",
  lime: "#509820",
  gold: "#d4a63c",
  error: "#c62828",
  fieldBg: "rgba(255,255,255,0.9)",
  fieldBorder: "rgba(44,92,22,0.14)",
  fieldBorderFocus: "#509820",
  // extra tokens needed for the OTP-specific bits (kept in the same family)
  otpFieldBg: "#eaf5e2",
  otpFieldBorder: "rgba(44,92,22,0.18)",
  mutedLt: "#9bb79a",
};

export default function OtpScreen({ route, navigation }) {
  const email = String(route.params?.email || "");

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const verifyingRef = useRef(false);

  const [lockUntil, setLockUntil] = useState(0);
  const [lockRemainingMs, setLockRemainingMs] = useState(0);

  // ── OTP delivery method (email | sms) ──
  const [otpMethod, setOtpMethod] = useState("email");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [switchingMethod, setSwitchingMethod] = useState(false);

  const failsKey = `@otp_fails_${email}`;
  const lockUntilKey = `@otp_lock_until_${email}`;
  const lockLevelKey = `@otp_lock_level_${email}`;
  const [rememberMe, setRememberMe] = useState(false);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  /* ---------------------------------------------------
     Card entrance animation — mirrors the LoginScreen card
  --------------------------------------------------- */
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslate = useRef(new Animated.Value(22)).current;
  const logoBadgeScale = useRef(new Animated.Value(0.85)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslate, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoBadgeScale, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.back(1.1)),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    if (error || notice) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [error, notice]);

  const formatRemaining = (ms) => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const loadLockState = async () => {
    try {
      const untilStr = await AsyncStorage.getItem(lockUntilKey);
      setLockUntil(Number(untilStr || "0"));
    } catch (e) {}
  };

  const clearLockout = async () => {
    setLockUntil(0);
    setLockRemainingMs(0);
    await Promise.all([
      AsyncStorage.setItem(failsKey, "0"),
      AsyncStorage.setItem(lockUntilKey, "0"),
      AsyncStorage.setItem(lockLevelKey, "0"),
    ]);
  };

  const applyFailedOtpAttempt = async () => {
    const fails = Number((await AsyncStorage.getItem(failsKey)) || "0") + 1;
    if (fails < MAX_OTP_FAILS_BEFORE_LOCK) {
      await AsyncStorage.setItem(failsKey, String(fails));
      setError(
        `Invalid OTP. ${MAX_OTP_FAILS_BEFORE_LOCK - fails} attempt(s) left.`,
      );
      return;
    }
    const until = Date.now() + LOCK_MINUTES * 60 * 1000;
    await Promise.all([
      AsyncStorage.setItem(failsKey, "0"),
      AsyncStorage.setItem(lockUntilKey, String(until)),
    ]);
    setLockUntil(until);
    setError(`Too many attempts. Locked for 2 hours.`);
  };

  const isLocked = !!(lockUntil && Date.now() < lockUntil);

  useEffect(() => {
    loadLockState();
  }, [email]);

  useEffect(() => {
    const t = setInterval(() => {
      if (!lockUntil) {
        setLockRemainingMs(0);
        return;
      }
      const remaining = lockUntil - Date.now();
      setLockRemainingMs(remaining <= 0 ? 0 : remaining);
    }, 500);
    return () => clearInterval(t);
  }, [lockUntil]);

  if (!fontsLoaded) return null;

  const verify = async () => {
    if (verifyingRef.current) return;
    if (isLocked) {
      setError(`Locked. Try again in ${formatRemaining(lockRemainingMs)}.`);
      return;
    }
    verifyingRef.current = true;
    setError("");
    setNotice("");
    if (!otp || otp.length !== 6) {
      setError("Please enter the 6-digit OTP.");
      verifyingRef.current = false;
      return;
    }
    try {
      setLoading(true);
      const verifyEndpoint =
        otpMethod === "sms" ? "/verify-sms-otp" : "/verify-otp-login";

      const data = await apiFetch(verifyEndpoint, {
        method: "POST",
        body: JSON.stringify({
          email: String(email),
          otp: String(otp),
          trustDevice: rememberMe === true,
        }),
      });

      console.log("🔥 OTP VERIFY RESPONSE:", {
        success: data?.success,
        hasMobileSession: !!data?.mobileSession,
        mobileSession: data?.mobileSession ? "PRESENT" : "MISSING",
        hasDeviceToken: !!data?.deviceToken,
        user: data?.user,
      });

      if (data?.deviceToken) {
        await SecureStore.setItemAsync(
          "device_token",
          String(data.deviceToken),
        );
      }

      if (data?.mobileSession) {
        await saveMobileSession(data.mobileSession);
      }

      if (data?.success) {
        if (!data?.mobileSession) {
          throw new Error(
            "Mobile session was not created after OTP verification.",
          );
        }

        await clearLockout();
        const uid = String(
          data.user?.id ??
            data.user?.userId ??
            data.user?.user_id ??
            data.userId ??
            data.id,
        );
        if (uid && uid !== "undefined" && uid !== "null") {
          await setItem("userId", String(uid));
        }
        await setItem("userEmail", String(data.user?.email || email));

        await markDeviceSeen(email);
        if (rememberMe) {
          await setOtpTrust(email);
        }

        navigation.replace("Main");
      } else {
        await applyFailedOtpAttempt();
        setOtp("");
      }
    } catch (err) {
      console.log("🔥 OTP VERIFY ERROR:", {
        message: err?.message,
        status: err?.status,
        data: err?.data,
      });

      if (err?.status === 401) {
        await applyFailedOtpAttempt();
        setOtp("");
      } else {
        setError(err?.message || "Unable to complete login.");
      }
    } finally {
      setLoading(false);
      verifyingRef.current = false;
    }
  };

  const resend = async () => {
    setError("");
    setNotice("");
    try {
      setLoading(true);
      const endpoint =
        otpMethod === "sms" ? "/send-login-sms-otp" : "/send-otp-after-login";
      const data = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (otpMethod === "sms" && data?.maskedPhone) {
        setMaskedPhone(String(data.maskedPhone));
      }
      setNotice(
        otpMethod === "sms"
          ? "OTP resent via SMS."
          : "OTP resent. Please check your email.",
      );
    } catch (err) {
      setError(err.message || "Failed to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  // ── Switch to SMS delivery, mirrors the web "Use SMS instead" flow ──
  const switchToSms = async () => {
    if (loading || switchingMethod || isLocked) return;
    setError("");
    setNotice("");
    try {
      setSwitchingMethod(true);
      setLoading(true);
      const data = await apiFetch("/send-login-sms-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (data?.maskedPhone) {
        setMaskedPhone(String(data.maskedPhone));
      }
      setOtpMethod("sms");
      setOtp("");
    } catch (err) {
      setError(err.message || "Failed to send SMS OTP.");
    } finally {
      setLoading(false);
      setSwitchingMethod(false);
    }
  };

  return (
    <View style={styles.root}>
      <ImageBackground
        source={require("../assets/welcomepage.png")}
        resizeMode="cover"
        style={styles.backgroundImage}
      >
        <View pointerEvents="none" style={styles.backgroundOverlay} />

        <KeyboardAvoidingView
          style={{ flex: 1, width: "100%" }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View
              style={[
                styles.logoBadge,
                {
                  transform: [{ scale: logoBadgeScale }],
                  opacity: cardOpacity,
                },
              ]}
            >
              <Image
                source={require("../assets/franchisync-final.png")}
                style={styles.logoBadgeImage}
                resizeMode="contain"
              />
            </Animated.View>

            <Animated.View
              style={[
                styles.card,
                {
                  opacity: cardOpacity,
                  transform: [{ translateY: cardTranslate }],
                },
              ]}
            >
              <Text style={styles.title}>Verify OTP</Text>
              <Text style={styles.subtitle}>
                {otpMethod === "sms" ? "SMS code sent to" : "Code sent to"}
              </Text>
              <Text style={styles.emailText}>
                {otpMethod === "sms"
                  ? maskedPhone || "your registered number"
                  : String(email)}
              </Text>

              {!!error && (
                <Animated.View
                  style={[styles.errorBanner, { opacity: fadeAnim }]}
                >
                  <Ionicons
                    name="alert-circle"
                    size={15}
                    color={COLORS.error}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.error}>{String(error)}</Text>
                </Animated.View>
              )}

              {!error && !!notice && (
                <Animated.View
                  style={[styles.noticeBanner, { opacity: fadeAnim }]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={15}
                    color={COLORS.green700}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.notice}>{String(notice)}</Text>
                </Animated.View>
              )}

              <View style={styles.otpInputWrap}>
                <TextInput
                  value={otp}
                  onChangeText={(v) => {
                    const cleaned = v.replace(/\D/g, "");
                    setOtp(cleaned.slice(0, 6));
                    setError("");
                    setNotice("");
                  }}
                  editable={!loading && !isLocked}
                  keyboardType="number-pad"
                  maxLength={6}
                  style={styles.otpInput}
                  placeholder="• • • • • •"
                  placeholderTextColor={COLORS.mutedLt}
                />
              </View>

              <TouchableOpacity
                style={styles.rememberRow}
                onPress={() => setRememberMe(!rememberMe)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.checkbox,
                    rememberMe && styles.checkboxChecked,
                  ]}
                >
                  {rememberMe && (
                    <Ionicons name="checkmark" size={13} color="#fff" />
                  )}
                </View>
                <Text style={styles.rememberText}>Remember me for 30 days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  (loading || isLocked) && styles.buttonDisabled,
                ]}
                onPress={verify}
                disabled={loading}
                activeOpacity={0.88}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>
                    {isLocked
                      ? `LOCKED (${formatRemaining(lockRemainingMs)})`
                      : "VERIFY"}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Use SMS instead — only offered while on email OTP */}
              {otpMethod === "email" && (
                <TouchableOpacity
                  onPress={switchToSms}
                  style={styles.smsBtn}
                  disabled={loading || isLocked}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={16}
                    color={COLORS.green700}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.smsBtnText}>
                    {switchingMethod ? "SENDING..." : "Use SMS instead"}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.linksRow}>
                <TouchableOpacity
                  onPress={resend}
                  disabled={loading || isLocked}
                >
                  <Text style={styles.resendLink}>Resend OTP</Text>
                </TouchableOpacity>
                <Text style={styles.linkDot}>·</Text>
                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  disabled={loading}
                >
                  <Text style={styles.backLink}>Back to Login</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.greenDeep },

  backgroundImage: { flex: 1 },

  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 54, 34, 0.5)",
  },

  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 25,
    paddingVertical: 32,
  },

  logoBadge: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: COLORS.greenDeep,
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  logoBadgeImage: { width: 58, height: 58 },

  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 24,
    paddingVertical: 30,
    paddingHorizontal: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 8,
  },
  title: {
    fontSize: 22,
    fontFamily: "PlusJakartaSans_700Bold",
    color: COLORS.greenDeep,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#7c8b7c",
    textAlign: "center",
    marginTop: 4,
  },
  emailText: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_700Bold",
    color: COLORS.greenDeep,
    textAlign: "center",
    marginTop: 2,
    marginBottom: 20,
  },

  otpInputWrap: {
    width: "100%",
    backgroundColor: COLORS.otpFieldBg,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: COLORS.otpFieldBorder,
    marginBottom: 16,
  },
  otpInput: {
    width: "100%",
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontFamily: "PlusJakartaSans_700Bold",
    textAlign: "center",
    letterSpacing: 12,
    fontSize: 20,
    color: COLORS.ink,
  },

  button: {
    width: "100%",
    backgroundColor: COLORS.greenDeep,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 14,
    shadowColor: COLORS.greenDeep,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.75,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontFamily: "PlusJakartaSans_700Bold",
    letterSpacing: 0.5,
  },

  smsBtn: {
    flexDirection: "row",
    width: "100%",
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: COLORS.fieldBorderFocus,
    backgroundColor: COLORS.fieldBg,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  smsBtnText: {
    color: COLORS.green700,
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 13,
  },

  linksRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  linkDot: { color: COLORS.mutedLt, fontSize: 14 },
  resendLink: {
    color: COLORS.green700,
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 12,
  },
  backLink: {
    color: "#7c8b7c",
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 12,
    textDecorationLine: "underline",
  },

  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(198,40,40,0.08)",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 14,
    width: "100%",
  },
  error: {
    flex: 1,
    fontSize: 12,
    color: COLORS.error,
    fontFamily: "PlusJakartaSans_400Regular",
  },

  noticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(80,152,32,0.08)",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 14,
    width: "100%",
  },
  notice: {
    flex: 1,
    fontSize: 12,
    color: COLORS.green700,
    fontFamily: "PlusJakartaSans_400Regular",
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: 14,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#bbb",
    marginRight: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: COLORS.greenDeep,
    borderColor: COLORS.greenDeep,
  },
  rememberText: {
    fontSize: 12,
    color: "#555",
    fontFamily: "PlusJakartaSans_400Regular",
  },
});
