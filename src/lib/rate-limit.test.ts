import { describe, expect, it } from "vitest";
import { networkOf, visitorKey, windowStart } from "@/lib/rate-limit";

function headersOf(values: Record<string, string>) {
  return new Headers(values);
}

describe("rate limit visitors", () => {
  it("prefers x-real-ip, then the first x-forwarded-for address", () => {
    const real = visitorKey(headersOf({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }));
    const forwarded = visitorKey(headersOf({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
    expect(real).toBe(forwarded);
  });

  it("never returns the IP itself", () => {
    const key = visitorKey(headersOf({ "x-real-ip": "203.0.113.7" }));
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain("203");
  });

  it("can't identify a visitor without an IP", () => {
    expect(visitorKey(headersOf({}))).toBeNull();
  });

  it("doesn't count this machine, so local runs and tests aren't limited", () => {
    expect(visitorKey(headersOf({ "x-forwarded-for": "127.0.0.1" }))).toBeNull();
    expect(visitorKey(headersOf({ "x-forwarded-for": "::1" }))).toBeNull();
    expect(visitorKey(headersOf({ "x-forwarded-for": "::ffff:127.0.0.1" }))).toBeNull();
  });

  it("counts a whole IPv6 /64 as one visitor", () => {
    expect(networkOf("2001:db8:aa:bb:1:2:3:4")).toBe("2001:db8:aa:bb");
    expect(networkOf("2001:0db8:00aa:00bb::9")).toBe("2001:db8:aa:bb");
    expect(networkOf("2001:db8::1")).toBe("2001:db8:0:0");
    expect(networkOf("::1")).toBe("0:0:0:0");
    expect(visitorKey(headersOf({ "x-real-ip": "2001:db8:aa:bb::1" }))).toBe(visitorKey(headersOf({ "x-real-ip": "2001:db8:aa:bb:ffff::2" })));
  });

  it("leaves IPv4 addresses as they are", () => {
    expect(networkOf("203.0.113.7")).toBe("203.0.113.7");
  });
});

describe("rate limit windows", () => {
  it("puts times in the same fixed window until it ends", () => {
    const minute = 60_000;
    expect(windowStart(10 * minute + 5, 10 * minute)).toEqual(windowStart(19 * minute, 10 * minute));
    expect(windowStart(20 * minute, 10 * minute).getTime()).toBe(20 * minute);
  });
});
