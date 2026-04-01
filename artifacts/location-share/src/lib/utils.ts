import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function countryCodeToFlag(countryCode: string | null | undefined): string {
  if (!countryCode || countryCode.length !== 2) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

export function getOrCreateDeviceId(): string {
  let deviceId = localStorage.getItem("loc_device_id");
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    localStorage.setItem("loc_device_id", deviceId);
  }
  return deviceId;
}

export function getStoredGroupId(): number | null {
  const stored = localStorage.getItem("loc_group_id");
  if (!stored) return null;
  const parsed = parseInt(stored, 10);
  return isNaN(parsed) ? null : parsed;
}

export function setStoredGroupId(groupId: number): void {
  localStorage.setItem("loc_group_id", String(groupId));
}

export function getStoredUserId(): number | null {
  const stored = localStorage.getItem("loc_user_id");
  if (!stored) return null;
  const parsed = parseInt(stored, 10);
  return isNaN(parsed) ? null : parsed;
}

export function setStoredUserId(userId: number): void {
  localStorage.setItem("loc_user_id", String(userId));
}
