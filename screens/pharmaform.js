import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  StyleSheet,
  Platform,
  Alert,
  KeyboardAvoidingView,
  FlatList,
  Pressable,
  Dimensions,
  SafeAreaView,
  StatusBar,
  Image,
} from "react-native";

import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

const { width: SCREEN_W } = Dimensions.get("window");

// ─── THEME ────────────────────────────────────────────────────────────────────
const C = {
  primary:    "#ea580c",
  primaryLt:  "#fb923c",
  primaryBg:  "#fff3e0",
  primaryBdr: "#fed7aa",
  green:      "#2e7d32",
  greenLt:    "#e8f5e9",
  greenBdr:   "#a5d6a7",
  error:      "#d32f2f",
  errorBg:    "#fdecea",
  text:       "#1a1a1a",
  textMid:    "#374151",
  textLight:  "#6B7280",
  textFaint:  "#9CA3AF",
  bg:         "#fffbf7",
  white:      "#ffffff",
  border:     "#e5e7eb",
  secBg:      "#fff7ed",
  secBdr:     "#fed7aa",
  warn:       "#e65100",
  warnBg:     "#fff8e1",
  warnBdr:    "#ffe082",
};

// ─── AUDIT TRAIL ──────────────────────────────────────────────────────────────
const auditLog = (() => {
  const logs = [];
  let sessionId = `IP-SES-${Date.now()}`;
  return {
    record: (action, data = {}) => {
      const entry = {
        id: `AUDIT-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        sessionId,
        action,
        data,
      };
      logs.push(entry);
      console.info("[IPHARMA AUDIT]", entry);
      return entry;
    },
    getAll: () => [...logs],
  };
})();

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const MARITAL_OPTIONS = ["Single", "Married", "Widowed", "Separated"];
const SUFFIXES        = ["", "Jr.", "Sr.", "II", "III", "IV", "V", "MD", "PhD", "Esq."];
const VALID_ID_TYPES  = [
  "Philippine Passport", "SSS ID", "GSIS ID", "PhilHealth ID",
  "Pag-IBIG ID", "Driver's License", "PRC ID", "Voter's ID",
  "National ID (PhilSys)", "Senior Citizen ID", "PWD ID", "UMID",
];
const DEGREE_TYPES = [
  "Elementary", "High School", "Senior High School", "Vocational/Technical",
  "Bachelor's Degree", "Master's Degree", "Doctorate", "Others",
];

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://192.168.1.8:5001";
const PSGC = `${API_URL}/api/psgc`;

const fetchJson = async (url, options) => {
  const res = await fetch(url, options);
  const text = await res.text();

  if (!res.ok) {
    console.log("API failed:", url, res.status, text.slice(0, 300));
    throw new Error(`Request failed ${res.status}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    console.log("Non-JSON response:", url, text.slice(0, 300));
    throw new Error("Server returned non-JSON response");
  }
};

const sortByName = (items) =>
  Array.isArray(items) ? [...items].sort((a, b) => a.name.localeCompare(b.name)) : [];

const capitalize = (v) =>
  typeof v === "string" ? v.replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : v;

const today  = new Date().toISOString().split("T")[0];
const maxDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().split("T")[0]; })();

// ─── SMALL HELPERS ────────────────────────────────────────────────────────────
function Badge({ children, color = C.primary, bg = C.primaryBg }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" }}>
      <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{children}</Text>
    </View>
  );
}

function SectionHeader({ icon, title }) {
  return (
    <View style={styles.secHeader}>
      <View style={styles.secIconWrap}>
        <Text style={{ fontSize: 16 }}>{icon}</Text>
      </View>
      <Text style={styles.secTitle}>{title}</Text>
    </View>
  );
}

function FieldLabel({ label, required }) {
  return (
    <Text style={styles.fieldLabel}>
      {label}
      {required && <Text style={{ color: C.error }}> *</Text>}
    </Text>
  );
}

function ErrorText({ error }) {
  if (!error) return null;
  return <Text style={styles.errorText}>⚠ {error}</Text>;
}

// ─── STYLED TEXT INPUT ────────────────────────────────────────────────────────
function AppInput({ name, value, onChangeText, onBlur, placeholder, keyboardType, multiline, error, editable = true, style: extraStyle, maxLength, secureTextEntry }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      style={[
        styles.input,
        multiline && { height: 90, textAlignVertical: "top" },
        error   && { borderColor: C.error },
        focused && { borderColor: C.primary, backgroundColor: C.white },
        !editable && { backgroundColor: "#f5f5f5", color: "#888" },
        extraStyle,
      ]}
      value={value}
      onChangeText={onChangeText}
      onBlur={() => { setFocused(false); onBlur && onBlur(); }}
      onFocus={() => setFocused(true)}
      placeholder={placeholder}
      placeholderTextColor={C.textFaint}
      keyboardType={keyboardType}
      multiline={multiline}
      editable={editable}
      maxLength={maxLength}
      secureTextEntry={secureTextEntry}
      autoCapitalize="none"
      autoCorrect={false}
    />
  );
}

