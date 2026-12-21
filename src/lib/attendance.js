import { ATTENDANCE_SLOTS } from "../config";

// Attendance can be marked any time between these hours, IST.
// Keep in sync with open_hour / close_hour in the mark_attendance()
// Postgres function (the real enforcement lives there).
export const ATTENDANCE_OPEN_HOUR = 8;   // 8:00 AM
export const ATTENDANCE_CLOSE_HOUR = 22; // 10:00 PM

// ---- date helpers ----
export function pad2(n) {
  return String(n).padStart(2, "0");
}
export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export function daysInMonth(year, monthIndex0) {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

// Current hour in India, regardless of the device's own timezone.
function istHour(now) {
  return Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(now)
  ) % 24;
}

// Format a timestamp as "09:42 AM" in IST.
export function formatPunchTime(iso) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).toUpperCase();
}

// ---- punch-window logic (CLIENT-SIDE HINT ONLY) ----
// Decides whether the button looks clickable. The real check (database
// clock, not the device's) lives in mark_attendance() in Postgres.
export function getSlotStatus(slot, attendanceForDay, now = new Date()) {
  const cfg = ATTENDANCE_SLOTS[slot];
  if (!cfg) return { open: false, status: "unknown", message: "" };

  if (attendanceForDay?.[slot]) {
    return { open: false, status: "done", message: `Marked at ${attendanceForDay[slot]}` };
  }

  const h = istHour(now);
  if (h < ATTENDANCE_OPEN_HOUR) {
    return { open: false, status: "too-early", message: "Opens at 8:00 AM" };
  }
  if (h >= ATTENDANCE_CLOSE_HOUR) {
    return { open: false, status: "missed", message: "Closed for today (window ended 10:00 PM)" };
  }
  return { open: true, status: "open", message: "You can mark attendance now" };
}

export function formatSlotTime(cfg) {
  const h = cfg.hour % 12 === 0 ? 12 : cfg.hour % 12;
  const ampm = cfg.hour >= 12 ? "PM" : "AM";
  return `${h}:${pad2(cfg.minute)} ${ampm}`;
}

// ---- geolocation reading (the actual geofence math happens
// server-side inside mark_attendance(); the client only reads and
// forwards raw coordinates) ----
export function getCurrentPosition(options = { enableHighAccuracy: true, timeout: 10000 }) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported on this device/browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(err),
      options
    );
  });
}

// ---- salary ----
export function nextSalaryDate(salaryCreditDay, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  let candidate = new Date(year, month, salaryCreditDay);
  if (candidate < now) candidate = new Date(year, month + 1, salaryCreditDay);
  return candidate;
}

export function formatDate(d) {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}