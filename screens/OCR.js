import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Image, Animated,
  ActivityIndicator, Alert, Modal, ScrollView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '@env';

// ─── Helpers ────────────────────────────────────────────────────────────────

function hashString(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    hash >>>= 0;
  }
  return hash.toString(16);
}

async function computeImageHash(uri) {
  try {
    const thumb = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 16, height: 16 } }],
      { compress: 0.1, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    return hashString(thumb.base64 ?? thumb.uri);
  } catch {
    return null;
  }
}

function buildMetaKey({ merchant, date, total, currency }) {
  const m = (merchant ?? '').trim().toLowerCase();
  const d = (date ?? '').trim();
  const t = String(total ?? '').trim();
  const c = (currency ?? 'PHP').trim().toUpperCase();
  return hashString(`${m}|${d}|${t}|${c}`);
}

// ─── Get current user from AsyncStorage ─────────────────────────────────────

async function getCurrentUser() {
  try {
    const raw =
      (await AsyncStorage.getItem('rememberedUser')) ||
      (await AsyncStorage.getItem('user'));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ─── Storage ────────────────────────────────────────────────────────────────

const STORAGE_KEY = '@scanned_receipts';

async function loadReceipts() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveReceipt(entry) {
  try {
    const existing = await loadReceipts();
    existing.push(entry);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch { /* non-fatal */ }
}

async function findReceiptDuplicate(imageHash, metaKey, receiptId) {
  const receipts = await loadReceipts();
  for (const r of receipts) {
    if (imageHash && r.imageHash && imageHash === r.imageHash) return { ...r, reason: 'image' };
    if (metaKey   && r.metaKey   && metaKey   === r.metaKey)   return { ...r, reason: 'meta' };
    if (receiptId && r.receiptId && String(receiptId) === String(r.receiptId)) return { ...r, reason: 'id' };
  }
  return null;
}

const DUPLICATE_REASONS = {
  image:   'This appears to be an identical photo of a previously scanned receipt.',
  meta:    'A receipt from the same store, date, and total has already been saved.',
  id:      "This receipt's ID matches one already in your records.",
  backend: 'The server flagged this receipt as a duplicate.',
};

function ScanBeam() {
  const translateY = useRef(new Animated.Value(0)).current;
  const { height } = require('react-native').Dimensions.get('window');

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(translateY, {
          toValue: height,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(400),
      ])
    ).start();
  }, []);

  return (
    <Animated.View style={[styles.scanBeam, { transform: [{ translateY }] }]} />
  );
}

