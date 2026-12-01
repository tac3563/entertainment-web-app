"use server";

import { headers } from "next/headers";
import QRCode from "qrcode";
import { createDeviceLink, redeemDeviceLink } from "@/lib/device-links";
import { isRateLimited, LIMITS, RATE_LIMITED } from "@/lib/rate-limit";

export type DeviceLinkState =
  | { status: "ready"; url: string; qrSvg: string; expiresAt: number }
  | { status: "error"; error: string }
  | null;

export type LinkDeviceResult = { status: "linked" } | { status: "error"; error: string };

const UNAVAILABLE = "Linking devices isn't available right now. Try again in a moment.";

/** This site's address as the visitor reached it, so a link made on a preview opens that preview. */
async function origin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

/** A one-time link (and its QR code) for opening this browser's lists on another device. */
export async function createDeviceLinkAction(): Promise<DeviceLinkState> {
  if (await isRateLimited(LIMITS.deviceLinkCreate)) return { status: "error", error: RATE_LIMITED };
  try {
    const { token, expiresAt } = await createDeviceLink();
    const url = `${await origin()}/link/${token}`;
    const qrSvg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#0a0c12", light: "#eef0f6" } });
    return { status: "ready", url, qrSvg, expiresAt: expiresAt.getTime() };
  } catch (error) {
    console.error("Couldn't make a device link:", error);
    return { status: "error", error: UNAVAILABLE };
  }
}

/** Use a link on this device. */
export async function linkThisDevice(token: string): Promise<LinkDeviceResult> {
  if (await isRateLimited(LIMITS.deviceLinkRedeem)) return { status: "error", error: RATE_LIMITED };
  try {
    if (await redeemDeviceLink(token)) return { status: "linked" };
    return { status: "error", error: "This link has expired or has already been used. Make a new one on your other device." };
  } catch (error) {
    console.error("Couldn't link a device:", error);
    return { status: "error", error: UNAVAILABLE };
  }
}
