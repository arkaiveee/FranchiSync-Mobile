
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Modal, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Image, Dimensions,
  Animated, StatusBar, SafeAreaView, FlatList,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';

const { width: SW, height: SH } = Dimensions.get('window');
export const API = process.env.EXPO_PUBLIC_API_URL || 'https://capstonee-main-pmh8.onrender.com';

const PSGC = `${API}/api/psgc`;

const fetchJson = async (url, options) => {
  const res = await fetch(url, options);
  const text = await res.text();

  if (!res.ok) {
    console.log('API failed:', url, res.status, text.slice(0, 300));
    throw new Error(`Request failed ${res.status}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    console.log('Non-JSON response:', url, text.slice(0, 300));
    throw new Error('Server returned non-JSON response');
  }
};

const sortByName = (items) =>
  Array.isArray(items) ? [...items].sort((a, b) => a.name.localeCompare(b.name)) : [];

// ─── Constants ────────────────────────────────────────────────────────────────
const CONCEPTS      = ['Coffee Spot Full Store', 'iPharma Mart', 'Food Caravan', 'iFuel'];
const CIVIL         = ['Single', 'Married', 'Widowed', 'Separated'];
const SUFFIXES      = ['', 'Jr.', 'Sr.', 'II', 'III', 'IV', 'V', 'MD', 'PhD', 'Esq.'];
const PAYMENT_MODES = ['Cash', 'Bank Transfer', 'Cheque'];
const EMPLOYMENT_TYPES = [
  'Full-time Employee', 'Part-time Employee', 'Self-Employed',
  'Business Owner', 'Freelancer', 'Retired', 'Unemployed',
];
const NATIONALITIES  = ['Filipino', 'Others'];
const VALID_ID_TYPES = [
  'Philippine Passport', 'SSS ID', 'GSIS ID', 'PhilHealth ID',
  'Pag-IBIG ID', "Driver's License", 'PRC ID', "Voter's ID",
  'National ID (PhilSys)', 'Senior Citizen ID', 'PWD ID', 'UMID',
];

const capitalize = (v) => v.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const today      = new Date().toISOString().split('T')[0];
const maxDob     = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().split('T')[0]; })();

// ─── Audit Log ────────────────────────────────────────────────────────────────
const auditLogs = [];
const auditLog = {
  record: (action, data = {}) => {
    const entry = { id: `AUDIT-${Date.now()}`, timestamp: new Date().toISOString(), action, data };
    auditLogs.push(entry);
    return entry;
  },
  getAll: () => [...auditLogs],
};

// ─── Colors ───────────────────────────────────────────────────────────────────
// Brought in line with the Login / Announcements screens — cream + deep-green
// brand palette, Plus Jakarta Sans throughout.
const C = {
  green:       '#2c5c16',
  greenLight:  '#f1f8e8',
  greenMid:    '#bfe3a0',
  greenDark:   '#1e4610',
  greenGrad1:  '#2c5c16',
  greenGrad2:  '#509820',
  border:      'rgba(44,92,22,0.14)',
  bg:          '#fff7ed',
  text:        '#2c5c16',
  muted:       'rgba(44,92,22,0.62)',
  error:       '#c62828',
  errorBg:     '#fdecea',
  errorBorder: '#ef9a9a',
  white:       '#ffffff',
  inputBg:     'rgba(255,255,255,0.9)',
  yellow:      '#fbf3df',
  yellowBorder:'#f6ecd2',
  orange:      '#d4a63c',
  gold:        '#d4a63c',
};
const MONO = 'PlusJakartaSans_400Regular';
const BOLD = 'PlusJakartaSans_700Bold';

// ─── Animated wave layer (same motif as Login / Announcements headers) ───────
function WaveLayer() {
  const W = SW * 2, H = 44;
  const mkW = (yB, amp) =>
    `M0,${yB} ` +
    Array.from({ length: 8 }, (_, i) => {
      const x0 = (i / 8) * W, x1 = ((i + 0.5) / 8) * W, x2 = ((i + 1) / 8) * W;
      return `C${x0 + W / 16},${yB - amp} ${x1 - W / 16},${yB + amp} ${x2},${yB}`;
    }).join(' ') + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow: 'hidden', height: H, position: 'absolute', left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Svg width={W} height={H}><Path d={mkW(18, 8)} fill="rgba(255,255,255,0.18)" /></Svg>
    </View>
  );
}

// ─── Shared UI Components ─────────────────────────────────────────────────────

function GreenButton({ label, onPress, disabled, loading, icon, outline, style }) {
  const content = (
    <>
      {loading
        ? <ActivityIndicator color={outline ? C.green : '#fff'} size="small" />
        : <>
            {icon && <Ionicons name={icon} size={16} color={outline ? C.green : '#fff'} style={{ marginRight: 8 }} />}
            <Text style={[styles.btnText, outline && { color: C.green }]}>{label}</Text>
          </>
      }
    </>
  );

  if (outline) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.82}
        style={[styles.btn, styles.btnOutline, (disabled || loading) && { opacity: 0.55 }, style]}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onPress={onPress} disabled={disabled || loading} activeOpacity={0.85} style={style}>
      <LinearGradient
        colors={[C.greenGrad1, C.greenGrad2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.btn, (disabled || loading) && { opacity: 0.55 }]}
      >
        {content}
      </LinearGradient>
    </TouchableOpacity>
  );
}

function FormField({ label, required, error, children }) {
  return (
    <View style={styles.fieldWrap}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required && <Text style={{ color: C.error }}> *</Text>}
        </Text>
      ) : null}
      {children}
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={12} color={C.error} style={{ marginRight: 4 }} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

function StyledInput({ value, onChangeText, onBlur, placeholder, error, keyboardType, maxLength, editable = true, multiline, secureTextEntry }) {
  return (
    <TextInput
      style={[styles.input, error && styles.inputError, !editable && styles.inputDisabled, multiline && { height: 80, textAlignVertical: 'top' }]}
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      placeholder={placeholder}
      placeholderTextColor={C.muted}
      keyboardType={keyboardType || 'default'}
      maxLength={maxLength}
      editable={editable}
      multiline={multiline}
      secureTextEntry={secureTextEntry}
      autoCapitalize="none"
    />
  );
}

function SectionCard({ title, subtitle, icon, children }) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <LinearGradient
          colors={[C.greenGrad1, C.greenGrad2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sectionIconWrap}
        >
          <Ionicons name={icon} size={16} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

// ─── Custom Picker (replaces <select>) ───────────────────────────────────────
function PickerModal({ visible, options, selected, onSelect, onClose, title }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.pickerOverlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <Text style={styles.pickerTitle}>{title}</Text>
          <FlatList
            data={options}
            keyExtractor={(item, i) => String(i)}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.pickerItem, item === selected && styles.pickerItemActive]}
                onPress={() => { onSelect(item); onClose(); }}
              >
                <Text style={[styles.pickerItemText, item === selected && { color: C.green, fontFamily: BOLD }]}>
                  {item || '— None —'}
                </Text>
                {item === selected && <Ionicons name="checkmark" size={16} color={C.green} />}
              </TouchableOpacity>
            )}
            style={{ maxHeight: SH * 0.5 }}
          />
          <GreenButton label="Cancel" outline onPress={onClose} style={{ margin: 16 }} />
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

function SelectField({ label, required, error, value, placeholder, options, onSelect, title }) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const buttonRef = useRef(null);

  const openDropdown = () => {
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      setOpen(true);
    });
  };

  const menuTop = anchor ? anchor.y + anchor.height + 4 : 0;
  const menuMaxHeight = anchor ? Math.min(240, SH - menuTop - 24) : 240;

  return (
    <FormField label={label} required={required} error={error}>
      <TouchableOpacity
        ref={buttonRef}
        style={[styles.input, styles.selectInput, error && styles.inputError]}
        onPress={openDropdown}
        activeOpacity={0.85}
      >
        <Text style={[styles.selectText, !value && { color: C.muted }]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={C.muted} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.dropdownOverlay}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          {anchor && (
            <View
              style={[
                styles.dropdownMenuFloating,
                {
                  top: menuTop,
                  left: anchor.x,
                  width: anchor.width,
                  maxHeight: menuMaxHeight,
                },
              ]}
            >
              <ScrollView nestedScrollEnabled>
                {options.map((item, index) => (
                  <TouchableOpacity
                    key={`${item}-${index}`}
                    style={[
                      styles.dropdownItem,
                      item === value && styles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      onSelect(item);
                      setOpen(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        item === value && styles.dropdownItemTextActive,
                      ]}
                    >
                      {item || 'None'}
                    </Text>

                    {item === value && (
                      <Ionicons name="checkmark" size={16} color={C.green} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </TouchableOpacity>
      </Modal>
    </FormField>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────
function ProgressHeader({ step, totalSteps, progress, stepLabels }) {
  const pct = (progress / 100) * SW;
  return (
    <View style={styles.progressHeader}>
      <View style={styles.stepLabels}>
        {stepLabels.map((l, i) => (
          <Text key={l} style={[styles.stepLabel, i + 1 <= step && { color: C.gold, fontFamily: BOLD }]}>{l}</Text>
        ))}
      </View>
      <View style={styles.progressBg}>
        <Animated.View style={[styles.progressFill, { width: pct }]} />
      </View>
      <Text style={styles.progressPct}>{progress}% complete</Text>
    </View>
  );
}

// ─── OTP Modal ────────────────────────────────────────────────────────────────
function OtpModal({ visible, mobile, expectedOtp, onVerify, onClose, onResend }) {
  const [digits, setDigits]   = useState(['', '', '', '', '', '']);
  const [error, setError]     = useState('');
  const [attempts, setAttempts] = useState(0);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const refs = useRef([]);
  const MAX  = 3;


  useEffect(() => {
    if (!visible) return;
    setDigits(['', '', '', '', '', '']);
    setAttempts(0); setError(''); setCountdown(60); setCanResend(false);
  }, [visible]);

  useEffect(() => {
    if (!visible || canResend) return;
    const t = setInterval(() => {
      setCountdown(c => { if (c <= 1) { clearInterval(t); setCanResend(true); return 0; } return c - 1; });
    }, 1000);
    return () => clearInterval(t);
  }, [visible, canResend]);

  const handleDigit = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits]; next[i] = val; setDigits(next);
    if (val && i < 5) refs.current[i + 1]?.focus();
  };

  const verify = () => {
    const code = digits.join('');
    if (code.length < 6) { setError('Enter the complete 6-digit OTP.'); return; }
    if (code === expectedOtp) { onVerify(true); }
    else {
      const n = attempts + 1; setAttempts(n);
      if (n >= MAX) { setError(`Max ${MAX} attempts reached. Request a new OTP.`); setCanResend(true); }
      else { setError(`Incorrect OTP. ${MAX - n} attempt(s) remaining.`); }
      setDigits(['', '', '', '', '', '']);
    }
  };

  const resend = async () => {
    setDigits(['', '', '', '', '', '']); setAttempts(0); setError('');
    setCountdown(60); setCanResend(false);
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    await fetch(`${API}/api/send-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mobile, otp: newOtp }) });
    onResend(newOtp);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={[styles.modalIcon, { backgroundColor: C.greenLight }]}>
            <Ionicons name="phone-portrait-outline" size={36} color={C.green} />
          </View>
          <Text style={styles.modalTitle}>OTP Verification</Text>
          <Text style={styles.modalSub}>A 6-digit code was sent to{'\n'}<Text style={{ fontFamily: BOLD, color: C.text }}>{mobile}</Text></Text>

          <View style={styles.otpRow}>
            {digits.map((d, i) => (
              <TextInput
                key={i}
                ref={el => refs.current[i] = el}
                style={[styles.otpBox, error && { borderColor: C.error }]}
                value={d}
                onChangeText={v => handleDigit(i, v)}
                keyboardType="numeric"
                maxLength={1}
                textAlign="center"
              />
            ))}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <GreenButton label="Verify OTP" onPress={verify} style={{ marginTop: 12 }} />

          <View style={{ marginTop: 12, alignItems: 'center' }}>
            {canResend
              ? <TouchableOpacity onPress={resend}><Text style={{ color: C.green, fontFamily: BOLD, fontSize: 13 }}>Resend OTP</Text></TouchableOpacity>
              : <Text style={{ color: C.muted, fontSize: 12, fontFamily: MONO }}>Resend in <Text style={{ color: C.green, fontFamily: BOLD }}>{countdown}s</Text></Text>
            }
          </View>

          <TouchableOpacity style={styles.modalClose} onPress={onClose}>
            <Ionicons name="close" size={20} color={C.muted} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Alert Modal ──────────────────────────────────────────────────────────────