// ─── DROPDOWN PICKER MODAL ────────────────────────────────────────────────────
function DropdownPicker({ value, placeholder, options, onSelect, error, disabled }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.input, styles.dropdownTrigger, error && { borderColor: C.error }, disabled && { opacity: 0.5 }]}
        activeOpacity={0.8}
      >
        <Text style={{ color: value ? C.text : C.textFaint, fontSize: 14, flex: 1 }} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Text style={{ color: C.primary, fontSize: 16 }}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.dropOverlay} onPress={() => setOpen(false)}>
          <View style={styles.dropSheet}>
            <View style={styles.dropHandle} />
            <Text style={styles.dropTitle}>{placeholder}</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {options.map((opt) => (
                <TouchableOpacity
                  key={opt || "__none__"}
                  style={[styles.dropItem, opt === value && styles.dropItemActive]}
                  onPress={() => { onSelect(opt); setOpen(false); }}
                >
                <Text
                  style={[
                    styles.dropItemText,
                    !opt && { color: C.textFaint },
                    opt === value && { color: C.primary, fontWeight: "700" },
                  ]}
                >
                  {opt || placeholder}
                </Text>
                  {opt === value && <Text style={{ color: C.primary }}>✓</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={[styles.btn, styles.btnOutline, { margin: 16 }]} onPress={() => setOpen(false)}>
              <Text style={[styles.btnText, { color: C.primary }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

// ─── DATE PICKER (simple text for RN — swap with @react-native-community/datetimepicker) ──
function DateField({ value, onChange, placeholder, error, minDate, maxDate }) {
  // Renders as a plain text input expecting YYYY-MM-DD.
  // Replace with DateTimePicker component as needed.
  return (
    <AppInput
      value={value}
      onChangeText={(t) => {
        // allow typing YYYY-MM-DD
        const cleaned = t.replace(/[^0-9-]/g, "");
        onChange(cleaned);
      }}
      placeholder={placeholder || "YYYY-MM-DD"}
      keyboardType="numbers-and-punctuation"
      error={error}
      maxLength={10}
    />
  );
}

// ─── ALERT / CONFIRM MODAL ────────────────────────────────────────────────────
function AlertModal({ open, type, message, onClose, onConfirm }) {
  const isOk = type === "success";
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.alertBox}>
          <View style={[styles.alertIcon, { backgroundColor: isOk ? C.greenLt : C.errorBg }]}>
            <Text style={{ fontSize: 32 }}>{isOk ? "✅" : "❌"}</Text>
          </View>
          <Text style={styles.alertMsg}>{message}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {onConfirm ? (
              <>
                <TouchableOpacity style={[styles.btn, styles.btnOutline, { flex: 1 }]} onPress={onClose}>
                  <Text style={[styles.btnText, { color: C.primary }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, styles.btnSolid, { flex: 1 }]} onPress={onConfirm}>
                  <Text style={styles.btnText}>Confirm</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity style={[styles.btn, styles.btnSolid, { flex: 1 }]} onPress={onClose}>
                <Text style={styles.btnText}>OK</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const fileToBase64 = async (file) => {
  try {
    const response = await fetch(file.uri);
    const blob = await response.blob();

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

// ─── TERMS MODAL ──────────────────────────────────────────────────────────────
function TermsModal({ open, onClose }) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.alertBox, { width: "95%", maxHeight: "85%", padding: 24 }]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <Text style={{ fontWeight: "800", fontSize: 17, color: C.primary }}>Terms & Conditions</Text>
            <TouchableOpacity onPress={onClose}><Text style={{ fontSize: 20, color: C.textLight }}>✕</Text></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }}>
            {[
              ["1. APPLICATION PROCESS", "By submitting this iPharma Mart Franchise Application Form, you acknowledge this is an expression of interest only and does not constitute a binding agreement."],
              ["2. DATA PRIVACY (RA 10173)", "All personal data collected is governed by the Data Privacy Act of 2012. Your information will be used solely for evaluating your franchise application."],
              ["3. NON-TRANSFERABILITY", "The franchise application and, if approved, the franchise agreement are personal to the applicant and strictly non-transferable."],
              ["4. ID VALIDATION", "You consent to OCR technology verifying your government-issued ID. Data extracted will be used solely for identity verification."],
              ["5. AUDIT TRAIL", "All actions performed during this application are logged with timestamps and session identifiers as part of our tamper-evident digital audit trail."],
              ["6. OTP VERIFICATION", "A One-Time Password will be sent to your registered mobile number. Standard SMS rates may apply."],
              ["7. NO GUARANTEE", "Submission does not guarantee approval. iFranchise reserves the right to approve or reject any application at its sole discretion."],
              ["8. GOVERNING LAW", "This application shall be governed by the laws of the Republic of the Philippines."],
            ].map(([title, body]) => (
              <View key={title} style={{ marginBottom: 14 }}>
                <Text style={{ fontWeight: "700", fontSize: 13, color: C.textMid, marginBottom: 4 }}>{title}</Text>
                <Text style={{ fontSize: 13, color: C.textMid, lineHeight: 20 }}>{body}</Text>
              </View>
            ))}
            <Text style={{ fontSize: 11, color: C.textLight, marginTop: 8 }}>Last updated: January 2025</Text>
          </ScrollView>
          <TouchableOpacity style={[styles.btn, styles.btnSolid, { marginTop: 16 }]} onPress={onClose}>
            <Text style={styles.btnText}>I Have Read the Terms</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── OTP MODAL ────────────────────────────────────────────────────────────────
function OtpModal({ open, mobile, onVerify, onClose, maxAttempts = 3, expectedOtp, onResend }) {
  const [otp, setOtp]         = useState(["","","","","",""]);
  const [attempts, setAttempts] = useState(0);
  const [error, setError]     = useState("");
  const [sending, setSending]  = useState(false);
  const [countdown, setCdown]  = useState(60);
  const [canResend, setCanResend] = useState(false);
  const refs = useRef([]);

  useEffect(() => {
    if (!open) return;
    setOtp(["","","","","",""]); setAttempts(0); setError(""); setCdown(60); setCanResend(false);
    auditLog.record("OTP_SENT", { mobile });
  }, [open]);

  useEffect(() => {
    if (!open || canResend) return;
    const t = setInterval(() => setCdown(c => {
      if (c <= 1) { clearInterval(t); setCanResend(true); return 0; }
      return c - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [open, canResend]);

  const handleInput = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp]; next[i] = val; setOtp(next);
    if (val && i < 5) refs.current[i + 1]?.focus();
  };

  const verify = () => {
    const code = otp.join("");
    if (code.length < 6) { setError("Please enter the complete 6-digit OTP."); return; }
    auditLog.record("OTP_ATTEMPT", { attempt: attempts + 1 });
    if (code === expectedOtp) { auditLog.record("OTP_VERIFIED"); onVerify(true); }
    else {
      const n = attempts + 1; setAttempts(n);
      auditLog.record("OTP_FAILED", { attempt: n });
      if (n >= maxAttempts) { setError(`Maximum ${maxAttempts} attempts reached.`); setCanResend(true); }
      else { setError(`Incorrect OTP. ${maxAttempts - n} attempt(s) remaining.`); }
      setOtp(["","","","","",""]); refs.current[0]?.focus();
    }
  };

  const resend = async () => {
    setOtp(["","","","","",""]); setAttempts(0); setError(""); setCdown(60); setCanResend(false);
    setSending(true);
    auditLog.record("OTP_RESENT", { mobile });
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    try {
      await fetch(`${API_URL}/api/send-otp`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, otp: newOtp }),
      });
    } finally { setSending(false); }
    onResend(newOtp);
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.alertBox, { width: "90%" }]}>
          <View style={[styles.alertIcon, { backgroundColor: "#fff3e0" }]}>
            <Text style={{ fontSize: 32 }}>📱</Text>
          </View>
          <Text style={{ fontWeight: "800", fontSize: 18, color: C.text, marginBottom: 6 }}>OTP Verification</Text>
          <Text style={{ fontSize: 13, color: C.textLight, textAlign: "center", marginBottom: 20, lineHeight: 20 }}>
            A 6-digit code was sent to{"\n"}
            <Text style={{ fontWeight: "700", color: C.text }}>
              {mobile?.replace(/(\d{4})(\d{3})(\d{4})/, "$1-$2-$3")}
            </Text>
          </Text>

          {/* OTP boxes */}
          <View style={{ flexDirection: "row", gap: 8, justifyContent: "center", marginBottom: 16 }}>
            {otp.map((d, i) => (
              <TextInput
                key={i}
                ref={el => refs.current[i] = el}
                value={d}
                onChangeText={v => handleInput(i, v)}
                keyboardType="number-pad"
                maxLength={1}
                style={{
                  width: 44, height: 54, textAlign: "center", fontSize: 22, fontWeight: "700",
                  borderRadius: 10, borderWidth: 2,
                  borderColor: error ? C.error : C.primaryBdr,
                  backgroundColor: "#fffbf7", color: C.text,
                }}
              />
            ))}
          </View>

          {!!error && <Text style={[styles.errorText, { textAlign: "center", marginBottom: 12 }]}>{error}</Text>}

          <TouchableOpacity style={[styles.btn, styles.btnSolid, { marginBottom: 12 }]} onPress={verify}>
            <Text style={styles.btnText}>Verify OTP</Text>
          </TouchableOpacity>

          <Text style={{ fontSize: 12, color: C.textFaint, textAlign: "center" }}>
            {canResend ? (
              <Text onPress={resend} style={{ color: C.primary, fontWeight: "700" }}>
                {sending ? "Resending…" : "Resend OTP"}
              </Text>
            ) : (
              <>Resend in <Text style={{ color: C.primary, fontWeight: "700" }}>{countdown}s</Text></>
            )}
          </Text>

          <TouchableOpacity style={{ position: "absolute", top: 14, right: 14 }} onPress={onClose}>
            <Text style={{ fontSize: 20, color: C.textLight }}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── ID VERIFICATION MODAL ────────────────────────────────────────────────────
// Simplified for React Native — uses image picker instead of webcam.
// Webcam (expo-camera) selfie capture is included as a note below.
function IdScannerModal({ open, onComplete, onClose }) {
  const [step,       setStep]       = useState("type");
  const [idType,     setIdType]     = useState("");
  const [frontImg,   setFrontImg]   = useState(null);
  const [backImg,    setBackImg]    = useState(null);
  const [faceImg,    setFaceImg]    = useState(null);
  const [ocrResult,  setOcrResult]  = useState(null);
  const [idValid,    setIdValid]    = useState(null);
  const [isEditing,  setIsEditing]  = useState(false);
  const [editedOcr,  setEditedOcr]  = useState({});
  const [processing, setProcessing] = useState(false);

  const STEPS       = ["type", "front", "back", "face", "result"];
  const STEP_LABELS = ["Select ID", "Front", "Back", "Face", "Result"];
  const stepIdx     = STEPS.indexOf(step);

  useEffect(() => {
    if (!open) {
      setStep("type"); setIdType(""); setFrontImg(null); setBackImg(null); setFaceImg(null);
      setOcrResult(null); setIdValid(null); setIsEditing(false); setEditedOcr({}); setProcessing(false);
    }
  }, [open]);

const pickImage = async (side) => {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    base64: true,
    quality: 0.9,
  });

  if (!result.canceled && result.assets?.[0]) {
    const base64 = `data:image/jpeg;base64,${result.assets[0].base64}`;

    if (side === "front") setFrontImg(base64);
    if (side === "back") setBackImg(base64);
    if (side === "face") setFaceImg(base64);

    auditLog.record("ID_IMAGE_UPLOADED", { side, idType });
  }
};

const takeSelfie = async () => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== "granted") return;

  const result = await ImagePicker.launchCameraAsync({
    cameraType: ImagePicker.CameraType.front,
    base64: true,
    quality: 0.9,
  });

  if (!result.canceled && result.assets?.[0]) {
    setFaceImg(`data:image/jpeg;base64,${result.assets[0].base64}`);
    auditLog.record("SELFIE_CAPTURED", { idType });
  }
};

  const runVerification = async () => {
    setStep("result"); setProcessing(true);
    auditLog.record("OCR_STARTED", { idType });
    try {
      const verifyRes = await fetch(`${API_URL}/api/verify-id`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frontImage: frontImg, backImage: backImg, idType }),
      });
      if (!verifyRes.ok) throw new Error(`Server error ${verifyRes.status}`);
      const verifyResult = await verifyRes.json();

      if (!verifyResult.success || !verifyResult.data?.isValid) {
        setOcrResult({ reason: verifyResult?.data?.reason || verifyResult?.error || "ID verification failed." });
        setIdValid(false); setProcessing(false); return;
      }

      const data = verifyResult.data || {};
      const faceRes = await fetch(`${API_URL}/api/face-match`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceImage: faceImg, idImage: frontImg }),
      });
      const faceResult = await faceRes.json();

      if (!faceResult.success || !faceResult.matched) {
        setOcrResult({ ...data, isValid: false, reason: faceResult.reason || "Face does not match the ID photo." });
        setIdValid(false); setProcessing(false); return;
      }

      const merged = { ...data, faceScore: faceResult.score };
      setOcrResult(merged);
      setEditedOcr({
        lastName:   (merged.lastName   || "").toUpperCase(),
        firstName:  (merged.firstName  || "").toUpperCase(),
        middleName: (merged.middleName || "").toUpperCase(),
        dob:        merged.dob        || "",
        idNumber:   (merged.idNumber   || "").toUpperCase(),
        expiryDate: merged.expiryDate || "",
      });
      setIsEditing(true); setIdValid(true);
      auditLog.record("OCR_COMPLETED", { idType });
    } catch (err) {
      setOcrResult({ reason: "Something went wrong. Please try again." });
      setIdValid(false);
      auditLog.record("OCR_ERROR", { error: err.message });
    }
    setProcessing(false);
  };

  const confirmAndFill = () => {
    auditLog.record("ID_DATA_ACCEPTED", { idType, ocrResult });
    const formatDob = (raw) => {
      if (!raw) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) { const [dd,mm,yyyy] = raw.split("/"); return `${yyyy}-${mm}-${dd}`; }
      return raw;
    };
    const merged = { ...ocrResult, ...editedOcr };
    const { address, ...rest } = merged;
    onComplete({ ocrResult: { ...rest, dob: formatDob(merged.dob) }, idType, idValid, frontImg, backImg, faceImg });
    onClose();
  };

  if (!open) return null;

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        {/* Header */}
        <View style={styles.scanHeader}>
          <View style={styles.scanHeaderIcon}><Text style={{ fontSize: 18 }}>🛡️</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800", fontSize: 16, color: C.text }}>ID Verification</Text>
            <Text style={{ fontSize: 11, color: C.textLight }}>Powered by ID Analyzer</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <Text style={{ fontSize: 22, color: C.textLight }}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Progress */}
        <View style={{ flexDirection: "row", gap: 4, paddingHorizontal: 20, marginBottom: 8 }}>
          {STEP_LABELS.map((label, i) => (
            <View key={label} style={{ flex: 1, height: 4, borderRadius: 99, backgroundColor: i <= stepIdx ? C.primary : C.border }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", paddingHorizontal: 20, marginBottom: 16 }}>
          {STEP_LABELS.map((label, i) => (
            <Text key={label} style={{ flex: 1, fontSize: 9, color: i <= stepIdx ? C.primary : C.textFaint, fontWeight: "600", textAlign: "center" }}>{label}</Text>
          ))}
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>

          {/* ── Select ID ── */}
          {step === "type" && (
            <View>
              <Text style={{ fontWeight: "700", fontSize: 14, color: C.textMid, marginBottom: 14 }}>Select your Government-Issued ID:</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {VALID_ID_TYPES.map(t => (
                  <TouchableOpacity key={t} onPress={() => setIdType(t)}
                    style={{
                      paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10,
                      borderWidth: idType === t ? 2 : 1.5,
                      borderColor: idType === t ? C.primary : C.border,
                      backgroundColor: idType === t ? C.primaryBg : "#fafafa",
                      minWidth: "45%", flex: 1,
                    }}>
                    <Text style={{ fontSize: 12, fontWeight: "600", color: idType === t ? C.primary : C.textMid }}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity disabled={!idType} onPress={() => setStep("front")}
                style={[styles.btn, styles.btnSolid, { marginTop: 20, opacity: idType ? 1 : 0.5 }]}>
                <Text style={styles.btnText}>Continue — Scan Front Side →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Front ── */}
          {step === "front" && (
            <View>
              <Text style={{ fontWeight: "700", fontSize: 14, color: C.textMid, marginBottom: 6 }}>
                Scan <Text style={{ color: C.primary }}>FRONT</Text> side of your {idType}
              </Text>
              <Text style={{ fontSize: 12, color: C.textLight, marginBottom: 14, lineHeight: 18 }}>
                Ensure good lighting. All text must be clearly visible.
              </Text>
              <TouchableOpacity onPress={() => pickImage("front")}
                style={[styles.uploadBox, frontImg && { borderColor: C.green, backgroundColor: C.greenLt }]}>
                {frontImg
                  ? <><Text style={{ fontSize: 32 }}>✅</Text><Text style={{ fontWeight: "700", color: C.green, marginTop: 8 }}>Front Image Uploaded</Text></>
                  : <><Text style={{ fontSize: 36 }}>📷</Text><Text style={{ fontWeight: "600", color: C.textMid, marginTop: 8 }}>Tap to upload front image</Text><Text style={{ fontSize: 11, color: C.textFaint, marginTop: 4 }}>JPG, PNG, PDF</Text></>}
              </TouchableOpacity>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                <TouchableOpacity style={[styles.btn, styles.btnOutline, { paddingHorizontal: 20 }]} onPress={() => setStep("type")}>
                  <Text style={[styles.btnText, { color: C.primary }]}>← Back</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={!frontImg} onPress={() => setStep("back")}
                  style={[styles.btn, styles.btnSolid, { flex: 1, opacity: frontImg ? 1 : 0.5 }]}>
                  <Text style={styles.btnText}>Next: Back Side →</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Back ── */}
          {step === "back" && (
            <View>
              <Text style={{ fontWeight: "700", fontSize: 14, color: C.textMid, marginBottom: 6 }}>
                Scan <Text style={{ color: C.primary }}>BACK</Text> side of your {idType}
              </Text>
              <Text style={{ fontSize: 12, color: C.textLight, marginBottom: 14 }}>Upload the back of your ID. This helps verify authenticity.</Text>
              <TouchableOpacity onPress={() => pickImage("back")}
                style={[styles.uploadBox, backImg && { borderColor: C.green, backgroundColor: C.greenLt }]}>
                {backImg
                  ? <><Text style={{ fontSize: 32 }}>✅</Text><Text style={{ fontWeight: "700", color: C.green, marginTop: 8 }}>Back Image Uploaded</Text></>
                  : <><Text style={{ fontSize: 36 }}>📷</Text><Text style={{ fontWeight: "600", color: C.textMid, marginTop: 8 }}>Tap to upload back image</Text></>}
              </TouchableOpacity>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                <TouchableOpacity style={[styles.btn, styles.btnOutline, { paddingHorizontal: 20 }]} onPress={() => setStep("front")}>
                  <Text style={[styles.btnText, { color: C.primary }]}>← Back</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={!backImg} onPress={() => setStep("face")}
                  style={[styles.btn, styles.btnSolid, { flex: 1, opacity: backImg ? 1 : 0.5 }]}>
                  <Text style={styles.btnText}>Next: Face Scan →</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Face ── */}
          {step === "face" && (
            <View>
              <Text style={{ fontWeight: "700", fontSize: 15, color: C.text, marginBottom: 4 }}>Face Verification</Text>
              <Text style={{ fontSize: 12, color: C.textLight, lineHeight: 18, marginBottom: 16 }}>
                Take a clear selfie. Ensure good lighting and face the camera directly.
              </Text>

              {/* Selfie area */}
<View style={styles.faceBox}>
  {faceImg ? (
    <Image
      source={{ uri: faceImg }}
      style={{
        width: "100%",
        height: "100%",
        borderRadius: 16,
        transform: [{ scaleX: -1 }],
      }}
      resizeMode="cover"
    />
  ) : (
    <>
      <Text style={{ fontSize: 48 }}>🙂</Text>
      <Text style={{ color: C.textFaint, marginTop: 10, fontSize: 13 }}>
        No selfie yet
      </Text>
    </>
  )}
</View>

              <View style={{ backgroundColor: "#f0fdf4", borderRadius: 10, padding: 12, marginBottom: 14, flexDirection: "row", gap: 8 }}>
                <Text style={{ fontSize: 14 }}>ℹ️</Text>
                <Text style={{ fontSize: 11, color: C.textMid, lineHeight: 17, flex: 1 }}>
                  <Text style={{ fontWeight: "700" }}>Tips:</Text> Face forward, remove glasses if possible, ensure even lighting with no harsh shadows.
                </Text>
              </View>

              <TouchableOpacity onPress={takeSelfie}
                style={[styles.btn, faceImg ? styles.btnOutline : styles.btnSolid, { marginBottom: 12 }]}>
                <Text style={[styles.btnText, faceImg && { color: C.primary }]}>
                  {faceImg ? "📷 Retake Selfie" : "📷 Take Selfie / Upload"}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity style={[styles.btn, styles.btnOutline, { paddingHorizontal: 20 }]} onPress={() => setStep("back")}>
                  <Text style={[styles.btnText, { color: C.primary }]}>← Back</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={!faceImg} onPress={runVerification}
                  style={[styles.btn, styles.btnSolid, { flex: 1, opacity: faceImg ? 1 : 0.5 }]}>
                  <Text style={styles.btnText}>🛡️ Verify ID</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Result ── */}
          {step === "result" && (
            <View>
              {processing ? (
                <View style={{ alignItems: "center", paddingVertical: 48 }}>
                  <ActivityIndicator size="large" color={C.primary} />
                  <Text style={{ fontWeight: "700", fontSize: 16, color: C.primary, marginTop: 20 }}>Verifying ID…</Text>
                  <Text style={{ color: C.textLight, fontSize: 13, marginTop: 6 }}>Analyzing your document. Please wait.</Text>
                </View>
              ) : (
                <>
                  <View style={[styles.resultBanner, idValid ? styles.resultOk : styles.resultFail]}>
                    <Text style={{ fontSize: 24 }}>{idValid ? "✅" : "❌"}</Text>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ fontWeight: "700", fontSize: 14, color: idValid ? C.primary : "#b71c1c" }}>
                        {idValid ? "ID Validated Successfully" : "ID Validation Failed"}
                      </Text>
                      <Text style={{ fontSize: 12, color: idValid ? C.textLight : "#c62828", marginTop: 2 }}>
                        {idValid
                          ? `Confidence: ${(ocrResult?.confidence * 100 || 0).toFixed(0)}%`
                          : "Please upload a valid, clear government ID."}
                      </Text>
                    </View>
                  </View>

                  {idValid && (
                    <>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <Text style={{ fontWeight: "700", fontSize: 13, color: C.textMid }}>Extracted Information:</Text>
                        <TouchableOpacity onPress={() => setIsEditing(e => !e)} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Text style={{ fontSize: 12 }}>✏️</Text>
                          <Text style={{ fontSize: 12, fontWeight: "700", color: isEditing ? C.primary : C.textLight }}>{isEditing ? "Done" : "Edit"}</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ backgroundColor: "#f9fdf9", borderWidth: 1.5, borderColor: C.greenBdr, borderRadius: 10, padding: 12, marginBottom: 14 }}>
                        {[["Last Name", "lastName"], ["First Name", "firstName"], ["Middle Name", "middleName"],
                          ["Date of Birth", "dob"], ["ID Number", "idNumber"], ["Expiry Date", "expiryDate"]].map(([label, field]) => (
                          <View key={label} style={{ flexDirection: "row", gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", alignItems: "center" }}>
                            <Text style={{ color: C.textLight, fontSize: 12, width: 100, flexShrink: 0 }}>{label}</Text>
                            {isEditing ? (
                              <TextInput
                                value={editedOcr[field] || ""}
                                onChangeText={v => setEditedOcr(p => ({ ...p, [field]: v.toUpperCase() }))}
                                style={{ flex: 1, borderWidth: 1.5, borderColor: C.greenBdr, borderRadius: 8, padding: 6, fontSize: 13, color: C.text }}
                                autoCapitalize="characters"
                              />
                            ) : (
                              <Text style={{ fontWeight: "700", fontSize: 13, color: C.text, flex: 1 }}>
                                {editedOcr[field] || ocrResult?.[field] || "—"}
                              </Text>
                            )}
                          </View>
                        ))}
                      </View>

                      <View style={{ backgroundColor: C.warnBg, borderWidth: 1, borderColor: C.warnBdr, borderRadius: 8, padding: 12, marginBottom: 16, flexDirection: "row", gap: 8 }}>
                        <Text style={{ fontSize: 14 }}>🔒</Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#c62828", flex: 1, lineHeight: 17 }}>
                          The name registered in this application is NON-TRANSFERABLE and must match the approved franchisee's legal identity.
                        </Text>
                      </View>

                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <TouchableOpacity style={[styles.btn, styles.btnOutline, { paddingHorizontal: 16 }]} onPress={() => setStep("type")}>
                          <Text style={[styles.btnText, { color: C.primary }]}>Rescan</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.btn, styles.btnSolid, { flex: 1 }]} onPress={confirmAndFill}>
                          <Text style={styles.btnText}>Use This Data →</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  )}

                  {!idValid && ocrResult && (
                    <>
                      <View style={{ backgroundColor: C.errorBg, borderRadius: 8, padding: 12, marginBottom: 14 }}>
                        <Text style={{ fontSize: 13, color: C.error, fontWeight: "600" }}>Reason: {ocrResult.reason}</Text>
                      </View>
                      <TouchableOpacity style={[styles.btn, styles.btnSolid]} onPress={() => setStep("type")}>
                        <Text style={styles.btnText}>Try Again with a Valid ID</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── EDUCATION RECORD CARD ────────────────────────────────────────────────────
function EducCard({ educ, index, onUpdate, onRemove }) {
  return (
    <View style={styles.educCard}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <Badge>Record #{index + 1}</Badge>
        <TouchableOpacity onPress={onRemove} style={{ padding: 6 }}>
          <Text style={{ fontSize: 16, color: C.textFaint }}>🗑️</Text>
        </TouchableOpacity>
      </View>
      <FieldLabel label="Degree / Level" required />
      <DropdownPicker value={educ.degree} placeholder="Select degree" options={DEGREE_TYPES} onSelect={v => onUpdate("degree", v)} />
      <FieldLabel label="Year Graduated" />
      <AppInput value={educ.yearGrad} onChangeText={v => onUpdate("yearGrad", v)} placeholder="e.g. 2010" keyboardType="number-pad" maxLength={4} />
      <FieldLabel label="School / University" />
      <AppInput value={educ.school} onChangeText={v => onUpdate("school", capitalize(v))} placeholder="Name of School or University" />
      <FieldLabel label="Course / Program" />
      <AppInput value={educ.course} onChangeText={v => onUpdate("course", capitalize(v))} placeholder="e.g. BS Pharmacy" />
    </View>
  );
}

// ─── PROGRESS BAR ─────────────────────────────────────────────────────────────
function ProgressBar({ progress, page }) {
  const pageLabels = ["Personal", "Business", "Done"];
  return (
    <View style={styles.progressWrap}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        {pageLabels.map((label, i) => (
          <Text key={label} style={{ fontSize: 11, fontWeight: "700", color: page >= i + 1 ? C.green : C.textFaint }}>
            {i + 1}. {label}
          </Text>
        ))}
        <Text style={{ fontSize: 11, fontWeight: "700", color: C.green }}>{progress}%</Text>
      </View>
      <View style={{ height: 8, backgroundColor: C.border, borderRadius: 999, overflow: "hidden" }}>
        <View style={{ height: "100%", width: `${progress}%`, backgroundColor: C.primary, borderRadius: 999 }} />
      </View>
    </View>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function IPharmaForm({ navigation }) {
  const [page, setPage] = useState(1);
  const [maritalStatus, setMaritalStatus] = useState("");
  const [suffix, setSuffix] = useState("");
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");

  // Modals
  const [alert,        setAlertState]  = useState({ open: false, type: "", message: "", onConfirm: null });
  const [showTerms,    setShowTerms]   = useState(false);
  const [showOtp,      setShowOtp]     = useState(false);
  const [showIdScan,   setShowIdScan]  = useState(false);
  const showAlert = (type, message, onConfirm = null) => setAlertState({ open: true, type, message, onConfirm });
  const closeAlert = () => setAlertState(p => ({ ...p, open: false, onConfirm: null }));

  // ID & docs
  const [idVerified,     setIdVerified]     = useState(false);
  const [idData,         setIdData]         = useState(null);
  const [letterOfIntent, setLetterOfIntent] = useState(null);

  // Consents
  const [termsAccepted,   setTermsAccepted]   = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Address
  const [addrRegion,   setAddrRegion]   = useState("");
  const [addrProvince, setAddrProvince] = useState("");
  const [addrCity,     setAddrCity]     = useState("");
  const [addrBarangay, setAddrBarangay] = useState("");
  const [addrStreet,   setAddrStreet]   = useState("");
  const [regions,    setRegions]    = useState([]);
  const [provinces,  setProvinces]  = useState([]);
  const [cities,     setCities]     = useState([]);
  const [barangays,  setBarangays]  = useState([]);
  const [loadingAddr, setLoadingAddr] = useState({ regions: false, provinces: false, cities: false, barangays: false });

  // Education
  const [educList, setEducList] = useState([]);

  const [form, setForm] = useState({
    date: today, lastName: "", firstName: "", middleInitial: "",
    mobile: "", altMobile: "", telephone: "", email: "",
    dob: "", spouseName: "", spouseOccupation: "", spouseDob: "",
    dependents: "", tin: "", involvement: "", equity: "", investment: "",
    fundSource: "", otherBusiness: "", location: "", familyDepend: "",
    marketArea: "", startDate: "", dateSigned: today,
  });

  const capFields = ["lastName","firstName","spouseName","spouseOccupation","marketArea","fundSource"];

  const handleChange = (name, value) => {
    let v = value;
    if (name === "mobile" || name === "altMobile") v = v.replace(/\D/g, "").slice(0, 11);
    if (name === "telephone") v = v.replace(/[^0-9()\-\s]/g, "").slice(0, 15);
    if (["equity","investment","dependents"].includes(name)) v = v.replace(/\D/g, "");
    if (name === "middleInitial") v = v.replace(/[^a-zA-Z]/g, "").slice(0, 1).toUpperCase();
    if (capFields.includes(name)) v = capitalize(v);
    if (["involvement","otherBusiness","familyDepend","location"].includes(name)) v = v.charAt(0).toUpperCase() + v.slice(1);
    setForm(p => ({ ...p, [name]: v }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: "" }));
  };

  const validateField = (name, value) => {
    const optional = ["spouseName","spouseOccupation","spouseDob","dependents","telephone","otherBusiness","date","dateSigned","tin","altMobile","middleInitial"];
    if (optional.includes(name)) {
      if (name === "altMobile" && value && !/^09\d{9}$/.test(value)) return "Valid Philippine number (09**********)";
      return "";
    }
    if (!value) return "This field is required";
    if (name === "email" && !/\S+@\S+\.\S+/.test(value)) return "Invalid email address";
    if (name === "mobile" && !/^09\d{9}$/.test(value)) return "Valid Philippine number (09**********)";
    if (name === "dob") { const age = Math.floor((new Date() - new Date(value)) / (365.25*24*3600*1000)); if (age < 18) return "Must be at least 18 years old"; }
    if (name === "equity" && (Number(value) <= 0 || Number(value) > 100)) return "Enter 1–100";
    if (name === "investment" && Number(value) <= 0) return "Must be greater than 0";
    if (name === "startDate") { const sel = new Date(value); sel.setHours(0,0,0,0); const tod = new Date(); tod.setHours(0,0,0,0); if (sel < tod) return "Start date cannot be in the past"; }
    return "";
  };

  const handleBlur = (name) => {
    const err = validateField(name, form[name]);
    setErrors(p => ({ ...p, [name]: err }));
  };

  // PSGC fetch
 useEffect(() => {
  const loadRegions = async () => {
    setLoadingAddr(p => ({ ...p, regions: true }));
    try {
      const d = await fetchJson(`${PSGC}/regions`);
      setRegions(sortByName(d));
    } catch (e) {
      console.error("Regions API error:", e);
      setRegions([]);
    } finally {
      setLoadingAddr(p => ({ ...p, regions: false }));
    }
  };

  loadRegions();
}, []);

useEffect(() => {
  const loadProvinceOrCities = async () => {
    if (!addrRegion) {
      setProvinces([]);
      setCities([]);
      setBarangays([]);
      return;
    }

    setLoadingAddr(p => ({ ...p, provinces: true }));
    setAddrProvince("");
    setAddrCity("");
    setAddrBarangay("");
    setCities([]);
    setBarangays([]);

    try {
      const provinceList = await fetchJson(`${PSGC}/regions/${addrRegion}/provinces`);

      if (Array.isArray(provinceList) && provinceList.length > 0) {
        setProvinces(sortByName(provinceList));
      } else {
        const cityList = await fetchJson(`${PSGC}/regions/${addrRegion}/cities-municipalities`);
        setProvinces([]);
        setCities(sortByName(cityList));
      }
    } catch (e) {
      console.error("Province/Cities API error:", e);
      setProvinces([]);
      setCities([]);
    } finally {
      setLoadingAddr(p => ({ ...p, provinces: false }));
    }
  };

  loadProvinceOrCities();
}, [addrRegion]);

useEffect(() => {
  const loadCities = async () => {
    if (!addrProvince) {
      setCities([]);
      setBarangays([]);
      return;
    }

    setLoadingAddr(p => ({ ...p, cities: true }));
    setAddrCity("");
    setAddrBarangay("");
    setBarangays([]);

    try {
      const d = await fetchJson(`${PSGC}/provinces/${addrProvince}/cities-municipalities`);
      setCities(sortByName(d));
    } catch (e) {
      console.error("Cities API error:", e);
      setCities([]);
    } finally {
      setLoadingAddr(p => ({ ...p, cities: false }));
    }
  };

  loadCities();
}, [addrProvince]);

useEffect(() => {
  const loadBarangays = async () => {
    if (!addrCity) {
      setBarangays([]);
      return;
    }

    setLoadingAddr(p => ({ ...p, barangays: true }));
    setAddrBarangay("");

    try {
      const d = await fetchJson(`${PSGC}/cities-municipalities/${addrCity}/barangays`);
      setBarangays(sortByName(d));
    } catch (e) {
      console.error("Barangays API error:", e);
      setBarangays([]);
    } finally {
      setLoadingAddr(p => ({ ...p, barangays: false }));
    }
  };

  loadBarangays();
}, [addrCity]);

  const getName = (list, code) => list.find(i => i.code === code)?.name || "";
  const fullAddress = [addrStreet, getName(barangays, addrBarangay), getName(cities, addrCity), getName(provinces, addrProvince), getName(regions, addrRegion)].filter(Boolean).join(", ");

  // Progress calculation
  useEffect(() => {
    const fields = ["lastName","firstName","mobile","email","dob","involvement","equity","investment","fundSource","location","familyDepend","marketArea","startDate"];
    let total = fields.length + 5;
    let filled = fields.filter(f => form[f]).length;
    if (maritalStatus) filled++;
    if (addrRegion && addrCity && addrStreet) filled++;
    if (idVerified) filled++;
    if (letterOfIntent) filled++;
    if (termsAccepted && consentAccepted) filled++;
    setProgress(Math.round((filled / total) * 100));
  }, [form, maritalStatus, addrRegion, addrCity, addrStreet, idVerified, letterOfIntent, termsAccepted, consentAccepted]);

  const showSpouse = maritalStatus === "Married" || maritalStatus === "Widowed";

  const handleIdComplete = ({ ocrResult, idType, idValid, frontImg }) => {
    if (!idValid) { showAlert("error", ocrResult?.reason || "ID validation failed."); return; }
    setIdVerified(true);
    setIdData({ ocrResult, idType, idValid, frontImg });
    auditLog.record("ID_AUTOFILL", { idType });
    setForm(p => ({
      ...p,
      lastName:      ocrResult.lastName   ? capitalize(ocrResult.lastName)  : p.lastName,
      firstName:     ocrResult.firstName  ? capitalize(ocrResult.firstName) : p.firstName,
      middleInitial: ocrResult.middleName ? ocrResult.middleName.charAt(0).toUpperCase() : p.middleInitial,
      dob:           ocrResult.dob        || p.dob,
    }));
    showAlert("success", "ID verified! Fields have been auto-filled. Please review and complete remaining fields.");
  };

  // Validation
  const validatePage = (fields, extras = []) => {
    const e = {};
    fields.forEach(k => { const err = validateField(k, form[k]); if (err) e[k] = err; });
    if (extras.includes("maritalStatus") && !maritalStatus) e.maritalStatus = "Please select marital status";
    if (extras.includes("addrRegion")   && !addrRegion)    e.addrRegion    = "Please select a region";
    if (extras.includes("addrProvince") && provinces.length > 0 && !addrProvince) e.addrProvince = "Please select a province";
    if (extras.includes("addrCity")     && !addrCity)      e.addrCity      = "Please select a city/municipality";
    if (extras.includes("addrBarangay") && !addrBarangay)  e.addrBarangay  = "Please select a barangay";
    if (extras.includes("addrStreet")   && !addrStreet)    e.addrStreet    = "Please enter a street address";
    if (extras.includes("idVerified")   && !idVerified)    e.idVerified    = "Please complete ID verification";
    if (extras.includes("letterOfIntent") && !letterOfIntent) e.letterOfIntent = "Please upload your Letter of Intent";
    if (extras.includes("terms")        && !termsAccepted)  e.terms         = "You must accept the Terms and Conditions";
    if (extras.includes("consent")      && !consentAccepted) e.consent      = "You must give your data privacy consent";
    setErrors(p => ({ ...p, ...e }));
    return Object.keys(e).length === 0;
  };

  const p1Fields = ["lastName","firstName","mobile","email","dob"];
  const p1Extras = ["maritalStatus","addrRegion","addrProvince","addrCity","addrBarangay","addrStreet","idVerified"];
  const p2Fields = ["involvement","equity","investment","fundSource","location"];
  const p3Fields = ["familyDepend","marketArea","startDate"];
  const p3Extras = ["letterOfIntent","terms","consent"];

  const checkDuplicate = async (email, mobile) => {
    auditLog.record("DUPLICATE_CHECK", { email, mobile });
    try {
      const res  = await fetch(`${API_URL}/check-duplicate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, mobile }) });
      const data = await res.json();
      return data.exists;
    } catch { return false; }
  };

  const pickLetterOfIntent = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: "application/pdf",
  });

  if (!result.canceled && result.assets?.[0]) {
    setLetterOfIntent(result.assets[0]);
    setErrors(p => ({ ...p, letterOfIntent: "" }));
    auditLog.record("LOI_UPLOADED", {
      fileName: result.assets[0].name,
      size: result.assets[0].size,
    });
  }
};

  const handleFinalSubmit = async () => {
    if (!validatePage(p3Fields, p3Extras)) {
      showAlert("error", "Please fill in all required fields and complete all verification steps.");
      return;
    }
    setLoading(true);
    const isDuplicate = await checkDuplicate(form.email, form.mobile);
    if (isDuplicate) {
      auditLog.record("DUPLICATE_DETECTED", { email: form.email, mobile: form.mobile });
      showAlert("error", "An application with this email or mobile number already exists.");
      setLoading(false); return;
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(otp);
    try {
      await fetch(`${API_URL}/api/send-otp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile: form.mobile, otp }) });
    } finally { setLoading(false); }
    setShowOtp(true);
  };

  const handleOtpVerified = async (success) => {
    setShowOtp(false);
    if (!success) { showAlert("error", "OTP verification failed. Please try again."); return; }
    auditLog.record("APPLICATION_SUBMIT_ATTEMPT", { email: form.email });
    setLoading(true);

    const fullName = [form.firstName, form.middleInitial ? form.middleInitial + "." : "", form.lastName, suffix].filter(Boolean).join(" ");
    let loiBase64 = null;
if (letterOfIntent) {
  loiBase64 = await fileToBase64(letterOfIntent);
}
    
    const payload = {
      name: fullName, suffix, maritalStatus,
      email: form.email, phone: form.mobile, altPhone: form.altMobile || null,
      telephone: form.telephone, dob: form.dob, address: fullAddress,
      spouseName: form.spouseName, spouseOccupation: form.spouseOccupation, spouseDob: form.spouseDob,
      dependents: form.dependents, tin: form.tin,
      education: educList,
      involvement: form.involvement, equity: form.equity, investment: form.investment,
      fundSource: form.fundSource, otherBusiness: form.otherBusiness, location: form.location,
      familyDepend: form.familyDepend, marketArea: form.marketArea, startDate: form.startDate,
      idType:         idData?.idType   || null,
      letterOfIntent: loiBase64,
      idImage:        idData?.frontImg || null,
      dateSigned: form.dateSigned,
      auditTrail: auditLog.getAll(),
    };

    try {
      const res  = await fetch(`${API_URL}/ipharma-applications`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) { showAlert("error", `Server error: ${res.status}`); setLoading(false); return; }
      if (data.success) {
        auditLog.record("APPLICATION_SUBMITTED", { success: true, applicationId: data.id });
        showAlert("success", "iPharma Mart Application submitted successfully! We will review your application and contact you soon.", () => {
          closeAlert();
navigation?.reset?.({
  index: 0,
  routes: [{ name: "LoginScreen" }],
});
        });
      } else { showAlert("error", data.error || "Failed to submit. Please try again."); }
    } catch {
      showAlert("error", "Failed to submit. Please check your connection and try again.");
    }
    setLoading(false);
  };

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor={C.white} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>

        {/* Modals */}
        <AlertModal {...alert} onClose={closeAlert} onConfirm={alert.onConfirm} />
        <TermsModal open={showTerms} onClose={() => setShowTerms(false)} />
        <OtpModal open={showOtp} mobile={form.mobile} onVerify={handleOtpVerified} onClose={() => setShowOtp(false)} expectedOtp={generatedOtp} onResend={setGeneratedOtp} />
        <IdScannerModal open={showIdScan} onComplete={handleIdComplete} onClose={() => setShowIdScan(false)} />

        {/* Loading overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={{ marginTop: 14, fontWeight: "700", fontSize: 15, color: C.primary }}>Loading…</Text>
            </View>
          </View>
        )}

        {/* Nav / Header */}
        <View style={styles.navBar}>
          {navigation && (
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={{ fontSize: 18, color: C.green }}>‹</Text>
              <Text style={{ color: C.green, fontWeight: "700", fontSize: 13 }}>Back</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1, marginHorizontal: 16 }}>
            <ProgressBar progress={progress} page={page} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 18, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo text (replace with <Image> using your logo asset) */}
          <View style={{ alignItems: "center", marginBottom: 18 }}>
            <View style={{ backgroundColor: C.primary, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 10, marginBottom: 4 }}>
              <Text style={{ color: C.white, fontSize: 22, fontWeight: "900", letterSpacing: 1 }}>iPharma</Text>
            </View>
            <Text style={{ fontSize: 13, color: C.textLight, fontWeight: "600" }}>Mart Franchise Application</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.pageTitle}>
              {page === 1 ? "Personal Information" : page === 2 ? "Business Interest" : "Declaration & Submit"}
            </Text>
            <Text style={styles.pageSubtitle}>
              {page === 1 ? "Complete your personal & contact details" : page === 2 ? "Tell us about your business plans" : "Final steps to submit your application"}
            </Text>

            {/* ══ PAGE 1 ══ */}
            {page === 1 && (
              <View style={{ gap: 20 }}>

                {/* ID Verification */}
                <View style={styles.sec}>
                  <SectionHeader icon="🪪" title="ID Verification" />
                  {!idVerified ? (
                    <View style={{ alignItems: "center", paddingVertical: 20 }}>
                      <View style={styles.idIconBox}><Text style={{ fontSize: 32 }}>🪪</Text></View>
                      <Text style={{ fontSize: 13, color: C.textMid, fontWeight: "600", marginBottom: 16, marginTop: 10 }}>
                        Please upload a valid government ID
                      </Text>
                      <TouchableOpacity style={[styles.btn, styles.btnSolid]} onPress={() => setShowIdScan(true)}>
                        <Text style={styles.btnText}>📷  Upload & Verify ID</Text>
                      </TouchableOpacity>
                      <ErrorText error={errors.idVerified} />
                    </View>
                  ) : (
                    <View style={styles.verifiedBanner}>
                      <Text style={{ fontSize: 20 }}>✅</Text>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={{ fontWeight: "700", fontSize: 13, color: "#1b5e20" }}>ID Verified — {idData?.idType}</Text>
                        <Text style={{ fontSize: 11, color: C.green, marginTop: 2 }}>Personal details auto-filled from your ID scan.</Text>
                      </View>
                      <TouchableOpacity onPress={() => { setIdVerified(false); setIdData(null); }}>
                        <Text style={{ fontSize: 12, color: C.textFaint }}>Rescan</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                {/* Applicant Info */}
                <View style={styles.sec}>
                  <SectionHeader icon="👤" title="Applicant Information" />

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 2 }}>
                      <FieldLabel label="Last Name" required />
                      <AppInput value={form.lastName} onChangeText={v => handleChange("lastName", v)} onBlur={() => handleBlur("lastName")} placeholder="Dela Cruz" error={errors.lastName} />
                      <ErrorText error={errors.lastName} />
                    </View>
                    <View style={{ flex: 2 }}>
                      <FieldLabel label="First Name" required />
                      <AppInput value={form.firstName} onChangeText={v => handleChange("firstName", v)} onBlur={() => handleBlur("firstName")} placeholder="Juan" error={errors.firstName} />
                      <ErrorText error={errors.firstName} />
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="M.I." />
                      <AppInput value={form.middleInitial} onChangeText={v => handleChange("middleInitial", v)} placeholder="M" maxLength={1} />
                    </View>
                    <View style={{ flex: 2 }}>
                      <FieldLabel label="Suffix" />
                      <DropdownPicker value={suffix} placeholder="—" options={SUFFIXES} onSelect={setSuffix} />
                    </View>
                  </View>

                  <FieldLabel label="Application Date" />
                  <AppInput value={form.date} editable={false} />

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Date of Birth" required />
                      <DateField value={form.dob} onChange={v => { handleChange("dob", v); }} error={errors.dob} placeholder="YYYY-MM-DD" />
                      <ErrorText error={errors.dob} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Marital Status" required />
                      <DropdownPicker value={maritalStatus} placeholder="Select Status" options={MARITAL_OPTIONS} error={errors.maritalStatus}
                        onSelect={v => { setMaritalStatus(v); setErrors(p => ({ ...p, maritalStatus: "" })); }} />
                      <ErrorText error={errors.maritalStatus} />
                    </View>
                  </View>

                  {showSpouse && (
                    <>
                      <FieldLabel label="Spouse's Name" />
                      <AppInput value={form.spouseName} onChangeText={v => handleChange("spouseName", v)} placeholder="Spouse's Full Name" />

                      <FieldLabel label="Spouse's Occupation" />
                      <AppInput value={form.spouseOccupation} onChangeText={v => handleChange("spouseOccupation", v)} placeholder="Current Occupation" />

                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <FieldLabel label="Spouse's DOB" />
                          <DateField value={form.spouseDob} onChange={v => handleChange("spouseDob", v)} placeholder="YYYY-MM-DD" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <FieldLabel label="# of Dependents" />
                          <AppInput value={form.dependents} onChangeText={v => handleChange("dependents", v)} placeholder="0" keyboardType="number-pad" />
                        </View>
                      </View>
                    </>
                  )}
                </View>

                {/* Contact */}
                <View style={styles.sec}>
                  <SectionHeader icon="📱" title="Contact Information" />

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Mobile" required />
                      <AppInput value={form.mobile} onChangeText={v => handleChange("mobile", v)} onBlur={() => handleBlur("mobile")} placeholder="09123456789" keyboardType="phone-pad" error={errors.mobile} />
                      <ErrorText error={errors.mobile} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Alt. Mobile" />
                      <AppInput value={form.altMobile} onChangeText={v => handleChange("altMobile", v)} placeholder="Optional" keyboardType="phone-pad" />
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Telephone" />
                      <AppInput value={form.telephone} onChangeText={v => handleChange("telephone", v)} placeholder="(02) 1234-5678" keyboardType="phone-pad" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Email" required />
                      <AppInput value={form.email} onChangeText={v => handleChange("email", v)} onBlur={() => handleBlur("email")} placeholder="juan@email.com" keyboardType="email-address" error={errors.email} />
                      <ErrorText error={errors.email} />
                    </View>
                  </View>
                </View>

                {/* Address */}
                <View style={styles.sec}>
                  <SectionHeader icon="📍" title="Present Address" />

                  <FieldLabel label="Region" required />
                  <DropdownPicker
                    value={getName(regions, addrRegion)}
                    placeholder={loadingAddr.regions ? "Loading regions…" : "Select Region"}
                    options={regions.map(r => r.name)}
                    error={errors.addrRegion}
                    disabled={loadingAddr.regions}
                    onSelect={name => {
                      const r = regions.find(x => x.name === name);
                      setAddrRegion(r?.code || ""); setErrors(p => ({ ...p, addrRegion: "" }));
                    }}
                  />
                  <ErrorText error={errors.addrRegion} />

                  {provinces.length > 0 && (
                    <>
                      <FieldLabel label="Province" required />
                      <DropdownPicker
                        value={getName(provinces, addrProvince)}
                        placeholder={loadingAddr.provinces ? "Loading…" : "Select Province"}
                        options={provinces.map(p => p.name)}
                        error={errors.addrProvince}
                        disabled={!addrRegion || loadingAddr.provinces}
                        onSelect={name => {
                          const p = provinces.find(x => x.name === name);
                          setAddrProvince(p?.code || ""); setErrors(prev => ({ ...prev, addrProvince: "" }));
                        }}
                      />
                      <ErrorText error={errors.addrProvince} />
                    </>
                  )}

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="City / Municipality" required />
                      <DropdownPicker
                        value={getName(cities, addrCity)}
                        placeholder={loadingAddr.cities ? "Loading…" : "Select City"}
                        options={cities.map(c => c.name)}
                        error={errors.addrCity}
                        disabled={!addrRegion || loadingAddr.cities}
                        onSelect={name => {
                          const c = cities.find(x => x.name === name);
                          setAddrCity(c?.code || ""); setErrors(p => ({ ...p, addrCity: "" }));
                        }}
                      />
                      <ErrorText error={errors.addrCity} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Barangay" required />
                      <DropdownPicker
                        value={getName(barangays, addrBarangay)}
                        placeholder={loadingAddr.barangays ? "Loading…" : "Select Barangay"}
                        options={barangays.map(b => b.name)}
                        error={errors.addrBarangay}
                        disabled={!addrCity || loadingAddr.barangays}
                        onSelect={name => {
                          const b = barangays.find(x => x.name === name);
                          setAddrBarangay(b?.code || name); setErrors(p => ({ ...p, addrBarangay: "" }));
                        }}
                      />
                      <ErrorText error={errors.addrBarangay} />
                    </View>
                  </View>

                  <FieldLabel label="House No. / Street / Subdivision" required />
                  <AppInput
                    value={addrStreet}
                    onChangeText={v => { setAddrStreet(v); setErrors(p => ({ ...p, addrStreet: "" })); }}
                    placeholder="House No., Street, Subdivision"
                    error={errors.addrStreet}
                  />
                  <ErrorText error={errors.addrStreet} />

                  {addrRegion && fullAddress ? (
                    <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.primaryBg, borderRadius: 8, padding: 10, alignItems: "flex-start" }}>
                      <Text style={{ fontSize: 13 }}>📍</Text>
                      <Text style={{ fontSize: 12, color: C.primary, flex: 1, lineHeight: 17 }}>{fullAddress}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Education */}
                <View style={styles.sec}>
                  <SectionHeader icon="📚" title="Educational Background" />
                  {educList.length === 0 && (
                    <Text style={{ fontSize: 12, color: C.textFaint }}>No education records added yet.</Text>
                  )}
                  {educList.map((educ, i) => (
                    <EducCard
                      key={i} educ={educ} index={i}
                      onUpdate={(field, val) => {
                        setEducList(prev => { const n = [...prev]; n[i] = { ...n[i], [field]: val }; return n; });
                      }}
                      onRemove={() => setEducList(prev => prev.filter((_, idx) => idx !== i))}
                    />
                  ))}
                  <TouchableOpacity
                    onPress={() => setEducList(p => [...p, { degree: "", school: "", yearGrad: "", course: "" }])}
                    style={styles.addBtn}
                  >
                    <Text style={{ fontSize: 14 }}>＋</Text>
                    <Text style={{ color: C.primary, fontWeight: "700", fontSize: 13, marginLeft: 6 }}>Add Education Record</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.btn, styles.btnSolid, styles.submitBtn]}
                  onPress={() => { if (validatePage(p1Fields, p1Extras)) { auditLog.record("PAGE_1_COMPLETE"); setPage(2); } }}
                >
                  <Text style={styles.btnText}>Next: Business Interest  →</Text>
                </TouchableOpacity>

              </View>
            )}

            {/* ══ PAGE 2 ══ */}
            {page === 2 && (
              <View style={{ gap: 20 }}>
                <View style={styles.sec}>
                  <SectionHeader icon="💼" title="Business Interest" />

                  <FieldLabel label="Extent of Involvement" required />
                  <AppInput multiline value={form.involvement} onChangeText={v => handleChange("involvement", v)} onBlur={() => handleBlur("involvement")} placeholder="Describe your expected involvement in daily operations" error={errors.involvement} />
                  <ErrorText error={errors.involvement} />

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Equity Owned (%)" required />
                      <AppInput value={form.equity} onChangeText={v => handleChange("equity", v)} onBlur={() => handleBlur("equity")} placeholder="100" keyboardType="number-pad" error={errors.equity} />
                      <ErrorText error={errors.equity} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Cash Investment (₱)" required />
                      <AppInput value={form.investment} onChangeText={v => handleChange("investment", v)} onBlur={() => handleBlur("investment")} placeholder="2000000" keyboardType="number-pad" error={errors.investment} />
                      <ErrorText error={errors.investment} />
                    </View>
                  </View>

                  <FieldLabel label="Source of Funds" required />
                  <AppInput value={form.fundSource} onChangeText={v => handleChange("fundSource", v)} onBlur={() => handleBlur("fundSource")} placeholder="e.g. Personal Savings, Loan" error={errors.fundSource} />
                  <ErrorText error={errors.fundSource} />

                  <FieldLabel label="Other Business Interests" />
                  <AppInput multiline value={form.otherBusiness} onChangeText={v => handleChange("otherBusiness", v)} placeholder="List any other business interests (optional)" />

                  <FieldLabel label="Preferred Franchise Location" required />
                  <AppInput multiline value={form.location} onChangeText={v => handleChange("location", v)} onBlur={() => handleBlur("location")} placeholder="Describe your preferred location (city, area)" error={errors.location} />
                  <ErrorText error={errors.location} />
                </View>

                <View style={{ flexDirection: "row", gap: 12 }}>
                  <TouchableOpacity style={[styles.btn, styles.btnBack]} onPress={() => setPage(1)}>
                    <Text style={styles.btnBackText}>← Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.btnSolid, { flex: 1 }]}
                    onPress={() => { if (validatePage(p2Fields)) { auditLog.record("PAGE_2_COMPLETE"); setPage(3); } }}
                  >
                    <Text style={styles.btnText}>Next: Declaration →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* ══ PAGE 3 ══ */}
            {page === 3 && (
              <View style={{ gap: 20 }}>

                {/* Declaration */}
                <View style={styles.sec}>
                  <SectionHeader icon="📄" title="Declaration" />

                  <FieldLabel label="Family Dependence on Franchise Income" required />
                  <AppInput multiline value={form.familyDepend} onChangeText={v => handleChange("familyDepend", v)} onBlur={() => handleBlur("familyDepend")} placeholder="Will your family depend solely on franchise income? Please explain." error={errors.familyDepend} />
                  <ErrorText error={errors.familyDepend} />

                  <FieldLabel label="Immediate Market Area" required />
                  <AppInput value={form.marketArea} onChangeText={v => handleChange("marketArea", v)} onBlur={() => handleBlur("marketArea")} placeholder="Describe the immediate market area" error={errors.marketArea} />
                  <ErrorText error={errors.marketArea} />

                  <FieldLabel label="Target Start Date" required />
                  <DateField value={form.startDate} onChange={v => { handleChange("startDate", v); handleBlur("startDate"); }} error={errors.startDate} placeholder="YYYY-MM-DD" />
                  <ErrorText error={errors.startDate} />
                </View>

                {/* Documents */}
                <View style={styles.sec}>
                  <SectionHeader icon="📤" title="Required Documents" />

                  <FieldLabel label="Letter of Intent (PDF)" required />
                  <TouchableOpacity
                    onPress={pickLetterOfIntent}
                    style={[styles.uploadBox, letterOfIntent && { borderColor: C.green, backgroundColor: C.greenLt }]}
                  >
                    {letterOfIntent ? (
                      <>
                        <Text style={{ fontSize: 28 }}>✅</Text>
                        <Text style={{ fontWeight: "700", color: C.green, marginTop: 6 }}>{letterOfIntent.name}</Text>
                        <Text style={{ fontSize: 11, color: C.textFaint, marginTop: 2 }}>
                          ({(letterOfIntent.size / 1024).toFixed(1)} KB)
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={{ fontSize: 32 }}>📄</Text>
                        <Text style={{ fontWeight: "600", color: C.textMid, marginTop: 8 }}>Tap to upload Letter of Intent</Text>
                        <Text style={{ fontSize: 11, color: C.textFaint, marginTop: 4 }}>PDF only — max 10MB</Text>
                      </>
                    )}
                  </TouchableOpacity>
                  <ErrorText error={errors.letterOfIntent} />

                  {idVerified && (
                    <View style={styles.verifiedBanner}>
                      <Text style={{ fontSize: 16 }}>✅</Text>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: "#1b5e20", marginLeft: 8 }}>
                        Valid ID attached — {idData?.idType} (from scan)
                      </Text>
                    </View>
                  )}
                </View>

                {/* Terms & Consent */}
                <View style={styles.sec}>
                  <SectionHeader icon="🛡️" title="Terms & Consent" />

                  <TouchableOpacity
                    onPress={() => { setTermsAccepted(v => !v); setErrors(p => ({ ...p, terms: "" })); }}
                    style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
                      {termsAccepted && <Text style={{ color: C.white, fontSize: 12, fontWeight: "700" }}>✓</Text>}
                    </View>
                    <Text style={{ fontSize: 13, color: C.textMid, lineHeight: 20, flex: 1 }}>
                      I have read and agree to the{" "}
                      <Text onPress={() => setShowTerms(true)} style={{ color: C.primary, fontWeight: "700", textDecorationLine: "underline" }}>
                        Terms and Conditions
                      </Text>
                      {" "}of iFranchise Business and Services Corporation.{" "}
                      <Text style={{ color: C.error }}>*</Text>
                    </Text>
                  </TouchableOpacity>
                  <ErrorText error={errors.terms} />

                  <TouchableOpacity
                    onPress={() => { setConsentAccepted(v => !v); setErrors(p => ({ ...p, consent: "" })); }}
                    style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginTop: 10 }}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.checkbox, consentAccepted && styles.checkboxChecked]}>
                      {consentAccepted && <Text style={{ color: C.white, fontSize: 12, fontWeight: "700" }}>✓</Text>}
                    </View>
                    <Text style={{ fontSize: 13, color: C.textMid, lineHeight: 20, flex: 1 }}>
                      I consent to the collection, processing, and use of my personal data in accordance with the{" "}
                      <Text style={{ fontWeight: "700" }}>Data Privacy Act of 2012 (RA 10173)</Text>{" "}
                      for the purpose of evaluating my franchise application.{" "}
                      <Text style={{ color: C.error }}>*</Text>
                    </Text>
                  </TouchableOpacity>
                  <ErrorText error={errors.consent} />

                  <View style={{ backgroundColor: C.warnBg, borderWidth: 1, borderColor: C.warnBdr, borderRadius: 8, padding: 12, flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 4 }}>
                    <Text style={{ fontSize: 14 }}>🔒</Text>
                    <Text style={{ fontSize: 12, color: C.warn, flex: 1, lineHeight: 18 }}>
                      <Text style={{ fontWeight: "700" }}>Non-Transferability Notice:</Text> The franchise registered under this application is strictly personal and non-transferable. The name verified by your government-issued ID will be the sole authorized franchisee.
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 12 }}>
                  <TouchableOpacity style={[styles.btn, styles.btnBack]} onPress={() => setPage(2)}>
                    <Text style={styles.btnBackText}>← Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btn, styles.btnSolid, { flex: 1 }]} onPress={handleFinalSubmit}>
                    <Text style={styles.btnText}>Submit & Verify via OTP →</Text>
                  </TouchableOpacity>
                </View>

                <Text style={{ textAlign: "center", fontSize: 11, color: C.textFaint, lineHeight: 16 }}>
                  By submitting, you agree to our terms. An OTP will be sent to your registered mobile number.
                </Text>
              </View>
            )}

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // Nav
  navBar: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3,
    elevation: 2,
  },
  progressWrap: { flex: 1 },

  // Card
  card: {
    backgroundColor: "rgba(255,255,255,0.97)", borderRadius: 20, padding: 22,
    shadowColor: "#ea580c", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.10, shadowRadius: 16,
    elevation: 4,
  },
  pageTitle:    { fontSize: 20, fontWeight: "800", color: C.green, textAlign: "center", marginBottom: 4 },
  pageSubtitle: { fontSize: 13, color: C.textFaint, textAlign: "center", marginBottom: 20 },

  // Section
  sec: {
    backgroundColor: C.secBg, borderRadius: 14, borderWidth: 1.5,
    borderColor: C.secBdr, padding: 16, gap: 10,
  },
  secHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
  secIconWrap: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: C.primary, alignItems: "center", justifyContent: "center",
  },
  secTitle: { fontSize: 14, fontWeight: "800", color: C.primary },

  // Fields
  fieldLabel: { fontSize: 13, fontWeight: "700", color: C.textMid, marginBottom: 5, marginTop: 2 },
  errorText:  { fontSize: 12, color: C.error, fontWeight: "600", marginTop: 3 },
  input: {
    width: "100%", padding: 13, borderRadius: 12, borderWidth: 1.5,
    borderColor: C.primaryBdr, backgroundColor: C.bg, fontSize: 14, color: C.text,
  },

  // Dropdown
  dropdownTrigger: { flexDirection: "row", alignItems: "center" },
  dropOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  dropSheet: {
    backgroundColor: C.white, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 12, paddingBottom: Platform.OS === "ios" ? 32 : 16,
  },
  dropHandle: { width: 40, height: 4, backgroundColor: C.border, borderRadius: 99, alignSelf: "center", marginBottom: 12 },
  dropTitle:  { fontSize: 14, fontWeight: "700", color: C.textMid, paddingHorizontal: 20, marginBottom: 8 },
  dropItem:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 13, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.border },
  dropItemActive: { backgroundColor: C.primaryBg },
  dropItemText:   { fontSize: 14, color: C.text },

  // Buttons
  btn:       { paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnSolid:  { backgroundColor: C.primary },
  btnOutline:{ backgroundColor: "transparent", borderWidth: 2, borderColor: C.primary },
  btnText:   { color: C.white, fontWeight: "700", fontSize: 14 },
  btnBack:   { backgroundColor: "#6B7280", paddingHorizontal: 20 },
  btnBackText: { color: C.white, fontWeight: "700", fontSize: 14 },
  submitBtn: { marginTop: 4 },

  // Upload box
  uploadBox: {
    borderWidth: 2, borderStyle: "dashed", borderColor: C.primaryBdr, borderRadius: 12,
    padding: 24, alignItems: "center", backgroundColor: C.bg,
  },

  // ID scan header
  scanHeader: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 16, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  scanHeaderIcon: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: C.primary,
    alignItems: "center", justifyContent: "center",
  },

  // Verified banner
  verifiedBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, backgroundColor: C.primaryBg, borderRadius: 10,
    borderWidth: 1.5, borderColor: C.greenBdr,
  },

  // Education card
  educCard: {
    backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border,
    borderRadius: 12, padding: 14, gap: 6,
  },

  // Add button
  addBtn: {
    flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16,
    borderRadius: 10, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.primary,
    backgroundColor: "transparent", justifyContent: "center",
  },

  // ID icon box
  idIconBox: {
    width: 64, height: 64, borderRadius: 18, backgroundColor: C.primaryBg,
    alignItems: "center", justifyContent: "center",
  },

  // Face box
  faceBox: {
    height: 220, borderRadius: 16, backgroundColor: "#0d1117", borderWidth: 2,
    borderColor: C.primary, alignItems: "center", justifyContent: "center", marginBottom: 14,
  },

  // Result
  resultBanner: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 10, borderWidth: 1.5, marginBottom: 14 },
  resultOk:     { backgroundColor: C.primaryBg, borderColor: C.primaryBdr },
  resultFail:   { backgroundColor: C.errorBg,   borderColor: "#ef9a9a" },

  // Overlay / Modal
  overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  alertBox: {
    backgroundColor: C.white, borderRadius: 20, padding: 28,
    width: "88%", shadowColor: "#000", shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18, shadowRadius: 24, elevation: 10,
  },
  alertIcon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 16 },
  alertMsg:  { fontSize: 15, color: C.textMid, textAlign: "center", lineHeight: 22, marginBottom: 22 },

  // Loading
  loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)", zIndex: 9999, alignItems: "center", justifyContent: "center" },
  loadingBox: { backgroundColor: C.white, borderRadius: 20, padding: 36, alignItems: "center", minWidth: 200, shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 8 },

  // Checkbox
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2,
    borderColor: C.primaryBdr, backgroundColor: C.white,
    alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1,
  },
  checkboxChecked: { backgroundColor: C.primary, borderColor: C.primary },
});