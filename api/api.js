import { getItem, setItem, removeItem } from "../utils/storage";
import { Platform } from "react-native";
import { notifySessionExpired } from "../utils/sessionEvents";

export const API_URL = process.env.EXPO_PUBLIC_API_URL;

console.log("MOBILE API URL:", API_URL);

async function getDeviceId() {
  let deviceId = await getItem("device_id");

  if (!deviceId) {
    deviceId = `${Platform.OS}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`;

    await setItem("device_id", deviceId);
  }

  return deviceId;
}

async function getMobileSession() {
  return await getItem("mobile_session");
}

export async function saveMobileSession(token) {
  if (!token) return;

  await setItem("mobile_session", token);
}

export async function clearMobileSession() {
  try {
    await removeItem("mobile_session");
  } catch (e) {
    console.log("Failed to clear mobile session:", e);
  }
}

export async function apiFetch(path, options = {}) {
  const deviceId = await getDeviceId();
  const mobileSession = await getMobileSession();
  console.log("🌐 API REQUEST:", {
    method: options.method || "GET",
    url: `${API_URL}${path}`,
    deviceId,
    hasMobileSession: !!mobileSession,
  });

  const res = await fetch(`${API_URL}${path}`, {
    ...options,

    headers: {
      "Content-Type": "application/json",
      "X-Client": "mobile",
      "X-Device-ID": deviceId,
      "X-Device-Platform": Platform.OS,

      ...(mobileSession
        ? {
            "X-Mobile-Session": mobileSession,
          }
        : {}),

      ...(options.headers || {}),
    },
  });

  console.log("🌐 API RESPONSE:", {
    path,
    status: res.status,
    ok: res.ok,
  });

  let data = null;

  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    if (res.status === 401 && mobileSession) {
      console.log("🚪 MOBILE SESSION REJECTED - REDIRECTING TO LOGIN", {
        status: res.status,
        message: data?.message,
        sessionExpired: data?.sessionExpired,
      });

      await clearMobileSession();
      await notifySessionExpired();
    }

    const err = new Error(data?.message || data?.error || "Request failed");

    err.status = res.status;
    err.data = data;

    throw err;
  }

  return data;
}