function AlertModalRN({ visible, type, message, onClose, onConfirm }) {
  const isSuccess = type === 'success';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={[styles.modalIcon, { backgroundColor: isSuccess ? C.greenLight : C.errorBg }]}>
            <Ionicons name={isSuccess ? 'checkmark-circle' : 'alert-circle'} size={40} color={isSuccess ? C.green : C.error} />
          </View>
          <Text style={[styles.modalTitle, { color: isSuccess ? C.greenDark : C.error }]}>
            {isSuccess ? 'Success' : 'Error'}
          </Text>
          <Text style={styles.modalSub}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {onConfirm && <GreenButton label="Cancel" outline onPress={onClose} style={{ flex: 1 }} />}
            <GreenButton label={onConfirm ? 'Confirm' : 'OK'} onPress={onConfirm || onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Terms Modal ──────────────────────────────────────────────────────────────
function TermsModal({ visible, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalBox, { maxHeight: SH * 0.85, width: SW - 32 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={[styles.modalTitle, { margin: 0 }]}>Terms & Conditions</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={C.muted} /></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator>
            {[
              ['1. DATA PRIVACY AND CONSENT (RA 10173)', 'By submitting this application, you voluntarily give consent to iFranchise Business and Services Corporation to collect, process, store, and manage personal information in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173). Information collected may be used for franchise application processing, identity verification, communication, internal record keeping, fraud prevention, and legal compliance.'],
              ['2. APPLICANT INFORMATION AND DECLARATION', 'The applicant confirms that all personal information submitted is complete, true, accurate, and updated. Any false, misleading, or fraudulent information may result in rejection, suspension, permanent disqualification, or legal action.'],
              ['3. ID VERIFICATION AND DOCUMENT AUTHENTICITY', 'The applicant agrees to upload only valid and authentic government-issued identification documents. Falsified or tampered IDs are strictly prohibited.'],
              ['4. FRANCHISE APPLICATION EVALUATION', 'Submission does not guarantee franchise approval. All applications are subject to document verification, financial assessment, background checking, and internal approval procedures.'],
              ['5. PAYMENT TERMS', 'Any fees, reservation payments, or franchise-related payments made are subject to company policies.'],
              ['6. NON-TRANSFERABILITY', 'The franchise registered under this application is strictly personal and non-transferable.'],
              ['7. GOVERNING LAW', 'These Terms and Conditions shall be governed by the laws of the Republic of the Philippines.'],
            ].map(([h, b]) => (
              <View key={h} style={{ marginBottom: 14 }}>
                <Text style={{ fontFamily: BOLD, fontSize: 13, color: C.text, marginBottom: 4 }}>{h}</Text>
                <Text style={{ fontSize: 12.5, color: C.muted, lineHeight: 20, fontFamily: MONO }}>{b}</Text>
              </View>
            ))}
            <Text style={{ fontSize: 11, color: C.muted, marginTop: 8, fontFamily: MONO }}>Last Updated: May 12, 2026</Text>
          </ScrollView>
          <GreenButton label="I Have Read the Terms" onPress={onClose} style={{ marginTop: 16 }} />
        </View>
      </View>
    </Modal>
  );
}

// ─── ID Scan Modal (simplified for RN — uses image picker + API) ──────────────
function IdScanModal({ visible, onComplete, onClose }) {
  const [step,      setStep]      = useState('type');  // type | front | back | face | processing | result
  const [idType,    setIdType]    = useState('');
  const [frontImg,  setFrontImg]  = useState(null);
  const [backImg,   setBackImg]   = useState(null);
  const [faceImg,   setFaceImg]   = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [idValid,   setIdValid]   = useState(null);
  const [editedOcr, setEditedOcr] = useState({});
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!visible) {
      setStep('type'); setIdType(''); setFrontImg(null); setBackImg(null);
      setFaceImg(null); setOcrResult(null); setIdValid(null); setEditedOcr({}); setIsEditing(false);
    }
  }, [visible]);

  const takeIdPhoto = async (side) => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Camera Permission Required', 'Please allow camera access to scan your ID.');
    return;
  }

  const result = await ImagePicker.launchCameraAsync({
    cameraType: ImagePicker.CameraType.back,
    base64: true,
    quality: 0.8,
  });

  if (!result.canceled && result.assets?.[0]) {
    const base64 = `data:image/jpeg;base64,${result.assets[0].base64}`;
    if (side === 'front') setFrontImg(base64);
    if (side === 'back')  setBackImg(base64);
  }
};

