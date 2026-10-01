import React, { useEffect, useRef, useState } from "react";
import { setItem } from "../utils/storage";
import { markDeviceSeen, setOtpTrust } from "../utils/deviceTrust";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ImageBackground,
  Animated,
  Easing,
  Dimensions,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ActivityIndicator,
} from "react-native";

import { isFirstTimeOnDevice, isOtpTrusted } from "../utils/deviceTrust";

import { Ionicons } from "@expo/vector-icons";

import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";

import { apiFetch, saveMobileSession } from "../api/api";

const { width, height } = Dimensions.get("window");

const MAX_FAILS_BEFORE_LOCK = 3;
const BASE_LOCK_MINUTES = 2;
const LOCK_INCREMENT_MINUTES = 2;

const LS_FAILS = "@login_fails";

const LS_LOCK_UNTIL = "@login_lock_until";
const LS_LOCK_LEVEL = "@login_lock_level";
const MAX_FP_OTP_FAILS = 4;
const FP_LOCK_MINUTES = 120;

const STEPS = ["email", "otp", "password", "done"];

/* ---------- Brand tokens (aligned with the splash / welcome screen) ---------- */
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
};

// ─── Forgot Password Modal ────────────────────────────────────────────────────

function ForgotPasswordModal({ visible, onClose, prefillEmail, prefillPhone }) {
  const [step, setStep] = useState("email");
  const [fpMethod, setFpMethod] = useState("email");
  const [fpPhone, setFpPhone] = useState("");
  const stepIndex = STEPS.indexOf(step);
  const [fpEmail, setFpEmail] = useState("");
  const [fpOtp, setFpOtp] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpConfirmPassword, setFpConfirmPassword] = useState("");
  const [fpResetToken, setFpResetToken] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const [fpLockUntil, setFpLockUntil] = useState(0);
  const [fpLockRemainingMs, setFpLockRemainingMs] = useState(0);

  const fpFailsKey = `@fp_otp_fails_${fpEmail}`;
  const fpLockUntilKey = `@fp_otp_lock_until_${fpEmail}`;
  const validPhone = (v) => /^\+?[0-9]{7,15}$/.test(v.replace(/[\s()-]/g, ""));

  const formatFpRemaining = (ms) => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const loadFpLockState = async () => {
    try {
      const untilStr = await AsyncStorage.getItem(fpLockUntilKey);
      setFpLockUntil(Number(untilStr || "0"));
    } catch (e) {}
  };

  const clearFpLockout = async () => {
    setFpLockUntil(0);
    setFpLockRemainingMs(0);
    await Promise.all([
      AsyncStorage.setItem(fpFailsKey, "0"),
      AsyncStorage.setItem(fpLockUntilKey, "0"),
    ]);
  };

  const applyFpFailedAttempt = async () => {
    const fails = Number((await AsyncStorage.getItem(fpFailsKey)) || "0") + 1;
    if (fails < MAX_FP_OTP_FAILS) {
      await AsyncStorage.setItem(fpFailsKey, String(fails));
      setError(`Invalid OTP. ${MAX_FP_OTP_FAILS - fails} attempt(s) left.`);
      return;
    }
    const until = Date.now() + FP_LOCK_MINUTES * 60 * 1000;
    await Promise.all([
      AsyncStorage.setItem(fpFailsKey, "0"),
      AsyncStorage.setItem(fpLockUntilKey, String(until)),
    ]);
    setFpLockUntil(until);
    setError("Too many attempts. Locked for 2 hours.");
  };

  const [fpPhoneLoading, setFpPhoneLoading] = useState(false);
  const fpEmailRef = useRef("");

  const loadContactNumber = async (forEmail) => {
    setFpPhoneLoading(true);
    try {
      const data = await apiFetch("/get-contact-number", {
        method: "POST",
        body: JSON.stringify({ email: forEmail }),
      });
      // ignore stale responses if the modal moved on to a different email
      if (fpEmailRef.current === forEmail) {
        setFpPhone(data.contact_number || "");
      }
    } catch (e) {
      if (fpEmailRef.current === forEmail) setFpPhone("");
    } finally {
      if (fpEmailRef.current === forEmail) setFpPhoneLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fpEmailRef.current = prefillEmail || "";
      setFpEmail(prefillEmail || "");
      setFpPhone("");
      setStep("email");
      setFpOtp("");
      setFpResetToken("");
      setFpNewPassword("");
      setFpConfirmPassword("");
      setFpMethod("email");
      setMsg("");
      setError("");
      loadFpLockState();
      if (prefillEmail) loadContactNumber(prefillEmail);
    }
  }, [visible, prefillEmail]);

  useEffect(() => {
    const t = setInterval(() => {
      if (!fpLockUntil) {
        setFpLockRemainingMs(0);
        return;
      }
      const remaining = fpLockUntil - Date.now();
      setFpLockRemainingMs(remaining <= 0 ? 0 : remaining);
    }, 500);
    return () => clearInterval(t);
  }, [fpLockUntil]);

  const isFpLocked = fpLockUntil && Date.now() < fpLockUntil;

  const verifyOtp = async () => {
    setError("");
    setMsg("");

    if (isFpLocked) {
      setError(`Locked. Try again in ${formatFpRemaining(fpLockRemainingMs)}.`);
      return;
    }

    if (!fpOtp.trim() || fpOtp.trim().length !== 6) {
      setError("Please enter the 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch("/verify-otp-login", {
        method: "POST",
        body: JSON.stringify({ email: fpEmail, otp: fpOtp, purpose: "reset" }),
      });
      await clearFpLockout();
      setFpResetToken(data.resetToken);
      setStep("password");
    } catch (e) {
      await applyFpFailedAttempt();
      setFpOtp("");
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    setError("");
    setMsg("");

    if (fpMethod === "sms") {
      if (!fpPhone) {
        setError("No phone number on file for this account.");
        return;
      }
      setLoading(true);
      try {
        const data = await apiFetch("/send-login-sms-otp", {
          method: "POST",
          body: JSON.stringify({ email: fpEmail }),
        });
        setStep("otp");
        setMsg(`OTP sent to ${data.maskedPhone}!`);
      } catch (e) {
        setError(e.message || "Failed to send SMS OTP.");
      } finally {
        setLoading(false);
      }
      return;
    }

    // Email branch
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(fpEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      await apiFetch("/send-forgot-password-otp", {
        method: "POST",
        body: JSON.stringify({ email: fpEmail }),
      });
      setStep("otp");
      setMsg("OTP sent! Check your email.");
    } catch (e) {
      setError(e.message || "Failed to send OTP. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const pwChecks = {
    minLength: fpNewPassword.length >= 8,
    hasUpperCase: /[A-Z]/.test(fpNewPassword),
    hasLowerCase: /[a-z]/.test(fpNewPassword),
    hasNumber: /\d/.test(fpNewPassword),
    hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(fpNewPassword),
  };
  const pwValid = Object.values(pwChecks).every(Boolean);

  const resetPassword = async () => {
    setError("");
    setMsg("");

    if (!fpNewPassword) {
      setError("Please enter a new password.");
      return;
    }
    if (!pwValid) {
      setError("Password does not meet all requirements.");
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await apiFetch("/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: fpEmail,
          resetToken: fpResetToken,
          newPassword: fpNewPassword,
        }),
      });
      setStep("done");
      setMsg("Password reset successfully!");
    } catch (e) {
      const message = e.message || "Failed to reset password.";
      if (/reset (session|request)/i.test(message)) {
        // resetToken expired or invalid — must re-verify OTP
        setStep("otp");
        setFpOtp("");
        setError(message);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep("email");
    setError("");
    setMsg("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={modalStyles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ width: "100%" }}
        >
          <View style={modalStyles.sheet}>
            {/* Header */}
            <View style={modalStyles.header}>
              <Text style={modalStyles.title}>
                {step === "email"
                  ? "Forgot Password"
                  : step === "otp"
                    ? "Verify OTP"
                    : step === "password"
                      ? "Reset Password"
                      : "All Done!"}
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                style={modalStyles.closeBtn}
              >
                <Ionicons name="close" size={22} color="#555" />
              </TouchableOpacity>
            </View>

            {/* Step indicator */}
            <View style={modalStyles.steps}>
              {STEPS.map((s, i) => (
                <View key={s} style={modalStyles.stepRow}>
                  <View
                    style={[
                      modalStyles.stepDot,
                      i <= stepIndex && modalStyles.stepDotActive,
                    ]}
                  >
                    {i < stepIndex ? (
                      <Ionicons name="checkmark" size={12} color="#fff" />
                    ) : (
                      <Text style={modalStyles.stepDotText}>{i + 1}</Text>
                    )}
                  </View>
                  {i < STEPS.length - 1 && (
                    <View
                      style={[
                        modalStyles.stepLine,
                        i < stepIndex && modalStyles.stepLineActive,
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>

            {/* ── Step 1: Email ── */}
            {step === "email" && (
              <>
                <Text style={modalStyles.subtitle}>
                  Enter your email and we'll send you a one-time password.
                </Text>

                {/* ── NEW: method toggle goes here ── */}
                <View style={modalStyles.methodToggle}>
                  <TouchableOpacity
                    onPress={() => setFpMethod("email")}
                    style={[
                      modalStyles.methodBtn,
                      fpMethod === "email" && modalStyles.methodBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        modalStyles.methodBtnText,
                        fpMethod === "email" && modalStyles.methodBtnTextActive,
                      ]}
                    >
                      Email
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setFpMethod("sms")}
                    style={[
                      modalStyles.methodBtn,
                      fpMethod === "sms" && modalStyles.methodBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        modalStyles.methodBtnText,
                        fpMethod === "sms" && modalStyles.methodBtnTextActive,
                      ]}
                    >
                      SMS
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* ── existing / conditional input goes here ── */}
                {fpMethod === "email" ? (
                  <View
                    style={[modalStyles.inputWrap, modalStyles.inputWrapLocked]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color="#aaa"
                      style={modalStyles.inputIcon}
                    />
                    <TextInput
                      value={fpEmail}
                      editable={false}
                      style={[modalStyles.input, modalStyles.inputLocked]}
                    />
                    <Ionicons
                      name="lock-closed"
                      size={14}
                      color="#bbb"
                      style={{ marginLeft: 6 }}
                    />
                  </View>
                ) : (
                  <View
                    style={[modalStyles.inputWrap, modalStyles.inputWrapLocked]}
                  >
                    <Ionicons
                      name="call-outline"
                      size={18}
                      color="#aaa"
                      style={modalStyles.inputIcon}
                    />
                    <TextInput
                      value={fpPhone}
                      editable={false}
                      style={[modalStyles.input, modalStyles.inputLocked]}
                    />
                    <Ionicons
                      name="lock-closed"
                      size={14}
                      color="#bbb"
                      style={{ marginLeft: 6 }}
                    />
                  </View>
                )}

                {!!error && <Text style={modalStyles.error}>{error}</Text>}
                {!!msg && <Text style={modalStyles.success}>{msg}</Text>}

                <TouchableOpacity
                  style={[modalStyles.btn, loading && modalStyles.btnDisabled]}
                  onPress={sendOtp}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={modalStyles.btnText}>Send OTP</Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 2: OTP ── */}
            {step === "otp" && (
              <>
                <Text style={modalStyles.subtitle}>
                  Enter the OTP sent to{" "}
                  <Text
                    style={{
                      color: COLORS.greenDeep,
                      fontFamily: "PlusJakartaSans_700Bold",
                    }}
                  >
                    {fpMethod === "sms" ? fpPhone : fpEmail}
                  </Text>
                  .
                </Text>

                {!!msg && <Text style={modalStyles.success}>{msg}</Text>}

                <View style={modalStyles.otpInputWrap}>
                  <TextInput
                    value={fpOtp}
                    onChangeText={(v) => {
                      const cleaned = v.replace(/\D/g, "");
                      setFpOtp(cleaned.slice(0, 6));
                      setError("");
                    }}
                    editable={!loading && !isFpLocked}
                    keyboardType="number-pad"
                    maxLength={6}
                    style={modalStyles.otpInput}
                    placeholder="• • • • • •"
                    placeholderTextColor="#8AAD96"
                  />
                </View>

                {!!error && <Text style={modalStyles.error}>{error}</Text>}

                <TouchableOpacity
                  style={[
                    modalStyles.btn,
                    (loading || isFpLocked) && modalStyles.btnDisabled,
                  ]}
                  onPress={verifyOtp}
                  disabled={loading || isFpLocked}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={modalStyles.btnText}>
                      {isFpLocked
                        ? `Locked (${formatFpRemaining(fpLockRemainingMs)})`
                        : "Verify OTP"}
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={modalStyles.resendWrap}
                  onPress={sendOtp}
                  disabled={loading || isFpLocked}
                >
                  <Text style={modalStyles.resendText}>
                    Didn't receive it?{" "}
                  </Text>
                  <Text style={modalStyles.resendLink}>Resend OTP</Text>
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 3: New Password ── */}
            {step === "password" && (
              <>
                <Text style={modalStyles.subtitle}>
                  OTP verified. Now set your new password.
                </Text>

                {/* New Password */}
                <View style={modalStyles.inputWrap}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#aaa"
                    style={modalStyles.inputIcon}
                  />
                  <TextInput
                    placeholder="New password"
                    placeholderTextColor="#bbb"
                    value={fpNewPassword}
                    onChangeText={(v) => {
                      setFpNewPassword(v);
                      setError("");
                    }}
                    secureTextEntry={!showNew}
                    style={[modalStyles.input, { flex: 1 }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowNew(!showNew)}
                    style={modalStyles.eyeBtn}
                  >
                    <Ionicons
                      name={showNew ? "eye-off" : "eye"}
                      size={18}
                      color="#aaa"
                    />
                  </TouchableOpacity>
                </View>

                {/* Password strength checklist — shown only while typing */}
                {fpNewPassword.length > 0 && (
                  <View style={modalStyles.checklistWrap}>
                    {[
                      { key: "minLength", label: "At least 8 characters" },
                      {
                        key: "hasUpperCase",
                        label: "One uppercase letter (A-Z)",
                      },
                      {
                        key: "hasLowerCase",
                        label: "One lowercase letter (a-z)",
                      },
                      { key: "hasNumber", label: "One number (0-9)" },
                      {
                        key: "hasSpecialChar",
                        label: "One special character (!@#$…)",
                      },
                    ].map(({ key, label }) => (
                      <View key={key} style={modalStyles.checkRow}>
                        <Ionicons
                          name={
                            pwChecks[key]
                              ? "checkmark-circle"
                              : "ellipse-outline"
                          }
                          size={14}
                          color={pwChecks[key] ? COLORS.greenDeep : "#bbb"}
                          style={{ marginRight: 6 }}
                        />
                        <Text
                          style={[
                            modalStyles.checkLabel,
                            pwChecks[key] && modalStyles.checkLabelPassed,
                          ]}
                        >
                          {label}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Confirm Password */}
                <View style={modalStyles.inputWrap}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#aaa"
                    style={modalStyles.inputIcon}
                  />
                  <TextInput
                    placeholder="Confirm new password"
                    placeholderTextColor="#bbb"
                    value={fpConfirmPassword}
                    onChangeText={(v) => {
                      setFpConfirmPassword(v);
                      setError("");
                    }}
                    secureTextEntry={!showConfirm}
                    style={[modalStyles.input, { flex: 1 }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirm(!showConfirm)}
                    style={modalStyles.eyeBtn}
                  >
                    <Ionicons
                      name={showConfirm ? "eye-off" : "eye"}
                      size={18}
                      color="#aaa"
                    />
                  </TouchableOpacity>
                </View>

                {!!error && <Text style={modalStyles.error}>{error}</Text>}

                <TouchableOpacity
                  style={[modalStyles.btn, loading && modalStyles.btnDisabled]}
                  onPress={resetPassword}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={modalStyles.btnText}>Reset Password</Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 3: Done ── */}
            {step === "done" && (
              <View style={modalStyles.doneWrap}>
                <View style={modalStyles.doneIcon}>
                  <Ionicons
                    name="checkmark-circle"
                    size={64}
                    color={COLORS.greenDeep}
                  />
                </View>
                <Text style={modalStyles.doneTitle}>Password Reset!</Text>
                <Text style={modalStyles.doneSubtitle}>
                  Your password has been updated. You can now log in with your
                  new password.
                </Text>
                <TouchableOpacity
                  style={modalStyles.btn}
                  onPress={handleClose}
                  activeOpacity={0.85}
                >
                  <Text style={modalStyles.btnText}>Back to Login</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,54,34,0.55)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#222",
  },
  closeBtn: {
    padding: 4,
  },
  // Step indicator
  steps: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#e0e0e0",
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotActive: {
    backgroundColor: COLORS.greenDeep,
  },
  stepDotText: {
    fontSize: 11,
    color: "#fff",
    fontFamily: "PlusJakartaSans_700Bold",
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: "#e0e0e0",
    marginHorizontal: 4,
  },
  stepLineActive: {
    backgroundColor: COLORS.greenDeep,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#666",
    marginBottom: 18,
    lineHeight: 19,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    backgroundColor: "#fafafa",
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#222",
  },
  otpInputWrap: {
    width: "100%",
    backgroundColor: "#E8F5E9",
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: "#D1EEDD",
    marginBottom: 14,
  },
  otpInput: {
    width: "100%",
    paddingVertical: 13,
    paddingHorizontal: 16,
    fontFamily: "PlusJakartaSans_700Bold",
    textAlign: "center",
    letterSpacing: 12,
    fontSize: 20,
    color: "#3b6119",
  },
  eyeBtn: {
    paddingLeft: 8,
  },
  btn: {
    width: "100%",
    backgroundColor: COLORS.greenDeep,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  btnText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "PlusJakartaSans_700Bold",
  },
  error: {
    fontSize: 12,
    color: COLORS.error,
    marginBottom: 10,
    textAlign: "center",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  success: {
    fontSize: 12,
    color: COLORS.greenDeep,
    marginBottom: 10,
    textAlign: "center",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  checklistWrap: {
    backgroundColor: "#f7fdf3",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0f0d0",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    gap: 6,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkLabel: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#bbb",
  },
  checkLabelPassed: {
    color: COLORS.greenDeep,
  },
  inputWrapLocked: {
    backgroundColor: "#f0f0f0",
    borderColor: "#e0e0e0",
  },
  methodToggle: {
    flexDirection: "row",
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#e6e6e6",
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  methodBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  methodBtnActive: {
    backgroundColor: COLORS.greenDeep,
  },
  methodBtnText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#999",
  },
  methodBtnTextActive: {
    color: "#fff",
  },
  inputLocked: {
    color: "#888",
  },
  resendWrap: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 14,
  },
  resendText: {
    fontSize: 12,
    color: "#888",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  resendLink: {
    fontSize: 12,
    color: COLORS.greenDeep,
    fontFamily: "PlusJakartaSans_700Bold",
  },
  // Done state
  doneWrap: {
    alignItems: "center",
    paddingVertical: 10,
  },
  doneIcon: {
    marginBottom: 12,
  },
  doneTitle: {
    fontSize: 20,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#222",
    marginBottom: 8,
  },
  doneSubtitle: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 19,
  },
  cardTopRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  cardBackBtn: {
    padding: 4,
  },
});

// ─── Login Screen ─────────────────────────────────────────────────────────────

export default function LoginScreen({ navigation }) {
  const [forgotVisible, setForgotVisible] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  if (fontError) {
    console.log("FONT LOAD ERROR:", fontError);
  }
  const [lockUntil, setLockUntil] = useState(0);
  const [lockRemainingMs, setLockRemainingMs] = useState(0);

  /* ---------------------------------------------------
     SPLASH SCREEN (logo intro) — presentation only
  --------------------------------------------------- */
  const [showSplash, setShowSplash] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashLogoScale = useRef(new Animated.Value(0.72)).current;
  const splashLogoOpacity = useRef(new Animated.Value(0)).current;
  const splashGlow = useRef(new Animated.Value(0)).current;

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslate = useRef(new Animated.Value(22)).current;
  const logoBadgeScale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(splashGlow, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(splashGlow, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    ).start();

    Animated.sequence([
      Animated.parallel([
        Animated.timing(splashLogoOpacity, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(splashLogoScale, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.back(1.15)),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(220),
      Animated.parallel([
        Animated.timing(splashOpacity, {
          toValue: 0,
          duration: 280,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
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
      ]),
    ]).start(() => setShowSplash(false));
  }, []);

  const splashGlowScale = splashGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const splashGlowOpacity = splashGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.65],
  });

  const formatRemaining = (ms) => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const loadLockState = async () => {
    try {
      const [failsStr, untilStr, levelStr] = await Promise.all([
        AsyncStorage.getItem(LS_FAILS),
        AsyncStorage.getItem(LS_LOCK_UNTIL),
        AsyncStorage.getItem(LS_LOCK_LEVEL),
      ]);
      const until = Number(untilStr || "0");
      setLockUntil(until);
      if (failsStr == null) await AsyncStorage.setItem(LS_FAILS, "0");
      if (levelStr == null) await AsyncStorage.setItem(LS_LOCK_LEVEL, "0");
    } catch (e) {}
  };

  useEffect(() => {
    loadLockState();
  }, []);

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

  const isLocked = lockUntil && Date.now() < lockUntil;

  const clearLockout = async () => {
    setLockUntil(0);
    setLockRemainingMs(0);
    await Promise.all([
      AsyncStorage.setItem(LS_FAILS, "0"),
      AsyncStorage.setItem(LS_LOCK_UNTIL, "0"),
      AsyncStorage.setItem(LS_LOCK_LEVEL, "0"),
    ]);
  };

  const applyFailedAttempt = async () => {
    const fails = Number((await AsyncStorage.getItem(LS_FAILS)) || "0") + 1;
    if (fails < MAX_FAILS_BEFORE_LOCK) {
      await AsyncStorage.setItem(LS_FAILS, String(fails));
      setAuthError(
        `Invalid credentials. ${MAX_FAILS_BEFORE_LOCK - fails} attempt(s) left.`,
      );
      return;
    }
    const prevLevel = Number(
      (await AsyncStorage.getItem(LS_LOCK_LEVEL)) || "0",
    );
    const newLevel = prevLevel + 1;
    const lockMinutes =
      BASE_LOCK_MINUTES + (newLevel - 1) * LOCK_INCREMENT_MINUTES;
    const until = Date.now() + lockMinutes * 60 * 1000;
    await Promise.all([
      AsyncStorage.setItem(LS_FAILS, "0"),
      AsyncStorage.setItem(LS_LOCK_LEVEL, String(newLevel)),
      AsyncStorage.setItem(LS_LOCK_UNTIL, String(until)),
    ]);
    setLockUntil(until);
    setAuthError(`Too many attempts. Locked for ${lockMinutes} minutes.`);
  };

  const validateEmail = (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!value) return "Email is required";
    if (!emailRegex.test(value)) return "Enter a valid email address";
    return "";
  };

  useEffect(() => {
    if (authError || Object.keys(errors).length > 0) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [errors, authError]);

  const login = async () => {
    if (isLocked) {
      setAuthError(`Locked. Try again in ${formatRemaining(lockRemainingMs)}.`);
      return;
    }

    let newErrors = {};
    setAuthError("");
    setErrors({});

    if (!email && !password) {
      newErrors.general = "Please fill out the fields";
      setAuthError("Please fill out the fields");
    } else {
      if (!email) newErrors.email = "Email is required";
      if (!password) newErrors.password = "Password is required";
      // Validate email format only at submit time (not while typing)
      if (email && !newErrors.email) {
        const emailFormatError = validateEmail(email);
        if (emailFormatError) newErrors.email = emailFormatError;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiFetch("/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      console.log("🔥 LOGIN RESPONSE:", {
        success: data?.success,
        skipOtp: data?.skipOtp,
        hasMobileSession: !!data?.mobileSession,
        mobileSession: data?.mobileSession ? "RECEIVED" : "MISSING",
        user: data?.user,
      });

      if (data?.mobileSession) {
        await saveMobileSession(data.mobileSession);
      }

      if (data.success === true) {
        const uid = String(
          data.user?.id ??
            data.user?.userId ??
            data.user?.user_id ??
            data.userId ??
            data.id,
        );

        if (!uid || uid === "undefined" || uid === "null") {
          throw new Error("Login did not return a userId.");
        }

        // Fire independent writes together instead of one-by-one — same result, faster.
        await Promise.all([
          clearLockout(),
          AsyncStorage.setItem(
            "@user",
            JSON.stringify({
              id: data.user?.id,
              name: data.user?.name,
              email: data.user?.email || email,
              role: data.user?.role,
              branch: data.user?.branch,
              brand: data.user?.brand,
            }),
          ),
          setItem("userId", uid),
          setItem("userEmail", data.user?.email || email),
        ]);

        const loginEmail = String(data.user?.email || email).toLowerCase();
        const firstTime = await isFirstTimeOnDevice(loginEmail);
        const trusted = !firstTime && (await isOtpTrusted(loginEmail));

        console.log("🔐 OTP TRUST CHECK:", {
          email: loginEmail,
          firstTime,
          trusted,
          backendSkipOtp: data.skipOtp,
          hasMobileSession: !!data.mobileSession,
        });

        // Backend already created a session.
        // No OTP is required.
        if (data.skipOtp === true) {
          if (!data.mobileSession) {
            throw new Error("Mobile session was not created.");
          }

          await markDeviceSeen(loginEmail);
          navigation.replace("Main");
          return;
        }

        // Backend wants OTP, but this device is still inside
        // the user's 30-day "Remember me" period.
        if (trusted) {
          // IMPORTANT:
          // We still need a real server-side mobile session.
          // Since /login did not create one when skipOtp === false,
          // ask the backend for a trusted-device session here.
          const trustedData = await apiFetch("/mobile/trusted-login", {
            method: "POST",
            body: JSON.stringify({
              email: loginEmail,
            }),
          });

          if (!trustedData?.mobileSession) {
            throw new Error("Trusted mobile session was not created.");
          }

          await saveMobileSession(trustedData.mobileSession);
          await markDeviceSeen(loginEmail);

          navigation.replace("Main");
          return;
        }

        // Not remembered/trusted → OTP normally.
        await setItem("otpEmail", loginEmail);

        await apiFetch("/send-otp-after-login", {
          method: "POST",
          body: JSON.stringify({
            email: loginEmail,
          }),
        });

        navigation.navigate("Otp", {
          email: loginEmail,
          firstTime,
        });

        return;
      }

      await applyFailedAttempt();
    } catch (err) {
      if (err?.status === 401) {
        await applyFailedAttempt();
        return;
      }
      setAuthError(err.message || "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* ── Forgot Password Modal ── */}
      <ForgotPasswordModal
        visible={forgotVisible}
        onClose={() => setForgotVisible(false)}
        prefillEmail={email}
      />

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
              <View style={styles.cardTopRow}>
                <TouchableOpacity
                  onPress={() => navigation.navigate("Splash")}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.cardBackBtn}
                >
                  <Ionicons
                    name="arrow-back"
                    size={20}
                    color={COLORS.greenDeep}
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>
                Log in to manage your franchise
              </Text>

              {!!authError && (
                <Animated.View
                  style={[styles.errorBanner, { opacity: fadeAnim }]}
                >
                  <Ionicons
                    name="alert-circle"
                    size={15}
                    color={COLORS.error}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.error}>{authError}</Text>
                </Animated.View>
              )}

              <View style={styles.inputWrap}>
                <View
                  style={[
                    styles.inputBox,
                    emailFocused && styles.inputBoxFocused,
                    !!errors.email && styles.inputBoxError,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={emailFocused ? COLORS.green700 : "#9a9a9a"}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    placeholder="Email"
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={(v) => {
                      setEmail(v);
                      setAuthError("");
                      // Clear the field error while typing — re-validated on submit/blur
                      if (errors.email)
                        setErrors((prev) => ({ ...prev, email: "" }));
                    }}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => {
                      setEmailFocused(false);
                      if (email) {
                        setErrors((prev) => ({
                          ...prev,
                          email: validateEmail(email),
                        }));
                      }
                    }}
                    style={styles.input}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
                {!!errors.email && (
                  <Text style={styles.fieldError}>{errors.email}</Text>
                )}
              </View>

              <View style={styles.inputWrap}>
                <View
                  style={[
                    styles.inputBox,
                    passwordFocused && styles.inputBoxFocused,
                    !!errors.password && styles.inputBoxError,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={passwordFocused ? COLORS.green700 : "#9a9a9a"}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    placeholder="Password"
                    placeholderTextColor="#999"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={(v) => {
                      setPassword(v);
                      setAuthError("");
                      if (errors.password)
                        setErrors((prev) => ({ ...prev, password: "" }));
                    }}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => {
                      setPasswordFocused(false);
                      if (!password) {
                        setErrors((prev) => ({
                          ...prev,
                          password: "Password is required",
                        }));
                      }
                    }}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeIcon}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off" : "eye"}
                      size={20}
                      color="#9a9a9a"
                    />
                  </TouchableOpacity>
                </View>
                {!!errors.password && (
                  <Text style={styles.fieldError}>{errors.password}</Text>
                )}
              </View>

              {/* ── Forgot Password trigger ── opens modal, pre-fills email */}
              <TouchableOpacity
                style={styles.forgotWrap}
                onPress={() => setForgotVisible(true)}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, isSubmitting && styles.buttonDisabled]}
                onPress={login}
                disabled={isSubmitting}
                activeOpacity={0.88}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>LOG IN</Text>
                )}
              </TouchableOpacity>

              <View style={styles.applyWrap}>
                <Text style={styles.applyText}>Don't have an account?</Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate("FranchiseForm")}
                >
                  <Text style={styles.applyLink}>Apply here</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ImageBackground>

      {/* ── Splash / logo intro overlay ── */}
      {showSplash && (
        <Animated.View
          pointerEvents="none"
          style={[styles.splashOverlay, { opacity: splashOpacity }]}
        >
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.cream }]}
          />
          <Animated.View
            style={[
              styles.splashGlow,
              {
                opacity: splashGlowOpacity,
                transform: [{ scale: splashGlowScale }],
              },
            ]}
          />
          <Animated.Image
            source={require("../assets/franchisync-final.png")}
            resizeMode="contain"
            style={[
              styles.splashLogo,
              {
                opacity: splashLogoOpacity,
                transform: [{ scale: splashLogoScale }],
              },
            ]}
          />
        </Animated.View>
      )}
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
    marginBottom: 22,
  },
  inputWrap: { width: "100%", marginBottom: 12 },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: COLORS.fieldBorder,
    backgroundColor: COLORS.fieldBg,
    paddingHorizontal: 14,
  },
  inputBoxFocused: {
    borderColor: COLORS.fieldBorderFocus,
    backgroundColor: "#ffffff",
  },
  inputBoxError: {
    borderColor: COLORS.error,
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1,
    height: "100%",
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: "#222",
  },
  eyeIcon: { paddingHorizontal: 6 },
  forgotWrap: { alignItems: "flex-end", marginBottom: 14 },
  forgotText: {
    fontSize: 12,
    color: COLORS.green700,
    fontFamily: "PlusJakartaSans_700Bold",
  },
  button: {
    width: "100%",
    backgroundColor: COLORS.greenDeep,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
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
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(198,40,40,0.08)",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 14,
  },
  error: {
    flex: 1,
    fontSize: 12,
    color: COLORS.error,
    textAlign: "center",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  fieldError: {
    fontSize: 11,
    color: COLORS.error,
    marginTop: 5,
    marginLeft: 4,
    textAlign: "center",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  applyWrap: { flexDirection: "row", justifyContent: "center", marginTop: 20 },
  applyText: {
    fontSize: 12,
    color: "#7c8b7c",
    fontFamily: "PlusJakartaSans_400Regular",
  },
  applyLink: {
    fontSize: 12,
    color: COLORS.green700,
    fontFamily: "PlusJakartaSans_700Bold",
    marginLeft: 4,
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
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
  /* -------------------------------------------------------
     SPLASH OVERLAY
  ------------------------------------------------------- */
  splashOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
  },
  splashGlow: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(80,152,32,0.14)",
  },
  splashLogo: {
    width: 150,
    height: 150,
  },
});
