// utils/sessionEvents.js

let sessionExpiredHandler = null;
let handlingSessionExpiry = false;

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

export function clearSessionExpiredHandler() {
  sessionExpiredHandler = null;
}

export async function notifySessionExpired() {
  if (handlingSessionExpiry) return;

  handlingSessionExpiry = true;

  try {
    if (sessionExpiredHandler) {
      await sessionExpiredHandler();
    }
  } finally {
    setTimeout(() => {
      handlingSessionExpiry = false;
    }, 1000);
  }
}