function PulsingDot({ delay }) {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(opacity, { toValue: 1,   duration: 400, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 400, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return <Animated.View style={[styles.dot, { opacity }]} />;
}

export default function OCR() {
  const [permission, requestPermission] = useCameraPermissions();
  const [previewImage, setPreviewImage]   = useState(null);
  const [isProcessing, setIsProcessing]   = useState(false);
  const [extractedText, setExtractedText] = useState('');

  const [dupWarning, setDupWarning]           = useState(null);
  const [showDupModal, setShowDupModal]       = useState(false);

  const [isSaved, setIsSaved]             = useState(false);
  const [pendingResult, setPendingResult] = useState(null);

  // ── Current user ────────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    getCurrentUser().then(user => {
      setCurrentUser(user);
    });
  }, []);

  const cameraRef = useRef(null);

  // ── Permissions ──────────────────────────────────────────────────────────────
  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.permText}>We need camera access to scan receipts</Text>
        <TouchableOpacity style={styles.captureBtn} onPress={requestPermission}>
          <Text style={{ color: '#fff' }}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Camera / Picker ──────────────────────────────────────────────────────────
  const takePicture = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({
      quality: 0.8, skipProcessing: true, base64: false,
    });
    const resized = await ImageManipulator.manipulateAsync(
      photo.uri,
      [{ resize: { width: 1080 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
    );
    setPreviewImage(resized.uri);
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: false, quality: 0.8,
    });
    if (!result.canceled) setPreviewImage(result.assets[0].uri);
  };

  // ── OCR ──────────────────────────────────────────────────────────────────────
  const processOCR = async () => {
    if (!previewImage) return;
    setIsProcessing(true);
    setIsSaved(false);
    setPendingResult(null);
    setExtractedText('');

    try {
      const imageHash = await computeImageHash(previewImage);

      const formData  = new FormData();
      const filename  = previewImage.split('/').pop() ?? 'receipt.jpg';
      const extension = (filename.split('.').pop() ?? 'jpg').toLowerCase();
      const mimeType  = extension === 'png' ? 'image/png' : 'image/jpeg';
      const uniqueName = `receipt_${Date.now()}.${extension}`;

      formData.append('receipt', {
        uri:  String(previewImage),
        type: String(mimeType),
        name: uniqueName,
      });

      // ── Pass user_id so backend can tag brand + branch ──────────────────────
      if (currentUser?.id) {
        formData.append('user_id', String(currentUser.id));
      }

      const response = await axios.post(`${API_BASE_URL}/ocr-extract`, formData, {
        headers: { 'Content-Type': 'multipart/form-data', Accept: 'application/json' },
        timeout: 30000,
      });

      const result  = response.data;
      const metaKey = buildMetaKey(result);

      // Build display text — now includes brand + branch
      const itemLines = result.lineItems?.length
        ? result.lineItems.map((item) => {
            const desc  = item.description || 'Item';
            const qty   = item.quantity    || '';
            const unit  = item.unitPrice   || '';
            const total = item.totalPrice  || '';
            return `  • ${desc}${qty ? ` (${qty} × ${unit})` : ''} = ${total}`;
          }).join('\n')
        : '  No items found';

      const text = [
        `Store:      ${result.merchant    || 'N/A'}`,
        `Date:       ${result.date        || 'N/A'}`,
        `Total:      ${result.currency    || 'PHP'} ${result.total ?? 'N/A'}`,
        `VAT:        ${result.vat         ?? 'N/A'}`,
        `Ref / OR #: ${result.referenceNo ?? 'N/A'}`,
        `Items:\n${itemLines}`,
      ].filter(Boolean).join('\n');

      setPendingResult({
        imageHash,
        metaKey,
        receiptId:   null,
        merchant:    result.merchant    ?? null,
        date:        result.date        ?? null,
        total:       result.total       ?? null,
        currency:    result.currency    ?? 'PHP',
        vat:         result.vat         ?? null,
        referenceNo: result.referenceNo ?? null,
        lineItems:   result.lineItems   ?? [],
        brand:       result.brand       ?? null,   // ← from backend
        branch:      result.branch      ?? null,   // ← from backend
        backendDup:  result.isDuplicate
          ? { reason: 'backend', original: result.duplicateOf ?? null }
          : null,
      });
      setExtractedText(text);

    } catch (err) {
      console.error(err);
      const status = err.response?.status;
      const detail = err.response?.data?.error || err.message;
      if (status === 500)      Alert.alert('OCR Error',    `Server error: ${detail}`);
      else if (status === 400) Alert.alert('Upload Error', 'Image could not be uploaded. Try retaking the photo.');
      else                     Alert.alert('OCR Error',    'Failed to extract text. Make sure your backend is running.');
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!pendingResult || isSaved) return;

    const { imageHash, metaKey, receiptId, backendDup } = pendingResult;
    const localDup   = await findReceiptDuplicate(imageHash, metaKey, receiptId);
    const receiptDup = backendDup ?? localDup;

    if (receiptDup) {
      setDupWarning(receiptDup);
      setShowDupModal(true);
      return;
    }

    await commitSave(pendingResult);
  };

  const commitSave = async ({
    imageHash, metaKey, merchant, date, total, currency,
    vat, referenceNo, lineItems,
  }) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/receipts/save`, {
        merchant,
        date,
        total,
        currency,
        vat,
        referenceNo,
        lineItems,
        user_id: currentUser?.id ?? null,   // ── brand + branch tagged server-side
      });
      const dbId = res.data?.id ?? null;

      await saveReceipt({
        imageHash,
        metaKey,
        receiptId: dbId,
        merchant,
        date,
        currency,
        vat,
        referenceNo,
        lineItems,
        savedAt: new Date().toISOString(),
      });

      setIsSaved(true);
      Alert.alert('Saved', 'Receipt has been saved successfully.');
    } catch (err) {
      console.error('Save error:', err);
      Alert.alert('Save Failed', err.response?.data?.error || err.message || 'Could not save receipt.');
    }
  };

  // ── Duplicate modal actions ───────────────────────────────────────────────────
  const handleSaveAnyway = async () => {
    setShowDupModal(false);
    setDupWarning(null);
    if (!pendingResult) return;
    await commitSave(pendingResult);
  };

  const handleDiscardReceiptDup = () => {
    setShowDupModal(false);
    setDupWarning(null);
    resetScanner();
  };

  // ── Reset ─────────────────────────────────────────────────────────────────────
  const resetScanner = () => {
    setPreviewImage(null);
    setExtractedText('');
    setDupWarning(null);
    setPendingResult(null);
    setIsSaved(false);
  };

  // ── Duplicate Modal ───────────────────────────────────────────────────────────
  const DuplicateModal = () => (
    <Modal transparent animationType="fade" visible={showDupModal}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalIconRow}>
            <Ionicons name="warning" size={36} color="#e65100" />
          </View>
          <Text style={styles.modalTitle}>Duplicate Receipt</Text>
          <Text style={styles.modalBody}>
            {DUPLICATE_REASONS[dupWarning?.reason] ?? DUPLICATE_REASONS.meta}
          </Text>

          {dupWarning?.merchant && (
            <View style={styles.originalBox}>
              <Text style={styles.originalLabel}>Previously saved:</Text>
              <Text style={styles.originalValue}>
                {dupWarning.merchant ?? ''}{dupWarning.date ? ` · ${dupWarning.date}` : ''}
              </Text>
              {dupWarning.savedAt && (
                <Text style={styles.originalDate}>
                  Scanned {new Date(dupWarning.savedAt).toLocaleDateString()}
                </Text>
              )}
            </View>
          )}

          <View style={styles.modalBtnRow}>
            <TouchableOpacity style={styles.discardBtn} onPress={handleDiscardReceiptDup}>
              <Ionicons name="trash-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.discardBtnText}>Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.keepBtn} onPress={handleSaveAnyway}>
              <Ionicons name="checkmark-circle-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.keepBtnText}>Save Anyway</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // ── Preview / Result Screen ───────────────────────────────────────────────────
 if (previewImage) {
  return (
    <View style={styles.container}>
      <DuplicateModal />
      <Image source={{ uri: previewImage }} style={styles.fullPreview} />

      {/* Full-screen scan animation */}
      {isProcessing && (
        <View style={styles.scanningOverlay}>
          <ScanBeam />
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          <View style={styles.scanBottomBar}>
            <Text style={styles.scanningLabel}>EXTRACTING TEXT...</Text>
            <View style={styles.dotRow}>
              <PulsingDot delay={0} />
              <PulsingDot delay={200} />
              <PulsingDot delay={400} />
            </View>
          </View>
        </View>
      )}

      {/* Buttons / result — hidden while scanning */}
      {!isProcessing && (
        <View style={styles.overlay}>
          {extractedText ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultTitle}>Extracted Receipt</Text>

              {(pendingResult?.brand || pendingResult?.branch) && (
                <View style={styles.branchBadgeRow}>
                  {pendingResult?.brand && (
                    <View style={styles.branchBadge}>
                      <Ionicons name="pricetag-outline" size={11} color="#00695c" style={{ marginRight: 3 }} />
                      <Text style={styles.branchBadgeText}>{pendingResult.brand}</Text>
                    </View>
                  )}
                  {pendingResult?.branch && (
                    <View style={styles.branchBadge}>
                      <Ionicons name="location-outline" size={11} color="#00695c" style={{ marginRight: 3 }} />
                      <Text style={styles.branchBadgeText}>{pendingResult.branch}</Text>
                    </View>
                  )}
                </View>
              )}

              <ScrollView style={{ maxHeight: 200 }}>
                <Text style={styles.rawText}>{extractedText}</Text>
              </ScrollView>

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.scanAgainBtn} onPress={resetScanner}>
                  <Ionicons name="camera-outline" size={16} color="#1b5e20" style={{ marginRight: 6 }} />
                  <Text style={styles.scanAgainBtnText}>Scan Again</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, isSaved && styles.saveBtnDone]}
                  onPress={handleSave}
                  disabled={isSaved}
                >
                  <Ionicons
                    name={isSaved ? 'checkmark-circle' : 'save-outline'}
                    size={16}
                    color="#fff"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.saveBtnText}>{isSaved ? 'Saved!' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={resetScanner}>
                <Text style={styles.cancelBtnText}>Retake</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={processOCR}>
                <Text style={styles.submitBtnText}>Convert to Text</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

  // ── Camera Screen ─────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} ref={cameraRef}>
        <View style={styles.guideContainer}>
          <View style={styles.scanGuide} />
          <Text style={styles.guideText}>Align receipt within the frame</Text>
          {/* Show branch context on camera screen */}
          {(currentUser?.brand || currentUser?.branch) && (
            <View style={styles.cameraContextRow}>
              {currentUser?.brand && (
                <View style={styles.cameraContextChip}>
                  <Ionicons name="pricetag-outline" size={11} color="#fff" style={{ marginRight: 3 }} />
                  <Text style={styles.cameraContextText}>{currentUser.brand}</Text>
                </View>
              )}
              {currentUser?.branch && (
                <View style={styles.cameraContextChip}>
                  <Ionicons name="location-outline" size={11} color="#fff" style={{ marginRight: 3 }} />
                  <Text style={styles.cameraContextText}>{currentUser.branch}</Text>
                </View>
              )}
            </View>
          )}
        </View>
        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.sideBtn} onPress={pickImage}>
            <Ionicons name="images" size={32} color="white" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <View style={styles.captureInternal} />
          </TouchableOpacity>
          <View style={styles.sideBtn} />
        </View>
      </CameraView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#000' },
  camera:           { flex: 1 },
  fullPreview:      { flex: 1, resizeMode: 'cover' },
  permText:         { textAlign: 'center', marginBottom: 10, color: '#fff' },

  guideContainer:   { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
  scanGuide:        { width: '80%', height: '50%', borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', borderRadius: 20 },
  guideText:        { color: '#fff', marginTop: 20, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 10 },

  // ── Camera context chips ──
  cameraContextRow: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' },
  cameraContextChip:{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  cameraContextText:{ color: '#fff', fontSize: 11, fontWeight: '700' },

  controlsContainer: {
    position: 'absolute', bottom: 40, flexDirection: 'row',
    width: '100%', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 20,
  },
  captureBtn:       { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: 'white', justifyContent: 'center', alignItems: 'center' },
  captureInternal:  { width: 65, height: 65, borderRadius: 35, backgroundColor: 'white' },
  sideBtn:          { width: 50, height: 50, justifyContent: 'center', alignItems: 'center' },

  overlay:          { position: 'absolute', bottom: 50, width: '100%', alignItems: 'center', paddingHorizontal: 20 },
  buttonRow:        { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  submitBtn:        { backgroundColor: '#1b5e20', padding: 18, borderRadius: 15, flex: 1, marginLeft: 10, alignItems: 'center' },
  submitBtnText:    { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  cancelBtn:        { backgroundColor: 'rgba(255,255,255,0.2)', padding: 18, borderRadius: 15, flex: 1, marginRight: 10, alignItems: 'center', borderWidth: 1, borderColor: '#fff' },
  cancelBtnText:    { color: '#fff', fontWeight: 'bold' },

  resultBox:        { backgroundColor: '#fff', padding: 25, borderRadius: 20, width: '100%', alignItems: 'center' },
  resultTitle:      { fontSize: 18, fontWeight: 'bold', marginBottom: 8, color: '#1b5e20' },
  rawText:          { fontSize: 14, color: '#333', textAlign: 'center', lineHeight: 20 },
  processingText:   { marginTop: 15, color: '#1b5e20', fontWeight: '600' },

scanningOverlay: {
  position: 'absolute',
  top: '5%',
  left: 0,
  right: 0,
  bottom: '2%',
  backgroundColor: 'rgba(0,0,0,0.35)',
},
scanBottomBar: {
  position: 'absolute',
  bottom: 60,
  left: 0,
  right: 0,
  alignItems: 'center',
  gap: 12,
},
scanningLabel: {
  color: '#00e676',
  fontWeight: '700',
  fontSize: 13,
  letterSpacing: 1.5,
},
scanBeam: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  height: 3,
  backgroundColor: '#00e676',
  shadowColor: '#00e676',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 1,
  shadowRadius: 10,
  elevation: 6,
},
corner:  { position: 'absolute', width: 22, height: 22, borderColor: '#00e676', borderStyle: 'solid' },
cornerTL: { top: 40,  left: 20,  borderTopWidth: 3, borderLeftWidth: 3 },
cornerTR: { top: 40,  right: 20, borderTopWidth: 3, borderRightWidth: 3 },
cornerBL: { bottom: 40, left: 20,  borderBottomWidth: 3, borderLeftWidth: 3 },
cornerBR: { bottom: 40, right: 20, borderBottomWidth: 3, borderRightWidth: 3 },
dotRow:  { flexDirection: 'row', gap: 6 },
dot:     { width: 6, height: 6, borderRadius: 3, backgroundColor: '#00e676' },

  // ── Brand / Branch badge on result screen ──
  branchBadgeRow:   { flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap', justifyContent: 'center' },
  branchBadge:      { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e8f5e9', borderWidth: 1, borderColor: '#c8e6c9', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  branchBadgeText:  { fontSize: 11, fontWeight: '700', color: '#00695c' },

  actionRow:        { flexDirection: 'row', marginTop: 20, gap: 10, width: '100%' },
  scanAgainBtn:     {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: 12, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#1b5e20', backgroundColor: '#fff',
  },
  scanAgainBtnText: { color: '#1b5e20', fontWeight: '700', fontSize: 14 },
  saveBtn:          {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: 12, borderRadius: 10, backgroundColor: '#1b5e20',
  },
  saveBtnDone:      { backgroundColor: '#4caf50' },
  saveBtnText:      { color: '#fff', fontWeight: '700', fontSize: 14 },

  // ── Duplicate Modal ──
  modalBackdrop:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard:        { backgroundColor: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 400, alignItems: 'center' },
  modalIconRow:     { marginBottom: 12 },
  modalTitle:       { fontSize: 20, fontWeight: '800', color: '#bf360c', marginBottom: 8, textAlign: 'center' },
  modalBody:        { fontSize: 14, color: '#555', textAlign: 'center', lineHeight: 21, marginBottom: 16 },

  originalBox:      { backgroundColor: '#fff3e0', borderRadius: 10, padding: 14, width: '100%', marginBottom: 20 },
  originalLabel:    { fontSize: 12, color: '#e65100', fontWeight: '700', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  originalValue:    { fontSize: 14, color: '#333', fontWeight: '600' },
  originalDate:     { fontSize: 12, color: '#888', marginTop: 4 },

  modalBtnRow:      { flexDirection: 'row', width: '100%', gap: 10, marginTop: 4 },
  discardBtn:       { flex: 1, flexDirection: 'row', backgroundColor: '#c62828', padding: 14, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  discardBtnText:   { color: '#fff', fontWeight: '700', fontSize: 14 },
  keepBtn:          { flex: 1, flexDirection: 'row', backgroundColor: '#2e7d32', padding: 14, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  keepBtnText:      { color: '#fff', fontWeight: '700', fontSize: 14 },
});