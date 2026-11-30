"use server";

import { cookies } from "next/headers";
import { COOKIE_OPTIONS, parseServiceIds, REGION_COOKIE, SERVICES_COOKIE } from "@/lib/preferences";

export type SaveServicesResult = { saved: number } | null;

const COUNTRY_CODE = /^[A-Z]{2}$/;

export async function saveServices(_previous: SaveServicesResult, form: FormData): Promise<SaveServicesResult> {
  const ids = parseServiceIds(form.getAll("service").join(","));
  const jar = await cookies();
  if (ids.length > 0) jar.set(SERVICES_COOKIE, ids.join(","), COOKIE_OPTIONS);
  else jar.delete(SERVICES_COOKIE);

  const region = String(form.get("region") ?? "").toUpperCase();
  if (COUNTRY_CODE.test(region)) jar.set(REGION_COOKIE, region, COOKIE_OPTIONS);
  return { saved: ids.length };
}

/** Remember a country picked from any country menu, so it carries across pages. */
export async function saveRegion(region: string) {
  const code = region.toUpperCase();
  if (COUNTRY_CODE.test(code)) (await cookies()).set(REGION_COOKIE, code, COOKIE_OPTIONS);
}
