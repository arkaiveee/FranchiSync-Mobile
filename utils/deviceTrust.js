import AsyncStorage from "@react-native-async-storage/async-storage";

export const deviceSeenKey = (email) => `@device_seen_${email.trim().toLowerCase()}`;
export const trustUntilKey = (email) => `@otp_trust_until_${email.trim().toLowerCase()}`;

export const isFirstTimeOnDevice = async (email) =>
  (await AsyncStorage.getItem(deviceSeenKey(email))) == null;

export const isOtpTrusted = async (email) => {
  const until = Number((await AsyncStorage.getItem(trustUntilKey(email))) || "0");
  return until > Date.now();
};

export const markDeviceSeen = async (email) =>
  AsyncStorage.setItem(deviceSeenKey(email), "1");

export const setOtpTrust = async (email, days = 30) =>
  AsyncStorage.setItem(trustUntilKey(email), String(Date.now() + days * 86400000));