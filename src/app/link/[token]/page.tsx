import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LinkThisDevice } from "@/components/link-this-device";
import { Spinner } from "@/components/spinner";
import { isDeviceLinkLive } from "@/lib/device-links";

export const metadata: Metadata = {
  title: "Use your lists here",
  description: "Share your Cue lists between devices, no account needed.",
  // One-time private links. Nothing here is worth indexing.
  robots: { index: false },
};

/**
 * Links are made at runtime, so none can be prerendered. Cache Components still needs one param to
 * check the route at build time; this placeholder isn't a real link and renders as expired.
 */
export function generateStaticParams() {
  return [{ token: "placeholder" }];
}

export default function DeviceLinkPage({ params }: PageProps<"/link/[token]">) {
  return (
    <section className="link-page flex max-w-xl flex-col items-start gap-5 py-10">
      <Suspense fallback={<Spinner size={28} label="Checking the link" className="text-fg-soft" />}>
        <DeviceLink params={params} />
      </Suspense>
    </section>
  );
}

async function DeviceLink({ params }: Pick<PageProps<"/link/[token]">, "params">) {
  // Links expire: check at request time, never from a cache.
  await connection();
  const { token } = await params;

  let live: boolean;
  try {
    live = await isDeviceLinkLive(token);
  } catch (error) {
    console.error("Couldn't check a device link:", error);
    return <Notice title="Linking isn't available right now" body="Try the link again in a moment." />;
  }
  if (!live) {
    return (
      <Notice
        title="This link has run out"
        body="Links work once, for 15 minutes. On your other device, open My cue and choose “Use these lists on another device” for a new one."
      />
    );
  }

  return (
    <>
      <h1 className="font-display text-display-md leading-none font-extrabold tracking-display">Use your lists here?</h1>
      <p className="text-fg-soft">
        This device will share lists and rooms with the device that made this link. Anything already saved here is added to them, and
        changes on either show up on both.
      </p>
      <LinkThisDevice token={token} />
    </>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <>
      <h1 className="font-display text-display-md leading-none font-extrabold tracking-display">{title}</h1>
      <p className="text-muted">{body}</p>
      <Link href="/watchlist" className="flex min-h-12 items-center rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-103 active:scale-95">
        Go to my list
      </Link>
    </>
  );
}
