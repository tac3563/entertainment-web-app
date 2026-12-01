import "server-only";
import { headers } from "next/headers";
import { site } from "@/config/site";
import { getSavedRegion } from "@/lib/preferences";

const COUNTRY_CODE = /^[A-Z]{2}$/;
// `fallback: "none"` returns undefined for codes it can't name, rather than echoing them back.
const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });

function nameOf(code: string): string | undefined {
  try {
    return names.of(code);
  } catch {
    return undefined;
  }
}

/** An ISO country code, or null for anything else (including `ZZ`, "Unknown Region"). */
function toCode(value: string | string[] | undefined | null): string | null {
  const code = (Array.isArray(value) ? value[0] : value)?.trim().toUpperCase();
  return code && COUNTRY_CODE.test(code) && code !== "ZZ" && nameOf(code) ? code : null;
}

/**
 * The country to show where-to-watch options for, in order: `?region=` (so a shared link shows what
 * the sender saw), the country the visitor last picked, the country Vercel detects from their IP,
 * then the site default.
 */
export async function resolveRegion(requested: string | string[] | undefined): Promise<string> {
  const picked = toCode(requested) ?? toCode(await getSavedRegion());
  if (picked) return picked;
  const detected = toCode((await headers()).get("x-vercel-ip-country"));
  return detected ?? site.defaultRegion;
}

export function regionName(code: string): string {
  return nameOf(code) ?? code;
}
