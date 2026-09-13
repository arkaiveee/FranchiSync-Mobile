import Constants from "expo-constants";
import { getItem, removeItem } from "../utils/storage";
import { Platform } from "react-native";

// Uses Expo's built-in env system (no @env / react-native-dotenv needed).
// EXPO_PUBLIC_ prefixed vars are inlined at build time by Metro/EAS,
// so they work identically in dev and in TestFlight/production builds.
export const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function getDeviceToken() {
  return await getItem("device_token");
}

export async function clearDeviceToken() {
  try {
    await removeItem("device_token");
  } catch (e) {
    console.log("Failed to clear device token:", e);
  }
}

export async function apiFetch(path, options = {}) {
  const token = await getDeviceToken();

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Client": "mobile",
      ...(token ? { "x-device-token": token } : {}),
      ...(options.headers || {}),
    },
  });
  let data = null;
  try { data = await res.json(); } catch {}

  if (!res.ok) {
    const err = new Error(data?.message || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
