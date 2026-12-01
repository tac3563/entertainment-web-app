"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How often to check for other people's votes while the room is open on screen. */
const INTERVAL_MS = 4000;

// Live enough for a group voting at the same time, with no websocket service to run. It only
// polls while the tab is visible, and catches up straight away when you come back to it.
export function RoomRefresher() {
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      stop();
      timer = setInterval(() => router.refresh(), INTERVAL_MS);
    };
    const stop = () => timer && clearInterval(timer);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        start();
      } else {
        stop();
      }
    };

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  return null;
}
