"use client";

import { useActionState } from "react";
import { type LinkDeviceResult, linkThisDevice } from "@/app/link/actions";
import { Spinner } from "@/components/spinner";

/** The button on a device link's page. Only a click uses the link, never just opening it. */
export function LinkThisDevice({ token }: { token: string }) {
  const [result, action, pending] = useActionState(async (): Promise<LinkDeviceResult | null> => {
    const outcome = await linkThisDevice(token);
    // A full load, not a client navigation: the lists sync from the shared copy as the page starts.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
    if (outcome.status === "linked") window.location.assign("/watchlist");
    return outcome;
  }, null);
  const linked = result?.status === "linked";

  return (
    <form action={action} className="link-this-device flex flex-col items-start gap-4">
      {result?.status === "error" && (
        <p role="alert" className="text-accent-soft">
          {result.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || linked}
        className="flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-accent px-6 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-102 active:scale-95 disabled:cursor-wait disabled:opacity-70"
      >
        {(pending || linked) && <Spinner size={16} />}
        {linked ? "Linked. Opening My cue…" : "Use my lists here"}
      </button>
    </form>
  );
}