const takeSelfie = async () => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') return;

  const result = await ImagePicker.launchCameraAsync({
    cameraType: ImagePicker.CameraType.front,
    base64: true,
    quality: 0.9,
  });

  if (!result.canceled && result.assets?.[0]) {
    setFaceImg(`data:image/jpeg;base64,${result.assets[0].base64}`);
  }
};

  const runVerification = async () => {
  setStep('processing');
  try {
    const verifyRes = await fetch(`${API}/api/verify-id`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frontImage: frontImg, backImage: backImg, idType }),
    });
    const verifyResult = await verifyRes.json();

    // 👇 ADD THESE TWO LINES
    console.log('verify-id status:', verifyRes.status);
    console.log('verify-id body:', JSON.stringify(verifyResult));

    if (!verifyResult.success || !verifyResult.data?.isValid) {
      setOcrResult(verifyResult.data || { reason: 'ID verification failed.' });
      setIdValid(false); setStep('result'); return;
    }
    const data = verifyResult.data;
    const faceRes = await fetch(`${API}/api/face-match`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ faceImage: faceImg, idImage: frontImg }),
    });
    const faceResult = await faceRes.json();

    // 👇 you can add the same two lines here too, for the face-match call
    console.log('face-match status:', faceRes.status);
    console.log('face-match body:', JSON.stringify(faceResult));

    if (!faceResult.success || !faceResult.matched) {
      setOcrResult({ ...data, isValid: false, reason: faceResult.reason || 'Face does not match ID photo.' });
      setIdValid(false); setStep('result'); return;
    }

      const merged = { ...data, faceScore: faceResult.score };
      setOcrResult(merged);
      setEditedOcr({
        lastName: (merged.lastName || '').toUpperCase(), firstName: (merged.firstName || '').toUpperCase(),
        middleName: (merged.middleName || '').toUpperCase(), dob: merged.dob || '',
        idNumber: (merged.idNumber || '').toUpperCase(), expiryDate: merged.expiryDate || '',
      });
      setIsEditing(true); setIdValid(true); setStep('result');
    } catch (err) {
      setOcrResult({ reason: 'Verification error. Please try again.' });
      setIdValid(false); setStep('result');
    }
  };

  const confirmAndFill = () => {
    const formatDob = (raw) => {
      if (!raw) return '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) { const [dd, mm, yyyy] = raw.split('/'); return `${yyyy}-${mm}-${dd}`; }
      return raw;
    };
    const merged = { ...ocrResult, ...editedOcr };
    onComplete({ ocrResult: { ...merged, dob: formatDob(merged.dob) }, idType, idValid, frontImg });
    onClose();
  };

  const STEP_LABELS = ['Select ID', 'Front', 'Back', 'Face', 'Processing', 'Result'];
  const STEPS       = ['type', 'front', 'back', 'face', 'processing', 'result'];
  const stepIdx     = STEPS.indexOf(step);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalBox, { width: SW - 32, maxHeight: SH * 0.9 }]}>

          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <LinearGradient
              colors={[C.greenGrad1, C.greenGrad2]}
              style={[styles.sectionIconWrap, { width: 38, height: 38, borderRadius: 10 }]}
            >
              <Ionicons name="shield-checkmark" size={18} color="#fff" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontFamily: BOLD, color: C.text }}>ID Verification</Text>
              <Text style={{ fontSize: 11, color: C.muted, fontFamily: MONO }}>Powered by ID Analyzer</Text>
            </View>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={C.muted} /></TouchableOpacity>
          </View>

          {/* Progress */}
          <View style={{ flexDirection: 'row', gap: 4, marginBottom: 16 }}>
            {STEP_LABELS.map((_, i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: 99, backgroundColor: i <= stepIdx ? C.green : '#e5e7eb' }} />
            ))}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>

            {/* SELECT ID TYPE */}
            {step === 'type' && (
              <View>
                <Text style={styles.scanLabel}>Select your Government-Issued ID:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {VALID_ID_TYPES.map(t => (
                    <TouchableOpacity key={t} onPress={() => setIdType(t)}
                      style={[styles.idTypeBtn, idType === t && styles.idTypeBtnActive]}>
                      <Text style={[styles.idTypeBtnText, idType === t && { color: C.green }]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <GreenButton label="Continue — Scan Front Side" icon="arrow-forward" disabled={!idType} onPress={() => setStep('front')} style={{ marginTop: 16 }} />
              </View>
            )}

            {/* FRONT IMAGE */}
            {step === 'front' && (
              <View>
                <Text style={styles.scanLabel}>Scan FRONT side of your <Text style={{ color: C.green }}>{idType}</Text></Text>
                <Text style={{ fontSize: 12, color: C.muted, marginBottom: 10, fontFamily: MONO }}>Ensure good lighting. All text must be clearly visible.</Text>
                {frontImg
                  ? <Image source={{ uri: frontImg }} style={styles.idPreview} resizeMode="contain" />
                  : <View style={styles.idPlaceholder}><Ionicons name="camera-outline" size={36} color={C.muted} /><Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontFamily: MONO }}>No image uploaded yet</Text></View>
                }
               <View style={styles.rowGap}>
  <GreenButton label="Take Photo" outline icon="camera-outline" onPress={() => takeIdPhoto('front')} style={{ flex: 1 }} />
  <GreenButton label="Next: Back" icon="arrow-forward" disabled={!frontImg} onPress={() => setStep('back')} style={{ flex: 1 }} />
</View>
              </View>
            )}

            {/* BACK IMAGE */}
            {step === 'back' && (
              <View>
                <Text style={styles.scanLabel}>Scan BACK side of your <Text style={{ color: C.green }}>{idType}</Text></Text>
                {backImg
                  ? <Image source={{ uri: backImg }} style={styles.idPreview} resizeMode="contain" />
                  : <View style={styles.idPlaceholder}><Ionicons name="camera-outline" size={36} color={C.muted} /><Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontFamily: MONO }}>No image uploaded yet</Text></View>
                }
                <View style={styles.rowGap}>
  <GreenButton label="← Back" outline onPress={() => setStep('front')} />
  <GreenButton label="Take Photo" outline icon="camera-outline" onPress={() => takeIdPhoto('back')} style={{ flex: 1 }} />
  <GreenButton label="Next: Face" icon="arrow-forward" disabled={!backImg} onPress={() => setStep('face')} style={{ flex: 1 }} />
</View>
              </View>
            )}

            {/* FACE */}
            {step === 'face' && (
              <View>
                <Text style={styles.scanLabel}>Face Verification</Text>
                <Text style={{ fontSize: 12, color: C.muted, marginBottom: 10, lineHeight: 18, fontFamily: MONO }}>Take a selfie or upload a photo. Ensure good lighting and face the camera directly.</Text>
                {faceImg
                  ? <Image source={{ uri: faceImg }} style={[styles.idPreview, { height: 220, borderRadius: 110 }]} resizeMode="cover" />
                  : <View style={styles.idPlaceholder}><Ionicons name="person-circle-outline" size={60} color={C.muted} /><Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontFamily: MONO }}>No photo taken yet</Text></View>
                }
                <View style={styles.rowGap}>
                  <GreenButton label="Take Selfie" outline icon="camera-outline" onPress={takeSelfie} style={{ flex: 1 }} />
                </View>
                <View style={styles.rowGap}>
                  <GreenButton label="← Back" outline onPress={() => setStep('back')} />
                  <GreenButton label="Verify ID" icon="shield-checkmark-outline" disabled={!faceImg} onPress={runVerification} style={{ flex: 1}} />
                </View>
              </View>
            )}

            {/* PROCESSING */}
            {step === 'processing' && (
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <ActivityIndicator size="large" color={C.green} />
                <Text style={{ fontFamily: BOLD, fontSize: 16, color: C.green, marginTop: 16 }}>Verifying ID…</Text>
                <Text style={{ color: C.muted, fontSize: 13, marginTop: 6, fontFamily: MONO }}>Analyzing your document. Please wait.</Text>
              </View>
            )}

            {/* RESULT */}
            {step === 'result' && ocrResult && (
              <View>
                <View style={[styles.resultBanner, { backgroundColor: idValid ? C.greenLight : C.errorBg, borderColor: idValid ? C.greenMid : C.errorBorder }]}>
                  <Ionicons name={idValid ? 'checkmark-circle' : 'alert-circle'} size={22} color={idValid ? C.green : C.error} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{ fontFamily: BOLD, fontSize: 13, color: idValid ? C.greenDark : '#b71c1c' }}>
                      {idValid ? 'ID Validated Successfully' : 'ID Validation Failed'}
                    </Text>
                    <Text style={{ fontSize: 11, color: idValid ? '#388e3c' : C.error, fontFamily: MONO }}>
                      {idValid ? `Confidence: ${((ocrResult.confidence || 0) * 100).toFixed(0)}%` : 'Please upload a valid, clear government ID.'}
                    </Text>
                  </View>
                </View>

                {idValid && (
                  <>
                    <Text style={[styles.label, { marginTop: 12, marginBottom: 8 }]}>Extracted Information (will auto-fill form):</Text>
                    {[['Last Name', 'lastName'], ['First Name', 'firstName'], ['Middle Name', 'middleName'], ['Date of Birth', 'dob'], ['ID Number', 'idNumber'], ['Expiry Date', 'expiryDate']].map(([lbl, field]) => (
                      <View key={field} style={styles.ocrRow}>
                        <Text style={styles.ocrLabel}>{lbl}</Text>
                        {isEditing
                          ? <TextInput style={styles.ocrInput} value={editedOcr[field] || ''} onChangeText={v => setEditedOcr(p => ({ ...p, [field]: v.toUpperCase() }))} />
                          : <Text style={styles.ocrValue}>{editedOcr[field] || ocrResult[field] || '—'}</Text>
                        }
                      </View>
                    ))}
                    <View style={[styles.noticeBanner, { marginVertical: 12 }]}>
                      <Ionicons name="lock-closed" size={13} color={C.orange} style={{ marginRight: 6 }} />
                      <Text style={{ fontSize: 11.5, color: '#c62828', fontFamily: BOLD, flex: 1 }}>
                        The name registered is NON-TRANSFERABLE and must match the approved franchisee's legal identity.
                      </Text>
                    </View>
                    <View style={styles.rowGap}>
                      <GreenButton label="Rescan ID" outline onPress={() => setStep('type')} />
                      <GreenButton label="Use This Data" icon="arrow-forward" onPress={confirmAndFill} style={{ flex: 1 }} />
                    </View>
                  </>
                )}

                {!idValid && (
                  <View>
                    {ocrResult?.reason && (
                      <View style={[styles.resultBanner, { backgroundColor: C.errorBg, borderColor: C.errorBorder, marginTop: 12 }]}>
                        <Text style={{ fontSize: 13, color: '#c62828', fontFamily: BOLD }}>Reason: {ocrResult.reason}</Text>
                      </View>
                    )}
                    <GreenButton label="Try Again with a Valid ID" onPress={() => setStep('type')} style={{ marginTop: 12 }} />
                  </View>
                )}
              </View>
            )}

          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── PSGC Address Component ───────────────────────────────────────────────────
