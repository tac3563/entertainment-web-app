// A stand-in for one visitor's request in database tests: the cookies and headers that
// `next/headers` would read, set per test. Wired up by `vi.mock` in test/db-setup.ts.

const jar = new Map<string, string>();
let requestHeaders = new Headers();

export const request = {
  /** Start as a new visitor: no cookies, and this IP (none by default, which skips rate limits). */
  reset(ip?: string) {
    jar.clear();
    requestHeaders = new Headers(ip ? { "x-real-ip": ip } : {});
  },
  cookie(name: string): string | undefined {
    return jar.get(name);
  },
  setCookie(name: string, value: string) {
    jar.set(name, value);
  },
};

export async function cookies() {
  return {
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) as string } : undefined),
    set: (name: string, value: string) => {
      jar.set(name, value);
    },
  };
}

export async function headers() {
  return requestHeaders;
}