function AddressSection({ values, onChange, errors }) {
  const { addrRegion, addrProvince, addrCity, addrBarangay, addrStreet } = values;

  const [regions, setRegions] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [barangays, setBarangays] = useState([]);
  const [loading, setLoading] = useState({});

  const setLoad = (k, v) => setLoading(p => ({ ...p, [k]: v }));

  useEffect(() => {
    const loadRegions = async () => {
      setLoad('regions', true);
      try {
        const d = await fetchJson(`${PSGC}/regions`);
        setRegions(sortByName(d));
      } catch (err) {
        console.log('Regions API error:', err);
        Alert.alert('Address API Error', String(err?.message || err));
        setRegions([]);
      } finally {
        setLoad('regions', false);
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

      setLoad('provinces', true);
      onChange('addrProvince', '');
      onChange('addrCity', '');
      onChange('addrBarangay', '');

      try {
        const provinceList = await fetchJson(`${PSGC}/regions/${addrRegion}/provinces`);

        if (Array.isArray(provinceList) && provinceList.length > 0) {
          setProvinces(sortByName(provinceList));
          setCities([]);
        } else {
          const cityList = await fetchJson(`${PSGC}/regions/${addrRegion}/cities-municipalities`);
          setProvinces([]);
          setCities(sortByName(cityList));
        }
      } catch (err) {
        console.log('Provinces/Cities API error:', err);
        setProvinces([]);
        setCities([]);
      } finally {
        setLoad('provinces', false);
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

      setLoad('cities', true);
      onChange('addrCity', '');
      onChange('addrBarangay', '');

      try {
        const d = await fetchJson(`${PSGC}/provinces/${addrProvince}/cities-municipalities`);
        setCities(sortByName(d));
      } catch (err) {
        console.log('Cities API error:', err);
        setCities([]);
      } finally {
        setLoad('cities', false);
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

      setLoad('barangays', true);
      onChange('addrBarangay', '');

      try {
        const d = await fetchJson(`${PSGC}/cities-municipalities/${addrCity}/barangays`);
        setBarangays(sortByName(d));
      } catch (err) {
        console.log('Barangays API error:', err);
        setBarangays([]);
      } finally {
        setLoad('barangays', false);
      }
    };

    loadBarangays();
  }, [addrCity]);

  const regionName = regions.find(r => r.code === addrRegion)?.name || '';
  const provinceName = provinces.find(p => p.code === addrProvince)?.name || '';
  const cityName = cities.find(c => c.code === addrCity)?.name || '';
  const barangayName = barangays.find(b => b.code === addrBarangay)?.name || '';

  return (
    <View style={{ gap: 12 }}>
      <SelectField
        label="Region"
        required
        error={errors.addrRegion}
        value={regionName}
        placeholder={loading.regions ? 'Loading...' : 'Select Region'}
        options={regions.map(r => r.name)}
        onSelect={name => {
          const selected = regions.find(r => r.name === name);
          onChange('addrRegion', selected?.code || '');
        }}
        title="Select Region"
      />

      {provinces.length > 0 && (
        <SelectField
          label="Province"
          required
          error={errors.addrProvince}
          value={provinceName}
          placeholder={loading.provinces ? 'Loading...' : 'Select Province'}
          options={provinces.map(p => p.name)}
          onSelect={name => {
            const selected = provinces.find(p => p.name === name);
            onChange('addrProvince', selected?.code || '');
          }}
          title="Select Province"
        />
      )}

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <SelectField
            label="City / Municipality"
            required
            error={errors.addrCity}
            value={cityName}
            placeholder={!addrRegion ? 'Select region first' : loading.cities ? 'Loading...' : 'Select City'}
            options={cities.map(c => c.name)}
            onSelect={name => {
              const selected = cities.find(c => c.name === name);
              onChange('addrCity', selected?.code || '');
            }}
            title="Select City/Municipality"
          />
        </View>

        <View style={{ flex: 1 }}>
          <SelectField
            label="Barangay"
            required
            error={errors.addrBarangay}
            value={barangayName}
            placeholder={!addrCity ? 'Select city first' : loading.barangays ? 'Loading...' : 'Select Barangay'}
            options={barangays.map(b => b.name)}
            onSelect={name => {
              const selected = barangays.find(b => b.name === name);
              onChange('addrBarangay', selected?.code || '');
            }}
            title="Select Barangay"
          />
        </View>
      </View>

      <FormField label="House No. / Street / Subdivision" required error={errors.addrStreet}>
        <StyledInput
          value={addrStreet}
          onChangeText={v => onChange('addrStreet', v)}
          placeholder="House No., Street, Subdivision"
          error={errors.addrStreet}
        />
      </FormField>

      {addrRegion && (
        <View style={styles.addrPreview}>
          <Ionicons name="location" size={13} color={C.green} style={{ marginRight: 6, marginTop: 1 }} />
          <Text style={{ fontSize: 12, color: C.green, flex: 1, fontFamily: MONO }}>
            {[addrStreet, barangayName, cityName, provinceName, regionName].filter(Boolean).join(', ') || 'Address preview will appear here'}
          </Text>
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SCREEN 1 — Basic Info + ID Verification
// ─────────────────────────────────────────────────────────────────────────────
function Screen1({ data, onChange, onNext, errors, setErrors, navigation }) {
  const { concept, paymentMode, idVerified, idData } = data;
  const [showIdScan, setShowIdScan] = useState(false);

  const handleIdComplete = ({ ocrResult, idType, idValid, frontImg }) => {
    if (!idValid) { Alert.alert('Verification Failed', ocrResult?.reason || 'ID validation failed.'); return; }
    onChange('idVerified', true);
    onChange('idData', { ocrResult, idType, idValid, frontImg });
    onChange('lastName',      ocrResult.lastName      ? capitalize(ocrResult.lastName)  : data.lastName);
    onChange('firstName',     ocrResult.firstName     ? capitalize(ocrResult.firstName) : data.firstName);
    onChange('middleInitial', ocrResult.middleName    ? ocrResult.middleName.charAt(0).toUpperCase() : data.middleInitial);
    onChange('dob',           ocrResult.dob           || data.dob);
    Alert.alert('ID Verified!', 'Fields have been auto-filled. Please review and complete the remaining fields.');
  };

  const validate = () => {
    const e = {};
    if (!concept)     e.concept     = 'Please select a franchise concept';
    if (!paymentMode) e.paymentMode = 'Please select a payment mode';
    if (!idVerified)  e.idVerified  = 'Please complete ID verification';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      <IdScanModal visible={showIdScan} onComplete={handleIdComplete} onClose={() => setShowIdScan(false)} />

      <Text style={styles.pageTitle}>Step 1 of 3</Text>
      <Text style={styles.pageSubtitle}>Basic Information & ID Verification</Text>

      {/* Basic Info */}
      <SectionCard title="Basic Information" icon="document-text-outline">
        <FormField label="Application Date">
          <StyledInput value={today} editable={false} />
        </FormField>
        <SelectField
          label="Payment Mode" required error={errors.paymentMode}
          value={paymentMode} placeholder="Select payment mode"
          options={PAYMENT_MODES} onSelect={v => { onChange('paymentMode', v); setErrors(p => ({ ...p, paymentMode: '' })); }}
        />
        <SelectField
  label="Chosen Franchise Concept"
  required
  error={errors.concept}
  value={concept}
  placeholder="Select a franchise concept"
  options={CONCEPTS}
  onSelect={v => {
    onChange('concept', v);
    setErrors(p => ({ ...p, concept: '' }));

    if (v === 'iPharma Mart') {
      navigation.navigate('IPharmaForm');
    }
  }}
/>
      </SectionCard>
      <SectionCard title="ID Verification" icon="shield-checkmark-outline">
        {!idVerified ? (
          <View style={{ alignItems: 'center', paddingVertical: 20 }}>
            <LinearGradient
              colors={[C.greenGrad1, C.greenGrad2]}
              style={[styles.sectionIconWrap, { width: 56, height: 56, borderRadius: 16, marginBottom: 12 }]}
            >
              <Ionicons name="card-outline" size={28} color="#fff" />
            </LinearGradient>
            <Text style={{ fontSize: 13, color: C.text, marginBottom: 16, fontFamily: BOLD }}>Please upload a valid ID</Text>
            <GreenButton label="Upload ID" icon="camera-outline" onPress={() => setShowIdScan(true)} />
            {errors.idVerified && <Text style={[styles.errorText, { marginTop: 8 }]}>{errors.idVerified}</Text>}
          </View>
        ) : (
          <View style={styles.verifiedBanner}>
            <Ionicons name="checkmark-circle" size={24} color={C.green} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ fontFamily: BOLD, fontSize: 13, color: C.greenDark }}>ID Verified — {idData?.idType}</Text>
              <Text style={{ fontSize: 11, color: '#388e3c', fontFamily: MONO }}>Fields auto-filled. Please review your details.</Text>
            </View>
            <TouchableOpacity onPress={() => { onChange('idVerified', false); onChange('idData', null); }}>
              <Text style={{ fontSize: 11, color: C.muted, fontFamily: MONO }}>Rescan</Text>
            </TouchableOpacity>
          </View>
        )}
      </SectionCard>

      <GreenButton label="Continue to Personal Info →" onPress={() => { if (validate()) onNext(); }} style={{ marginHorizontal: 16, marginTop: 8 }} />
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SCREEN 2 — Personal Info + Address
// ─────────────────────────────────────────────────────────────────────────────
function Screen2({ data, onChange, onNext, onBack, errors, setErrors }) {
  const {
    lastName, firstName, middleInitial, suffix, dob, civilStatus,
    gender, nationality, nationalityOther, dependents, mobile, altMobile, email,
    spouseName, spouseOccupation,
    addrRegion, addrProvince, addrCity, addrBarangay, addrStreet,
  } = data;

  const validateField = (name, value) => {
    const optional = ['spouseName', 'spouseOccupation', 'middleInitial', 'suffix', 'nationalityOther', 'altMobile'];
    if (optional.includes(name)) {
      if (name === 'altMobile' && value && !/^09\d{9}$/.test(value)) return 'Enter Philippine number (09**********)';
      return '';
    }
    if (!value) return 'This field is required';
    if (name === 'email' && !/\S+@\S+\.\S+/.test(value)) return 'Invalid email address';
    if (name === 'mobile' && !/^09\d{9}$/.test(value)) return 'Enter Philippine number (09**********)';
    if (name === 'dob' && new Date(value) > new Date(maxDob)) return 'Must be at least 18 years old';
    if (name === 'dependents' && (isNaN(value) || Number(value) < 0)) return 'Enter a valid number';
    return '';
  };

  const validate = () => {
    const e = {};
    ['lastName', 'firstName', 'dob', 'gender', 'dependents', 'mobile', 'email'].forEach(k => {
      const err = validateField(k, data[k] || '');
      if (err) e[k] = err;
    });
    if (!civilStatus)  e.civilStatus  = 'Please select civil status';
    if (!nationality)  e.nationality  = 'Please select nationality';
    if (nationality === 'Others' && !nationalityOther) e.nationalityOther = 'Please specify your nationality';
    if (!addrRegion)   e.addrRegion   = 'Please select a region';
    if (!addrCity)     e.addrCity     = 'Please select a city/municipality';
    if (!addrBarangay) e.addrBarangay = 'Please select a barangay';
    if (!addrStreet)   e.addrStreet   = 'Please enter a street address';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const h = (name) => ({
    value: data[name] || '',
    onChangeText: (v) => {
      let val = v;
      if (name === 'mobile' || name === 'altMobile') val = v.replace(/\D/g, '').slice(0, 11);
      if (name === 'middleInitial') val = v.replace(/[^a-zA-Z]/g, '').slice(0, 1).toUpperCase();
      if (['lastName', 'firstName', 'spouseName', 'spouseOccupation'].includes(name)) val = capitalize(v);
      onChange(name, val);
      if (errors[name]) setErrors(p => ({ ...p, [name]: '' }));
    },
    error: errors[name],
  });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      <Text style={styles.pageTitle}>Step 2 of 3</Text>
      <Text style={styles.pageSubtitle}>Personal Information & Address</Text>

      {/* Applicant Info */}
      <SectionCard title="Applicant Information" subtitle="Auto-filled from ID — verify and complete" icon="person-outline">
        {/* Name row */}
        <View style={styles.rowGap}>
          <View style={{ flex: 2 }}>
            <FormField label="Last Name" required error={errors.lastName}>
              <StyledInput {...h('lastName')} placeholder="Dela Cruz" />
            </FormField>
          </View>
          <View style={{ flex: 2 }}>
            <FormField label="First Name" required error={errors.firstName}>
              <StyledInput {...h('firstName')} placeholder="Juan" />
            </FormField>
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="M.I." error={errors.middleInitial}>
              <StyledInput {...h('middleInitial')} placeholder="M" maxLength={1} />
            </FormField>
          </View>
        </View>

        <SelectField label="Suffix" value={suffix} placeholder="—" options={SUFFIXES} onSelect={v => onChange('suffix', v)} />

        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <FormField label="Date of Birth" required error={errors.dob}>
              <StyledInput {...h('dob')} placeholder="YYYY-MM-DD" keyboardType="numeric" />
            </FormField>
          </View>
          <View style={{ flex: 1 }}>
            <SelectField label="Civil Status" required error={errors.civilStatus}
              value={civilStatus} placeholder="Select" options={CIVIL}
              onSelect={v => { onChange('civilStatus', v); setErrors(p => ({ ...p, civilStatus: '' })); }}
            />
          </View>
        </View>

        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <SelectField label="Gender" required error={errors.gender}
              value={gender} placeholder="Select" options={['Male', 'Female', 'Prefer not to say']}
              onSelect={v => { onChange('gender', v); setErrors(p => ({ ...p, gender: '' })); }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SelectField label="Nationality" required error={errors.nationality}
              value={nationality} placeholder="Select" options={NATIONALITIES}
              onSelect={v => { onChange('nationality', v); setErrors(p => ({ ...p, nationality: '' })); if (v !== 'Others') onChange('nationalityOther', ''); }}
            />
          </View>
        </View>

        {nationality === 'Others' && (
          <FormField label="Specify Nationality" required error={errors.nationalityOther}>
            <StyledInput value={nationalityOther || ''} onChangeText={v => onChange('nationalityOther', capitalize(v))} placeholder="e.g. American, Chinese…" error={errors.nationalityOther} />
          </FormField>
        )}

        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <FormField label="Dependents" required error={errors.dependents}>
              <StyledInput {...h('dependents')} placeholder="0" keyboardType="numeric" />
            </FormField>
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Mobile Number" required error={errors.mobile}>
              <StyledInput {...h('mobile')} placeholder="09123456789" keyboardType="phone-pad" maxLength={11} />
            </FormField>
          </View>
        </View>

        <FormField label="Alternate Mobile" error={errors.altMobile}>
          <StyledInput {...h('altMobile')} placeholder="09123456789 (optional)" keyboardType="phone-pad" maxLength={11} />
        </FormField>

        <FormField label="Email Address" required error={errors.email}>
          <StyledInput {...h('email')} placeholder="juandelacruz@email.com" keyboardType="email-address" />
        </FormField>
      </SectionCard>

      {/* Spouse */}
      {(civilStatus === 'Married' || civilStatus === 'Widowed') && (
        <SectionCard title="Spouse Information" icon="people-outline">
          <FormField label="Spouse Full Name" error={errors.spouseName}>
            <StyledInput {...h('spouseName')} placeholder="Spouse's Full Name" />
          </FormField>
          <FormField label="Spouse Occupation" error={errors.spouseOccupation}>
            <StyledInput {...h('spouseOccupation')} placeholder="Spouse's Current Occupation" />
          </FormField>
        </SectionCard>
      )}

      {/* Address */}
      <SectionCard title="Present Address" subtitle="Powered by PSGC — Official Philippine address data" icon="location-outline">
        <AddressSection
          values={{ addrRegion, addrProvince, addrCity, addrBarangay, addrStreet }}
          onChange={(k, v) => { onChange(k, v); if (errors[k]) setErrors(p => ({ ...p, [k]: '' })); }}
          errors={errors}
        />
      </SectionCard>

      <View style={styles.rowGap}>
        <GreenButton label="← Back" outline onPress={onBack} style={{ flex: 1 }} />
        <GreenButton label="Continue →" onPress={() => { if (validate()) onNext(); }} style={{ flex: 2 }} />
      </View>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SCREEN 3 — Employment + Documents + Submit
// ─────────────────────────────────────────────────────────────────────────────
function Screen3({ data, onChange, onBack, onSubmit, errors, setErrors, submitting }) {
  const [showTerms, setShowTerms] = useState(false);
  const {
    employmentType, yearsEmployer, income, employerName,
    businessAddress, position, businessNature,
    letterOfIntent, termsAccepted, consentAccepted, idVerified, idData,
  } = data;

  const h = (name) => ({
    value: data[name] || '',
    onChangeText: (v) => {
      let val = v;
      if (['employerName', 'position', 'businessNature'].includes(name)) val = capitalize(v);
      onChange(name, val);
      if (errors[name]) setErrors(p => ({ ...p, [name]: '' }));
    },
    error: errors[name],
  });

  const pickLoi = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
    if (!result.canceled && result.assets?.[0]) {
      onChange('letterOfIntent', result.assets[0]);
      setErrors(p => ({ ...p, letterOfIntent: '' }));
      auditLog.record('LOI_UPLOADED', { name: result.assets[0].name, size: result.assets[0].size });
    }
  };

  const validate = () => {
    const e = {};
    ['employmentType', 'yearsEmployer', 'income', 'employerName', 'businessAddress', 'position', 'businessNature'].forEach(k => {
      if (!data[k]) e[k] = 'This field is required';
    });
    if (!letterOfIntent) e.letterOfIntent = 'Please upload your Letter of Intent';
    if (!termsAccepted)  e.terms          = 'You must accept the Terms and Conditions';
    if (!consentAccepted)e.consent        = 'You must give your data privacy consent';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />

      <Text style={styles.pageTitle}>Step 3 of 3</Text>
      <Text style={styles.pageSubtitle}>Employment, Documents & Submit</Text>

      {/* Employment */}
      <SectionCard title="Employment Information" icon="briefcase-outline">
        <SelectField label="Employment Type" required error={errors.employmentType}
          value={employmentType} placeholder="Select employment type"
          options={EMPLOYMENT_TYPES} onSelect={v => { onChange('employmentType', v); setErrors(p => ({ ...p, employmentType: '' })); }}
        />
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <FormField label="Years with Employer" required error={errors.yearsEmployer}>
              <StyledInput {...h('yearsEmployer')} placeholder="5" keyboardType="numeric" />
            </FormField>
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Monthly Income (₱)" required error={errors.income}>
              <StyledInput {...h('income')} placeholder="50000" keyboardType="numeric" />
            </FormField>
          </View>
        </View>
        <FormField label="Business/Company Name" required error={errors.employerName}>
          <StyledInput {...h('employerName')} placeholder="e.g. iFranchise Business and Services Corporation" />
        </FormField>
        <FormField label="Business Address" required error={errors.businessAddress}>
          <StyledInput {...h('businessAddress')} placeholder="Complete Business Address" multiline />
        </FormField>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <FormField label="Position / Job Title" required error={errors.position}>
              <StyledInput {...h('position')} placeholder="e.g. Manager" />
            </FormField>
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Nature of Business" required error={errors.businessNature}>
              <StyledInput {...h('businessNature')} placeholder="e.g. Retail" />
            </FormField>
          </View>
        </View>
      </SectionCard>

      {/* Documents */}
      <SectionCard title="Required Documents" icon="attach-outline">
        <FormField label="Letter of Intent (PDF)" required error={errors.letterOfIntent}>
          <TouchableOpacity
            style={[styles.uploadBox, errors.letterOfIntent && { borderColor: C.error }]}
            onPress={pickLoi}
            activeOpacity={0.8}
          >
            {letterOfIntent ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="checkmark-circle" size={22} color={C.green} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: BOLD, color: C.green, fontSize: 13 }} numberOfLines={1}>{letterOfIntent.name}</Text>
                  <Text style={{ color: C.muted, fontSize: 11, fontFamily: MONO }}>{((letterOfIntent.size || 0) / 1024).toFixed(1)} KB</Text>
                </View>
              </View>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="cloud-upload-outline" size={28} color={C.muted} />
                <Text style={{ fontFamily: BOLD, fontSize: 13, color: C.text, marginTop: 8 }}>Tap to upload Letter of Intent</Text>
                <Text style={{ fontSize: 11, color: C.muted, marginTop: 4, fontFamily: MONO }}>PDF only — max 10MB</Text>
              </View>
            )}
          </TouchableOpacity>
        </FormField>

        {idVerified && (
          <View style={styles.verifiedBanner}>
            <Ionicons name="checkmark-circle" size={18} color={C.green} />
            <Text style={{ fontSize: 12, fontFamily: BOLD, color: C.greenDark, marginLeft: 8 }}>
              Valid ID attached — {idData?.idType} (from OCR scan)
            </Text>
          </View>
        )}
      </SectionCard>

      {/* Terms */}
      <SectionCard title="Terms & Consent" icon="shield-outline">
        <TouchableOpacity
          style={styles.checkRow}
          onPress={() => { onChange('termsAccepted', !termsAccepted); setErrors(p => ({ ...p, terms: '' })); }}
          activeOpacity={0.8}
        >
          <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
            {termsAccepted && <Ionicons name="checkmark" size={12} color="#fff" />}
          </View>
          <Text style={styles.checkLabel}>
            I have read and agree to the{' '}
            <Text style={{ color: C.green, fontFamily: BOLD, textDecorationLine: 'underline' }} onPress={() => setShowTerms(true)}>
              Terms and Conditions
            </Text>
            {' '}of iFranchise Business and Services Corporation. <Text style={{ color: C.error }}>*</Text>
          </Text>
        </TouchableOpacity>
        {errors.terms && <Text style={styles.errorText}>{errors.terms}</Text>}

        <TouchableOpacity
          style={styles.checkRow}
          onPress={() => { onChange('consentAccepted', !consentAccepted); setErrors(p => ({ ...p, consent: '' })); }}
          activeOpacity={0.8}
        >
          <View style={[styles.checkbox, consentAccepted && styles.checkboxChecked]}>
            {consentAccepted && <Ionicons name="checkmark" size={12} color="#fff" />}
          </View>
          <Text style={styles.checkLabel}>
            I consent to the collection, processing, and use of my personal data in accordance with the{' '}
            <Text style={{ fontFamily: BOLD }}>Data Privacy Act of 2012 (RA 10173)</Text> for franchise application evaluation. <Text style={{ color: C.error }}>*</Text>
          </Text>
        </TouchableOpacity>
        {errors.consent && <Text style={styles.errorText}>{errors.consent}</Text>}

        <View style={styles.noticeBanner}>
          <Ionicons name="lock-closed" size={14} color={C.orange} style={{ marginRight: 8, marginTop: 1 }} />
          <Text style={{ fontSize: 12, color: C.orange, flex: 1, lineHeight: 18, fontFamily: MONO }}>
            <Text style={{ fontFamily: BOLD }}>Non-Transferability Notice:</Text> The franchise registered under this application is strictly personal and non-transferable.
          </Text>
        </View>
      </SectionCard>

      <View style={styles.rowGap}>
        <GreenButton label="← Back" outline onPress={onBack} style={{ flex: 1 }} />
        <GreenButton
          label="Submit Application"
          icon="paper-plane-outline"
          loading={submitting}
          onPress={() => { if (validate()) onSubmit(); }}
          style={{ flex: 2 }}
        />
      </View>
      <Text style={{ textAlign: 'center', fontSize: 11, color: C.muted, marginTop: 8, fontFamily: MONO }}>By submitting, you agree to our terms & consent.</Text>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function FranchiseForm() {
  const navigation = useNavigation();

  const [screen,    setScreen]    = useState(1);
  const [errors,    setErrors]    = useState({});
  const [submitting,setSubmitting]= useState(false);
  const [showOtp,   setShowOtp]   = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [alert,     setAlert]     = useState({ visible: false, type: '', message: '', onConfirm: null });

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_700Bold,
  });

  const showAlertModal = (type, message, onConfirm = null) =>
    setAlert({ visible: true, type, message, onConfirm });

  // All form data in one object
  const [data, setData] = useState({
    // Basic
    concept: '', paymentMode: '',
    idVerified: false, idData: null,
    // Personal
    lastName: '', firstName: '', middleInitial: '', suffix: '',
    dob: '', civilStatus: '', gender: '', nationality: '', nationalityOther: '',
    dependents: '', mobile: '', altMobile: '', email: '',
    spouseName: '', spouseOccupation: '',
    // Address
    addrRegion: '', addrProvince: '', addrCity: '', addrBarangay: '', addrStreet: '',
    // Employment
    employmentType: '', yearsEmployer: '', income: '',
    employerName: '', businessAddress: '', position: '', businessNature: '',
    // Docs + Terms
    letterOfIntent: null, termsAccepted: false, consentAccepted: false,
    dateSigned: today,
  });

  const onChange = useCallback((key, value) => {
    setData(p => ({ ...p, [key]: value }));
  }, []);

  // Compute progress
  const progress = (() => {
    const fields = ['paymentMode', 'lastName', 'firstName', 'dob', 'gender', 'dependents', 'mobile', 'email',
      'employmentType', 'yearsEmployer', 'income', 'employerName', 'businessAddress', 'position', 'businessNature'];
    let total = fields.length + 6; let filled = fields.filter(f => data[f]).length;
    if (data.concept) filled++;
    if (data.civilStatus) filled++;
    if (data.nationality) filled++;
    if (data.addrRegion && data.addrCity && data.addrStreet) filled++;
    if (data.idVerified) filled++;
    if (data.letterOfIntent) filled++;
    if (data.termsAccepted && data.consentAccepted) filled++;
    return Math.round((filled / total) * 100);
  })();

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      // Duplicate check
      const dupRes  = await fetch(`${API}/check-duplicate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, mobile: data.mobile }),
      });
      const dupData = await dupRes.json();
      if (dupData.exists) {
        showAlertModal('error', 'An application with this email or mobile number already exists. Each person may only submit one application.');
        setSubmitting(false); return;
      }

      // Send OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(otp);
      await fetch(`${API}/api/send-otp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: data.mobile, otp }),
      });
      setShowOtp(true);
    } catch {
      showAlertModal('error', 'Failed to submit. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const fileToBase64 = async (file) => {
    // For expo-document-picker, read file as base64
    try {
      const response = await fetch(file.uri);
      const blob     = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror   = reject;
        reader.readAsDataURL(blob);
      });
    } catch { return null; }
  };

  const handleOtpVerified = async (success) => {
    setShowOtp(false);
    if (!success) { showAlertModal('error', 'OTP verification failed. Please try again.'); return; }

    const fullAddress = [data.addrStreet, data.addrBarangay, data.addrCity, data.addrProvince, data.addrRegion].filter(Boolean).join(', ');
    const fullName    = [data.firstName, data.middleInitial ? data.middleInitial + '.' : '', data.lastName, data.suffix].filter(Boolean).join(' ');
    const resolvedNat = data.nationality === 'Others' ? data.nationalityOther : data.nationality;

    let loiBase64 = null;
    if (data.letterOfIntent) loiBase64 = await fileToBase64(data.letterOfIntent);

    const payload = {
      name: fullName, email: data.email, phone: data.mobile, altPhone: data.altMobile || null,
      franchise: data.concept, paymentMode: data.paymentMode, dob: data.dob,
      civilStatus: data.civilStatus, dependents: data.dependents, gender: data.gender,
      nationality: resolvedNat, address: fullAddress,
      spouseName: data.spouseName || null, spouseOccupation: data.spouseOccupation || null,
      employmentType: data.employmentType, yearsEmployer: data.yearsEmployer,
      income: data.income, employerName: data.employerName, businessAddress: data.businessAddress,
      position: data.position, businessNature: data.businessNature, dateSigned: data.dateSigned,
      idType: data.idData?.idType || null, idImage: data.idData?.frontImg || null,
      letterOfIntent: loiBase64, auditTrail: auditLog.getAll(),
    };

    try {
      const res  = await fetch(`${API}/applications`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resData = await res.json();
      if (resData.success) {
  showAlertModal(
    'success',
    'Application submitted successfully! We will review your application and contact you soon.',
    () => {
      setAlert(p => ({ ...p, visible: false }));
      navigation.reset({
        index: 0,
        routes: [{ name: 'LoginScreen' }],
      });
    }
  );
      } else {
        showAlertModal('error', resData.error || 'Failed to submit. Please try again.');
      }
    } catch {
      showAlertModal('error', 'Failed to submit. Please check your connection and try again.');
    }
  };

  const STEP_LABELS = ['Basic', 'Personal', 'Submit'];

 

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <AlertModalRN {...alert} onClose={() => setAlert(p => ({ ...p, visible: false }))} onConfirm={alert.onConfirm} />
      <OtpModal visible={showOtp} mobile={data.mobile} expectedOtp={generatedOtp} onVerify={handleOtpVerified} onClose={() => setShowOtp(false)} onResend={setGeneratedOtp} />

      {/* Header — gradient + wave motif, matching Login / Announcements */}
     <LinearGradient
  colors={[C.greenGrad1, C.green, C.greenGrad2]}
  start={{ x: 0, y: 0 }}
  end={{ x: 1, y: 1 }}
  style={[styles.header, { paddingTop: 16, paddingBottom: 20, overflow: 'hidden' }]}
>
  <WaveLayer />
  <View style={styles.headerTopRow}>
    <TouchableOpacity
      onPress={() => navigation.navigate('Splash')}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      style={styles.backButton}
    >
      <Ionicons name="arrow-back" size={22} color="#fff" />
    </TouchableOpacity>
    <Text style={styles.headerTitle}>Franchise Application</Text>
  </View>
  <ProgressHeader step={screen} totalSteps={3} progress={progress} stepLabels={STEP_LABELS} />
</LinearGradient>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {screen === 1 && (
  <Screen1
    data={data}
    onChange={onChange}
    onNext={() => setScreen(2)}
    errors={errors}
    setErrors={setErrors}
    navigation={navigation}
  />
)}
        {screen === 2 && <Screen2 data={data} onChange={onChange} onNext={() => setScreen(3)} onBack={() => setScreen(1)} errors={errors} setErrors={setErrors} />}
        {screen === 3 && <Screen3 data={data} onChange={onChange} onBack={() => setScreen(2)} onSubmit={handleSubmit} errors={errors} setErrors={setErrors} submitting={submitting} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },

  // Header
  header:      { backgroundColor: C.green, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  headerTopRow: {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 8,
},
backButton: {
  marginRight: 10,
  padding: 2,
  justifyContent: 'center',
  alignItems: 'center',
},
headerTitle: {
  fontSize: 18,
  fontFamily: BOLD,
  color: '#fff',
  flex: 1,
},

  // Progress
  progressHeader:  { gap: 6 },
  stepLabels:      { flexDirection: 'row', justifyContent: 'space-between' },
  stepLabel:       { fontSize: 11, fontFamily: BOLD, color: 'rgba(255,255,255,0.6)' },
  progressBg:      { height: 7, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 99, overflow: 'hidden' },
  progressFill:    { height: '100%', backgroundColor: C.gold, borderRadius: 99 },
  progressPct:     { fontSize: 11, fontFamily: BOLD, color: '#fff', textAlign: 'right' },

  // Page titles
  pageTitle:    { fontSize: 22, fontFamily: BOLD, color: C.text, marginBottom: 4 },
  pageSubtitle: { fontSize: 13, fontFamily: MONO, color: C.muted, marginBottom: 16 },

  dropdownWrap: {
  position: 'relative',
  zIndex: 20,
},

dropdownMenu: {
  position: 'absolute',
  top: 54,
  left: 0,
  right: 0,
  backgroundColor: '#fff',
  borderWidth: 1.5,
  borderColor: C.border,
  borderRadius: 12,
  maxHeight: 220,
  zIndex: 999,
  elevation: 12,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.15,
  shadowRadius: 12,
  overflow: 'hidden',
},

dropdownScroll: {
  maxHeight: 220,
},

dropdownItem: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 14,
  paddingVertical: 12,
  borderBottomWidth: 1,
  borderBottomColor: '#f3f4f6',
  backgroundColor: '#fff',
},

dropdownItemActive: {
  backgroundColor: C.greenLight,
},

dropdownItemText: {
  fontSize: 14,
  color: C.text,
  flex: 1,
  fontFamily: MONO,
},

dropdownOverlay: {
  flex: 1,
  backgroundColor: 'transparent',
},

dropdownMenuFloating: {
  position: 'absolute',
  backgroundColor: '#fff',
  borderWidth: 1.5,
  borderColor: C.border,
  borderRadius: 12,
  overflow: 'hidden',
  elevation: 20,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.18,
  shadowRadius: 14,
},

dropdownItemTextActive: {
  color: C.green,
  fontFamily: BOLD,
},

  // Section card
  sectionCard: {
  backgroundColor: C.white,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: C.border,
  padding: 16,
  marginBottom: 16,
  gap: 12,
  shadowColor: C.green,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 10,
  elevation: 3,
  overflow: 'visible',
  zIndex: 1,
},
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  sectionIconWrap: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sectionTitle:  { fontSize: 14, fontFamily: BOLD, color: C.green },
  sectionSub:    { fontSize: 11, fontFamily: MONO, color: C.muted },

  // Form
  fieldWrap: { gap: 4 },
  label:     { fontSize: 12.5, fontFamily: BOLD, color: C.text },
  input:     { backgroundColor: C.inputBg, borderWidth: 1.3, borderColor: C.border, borderRadius: 14, padding: 13, fontSize: 14, color: C.text, fontFamily: MONO },
  inputError:    { borderColor: C.error },
  inputDisabled: { backgroundColor: '#f5f5f5', color: '#888' },
  selectInput:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText:    { fontSize: 14, color: C.text, flex: 1, fontFamily: MONO },
  errorRow:      { flexDirection: 'row', alignItems: 'center' },
  errorText:     { color: C.error, fontSize: 11.5, fontFamily: BOLD },

  // Buttons
  btn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 14 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.green },
  btnText:    { fontSize: 14, fontFamily: BOLD, color: '#fff' },

  // Row layout
  rowGap: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' },

  // Picker
  pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  pickerSheet:   { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 12, maxHeight: SH * 0.75 },
  pickerHandle:  { width: 40, height: 4, backgroundColor: '#e5e7eb', borderRadius: 99, alignSelf: 'center', marginBottom: 12 },
  pickerTitle:   { fontSize: 15, fontFamily: BOLD, color: C.text, paddingHorizontal: 20, marginBottom: 8 },
  pickerItem:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  pickerItemActive: { backgroundColor: C.greenLight },
  pickerItemText: { fontSize: 14, color: C.text, fontFamily: MONO },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,54,34,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalBox:     { backgroundColor: '#fff', borderRadius: 24, padding: 28, width: '100%', maxWidth: 400, position: 'relative', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 12 },
  modalIcon:    { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 16 },
  modalTitle:   { fontSize: 18, fontFamily: BOLD, color: C.text, textAlign: 'center', marginBottom: 8 },
  modalSub:     { fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 20, marginBottom: 4, fontFamily: MONO },
  modalClose:   { position: 'absolute', top: 14, right: 14, padding: 4 },

  pickerInput: {
  backgroundColor: C.inputBg,
  borderWidth: 1.5,
  borderColor: C.border,
  borderRadius: 12,
  overflow: 'hidden',
  minHeight: 50,
  justifyContent: 'center',
},

nativePicker: {
  color: C.text,
  backgroundColor: C.inputBg,
  height: Platform.OS === 'ios' ? 120 : 50,
},

  // OTP
  otpRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginVertical: 16 },
  otpBox: { width: 44, height: 52, borderRadius: 10, borderWidth: 2, borderColor: C.border, fontSize: 22, fontFamily: BOLD, backgroundColor: '#fafafa', color: C.text, textAlign: 'center' },

  // ID scan
  scanLabel:   { fontSize: 14, fontFamily: BOLD, color: C.text, marginBottom: 10 },
  idPreview:   { width: '100%', height: 180, borderRadius: 10, backgroundColor: '#f0f0f0', marginBottom: 12 },
  idPlaceholder: { width: '100%', height: 180, borderRadius: 10, backgroundColor: '#f0f0f0', borderWidth: 2, borderStyle: 'dashed', borderColor: C.border, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  idTypeBtn:       { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#e5e7eb', backgroundColor: '#fafafa' },
  idTypeBtnActive: { borderColor: C.green, backgroundColor: C.greenLight },
  idTypeBtnText:   { fontSize: 12, fontFamily: BOLD, color: '#374151' },
  resultBanner:    { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1.5 },
  ocrRow:   { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  ocrLabel: { fontSize: 13, color: C.muted, width: 110, fontFamily: MONO },
  ocrValue: { fontSize: 13, fontFamily: BOLD, color: C.text, flex: 1 },
  ocrInput: { flex: 1, borderWidth: 1.5, borderColor: C.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontSize: 13, fontFamily: MONO },

  // Verified banner
  verifiedBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: C.greenLight, borderRadius: 10, borderWidth: 1.5, borderColor: C.greenMid },

  // Upload
  uploadBox: { borderWidth: 2, borderStyle: 'dashed', borderColor: C.border, borderRadius: 12, padding: 20, alignItems: 'center', backgroundColor: '#fafafa' },

  // Checkbox
  checkRow:        { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  checkbox:        { width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center', marginTop: 1, flexShrink: 0 },
  checkboxChecked: { backgroundColor: C.green, borderColor: C.green },
  checkLabel:      { fontSize: 13, color: '#374151', lineHeight: 20, flex: 1, fontFamily: MONO },

  // Notice
  noticeBanner: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, backgroundColor: C.yellow, borderRadius: 10, borderWidth: 1, borderColor: C.yellowBorder },

  // Address
  addrPreview: { flexDirection: 'row', alignItems: 'flex-start', padding: 8, backgroundColor: C.greenLight, borderRadius: 8 },
});