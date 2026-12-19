import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { ReactNode } from "react";
import { site } from "@/config/site";
import { listTitle, type SharedList } from "@/lib/shared-lists";
import { getMediaItem, getTitle, getTrending } from "@/lib/tmdb";
import { kindLabel, type MediaKind } from "@/types/media";

// Link preview images (Open Graph): what WhatsApp, iMessage, Slack and social posts show for a
// shared link. Rendered by `next/og`, which supports inline styles and flexbox only (every element
// with more than one child needs `display: flex`), and needs real font files, not `next/font`.

export const OG_SIZE = { width: 1200, height: 630 };

// next/og only makes PNGs, which run to 1–2MB over a photo backdrop. Some apps (WhatsApp in
// particular) skip previews that large, so they're re-encoded as JPEG, around a tenth of the size.
const JPEG_QUALITY = 82;

// A layer covering the whole image. next/og ignores the `inset` shorthand, so it's spelled out.
const FILL = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" } as const;

// The theme's colours, written out because the renderer can't read CSS variables.
const COLOR = {
  bg: "#0a0c12",
  fg: "#eef0f6",
  soft: "#c3c8d6",
  muted: "#9aa1b5",
  accent: "#a4adff",
};

let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 800 }[]> | undefined;

// Read once per server instance and reused, since every image needs them.
function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/BricolageGrotesque-ExtraBold.ttf")).then((data) => ({
      name: "Bricolage Grotesque",
      data,
      weight: 800 as const,
    })),
    readFile(join(process.cwd(), "assets/fonts/GeistMono-Medium.ttf")).then((data) => ({
      name: "Geist Mono",
      data,
      weight: 500 as const,
    })),
  ]);
  return fonts;
}

async function render(children: ReactNode) {
  const png = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: COLOR.bg,
          color: COLOR.fg,
          fontFamily: "Geist Mono",
        }}
      >
        {children}
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

/** The site's logo mark (three shortening bars) and name, as in the header. */
function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ width: 44, height: 8, borderRadius: 4, background: COLOR.accent }} />
        <div style={{ width: 30, height: 8, borderRadius: 4, background: COLOR.accent, opacity: 0.65 }} />
        <div style={{ width: 18, height: 8, borderRadius: 4, background: COLOR.accent, opacity: 0.35 }} />
      </div>
      <div style={{ fontFamily: "Bricolage Grotesque", fontSize: 44, letterSpacing: -1.5 }}>{site.name}</div>
    </div>
  );
}

function backdropUrl(path: string) {
  return `https://image.tmdb.org/t/p/w1280${path}`;
}

/** Long titles get smaller type, so they fit in two lines. */
function titleSize(title: string) {
  if (title.length <= 16) return 104;
  if (title.length <= 28) return 84;
  return 66;
}

/** The preview for a title page: its backdrop, title and the basics. */
export async function titleImage(kind: MediaKind, params: Promise<{ id: string }>) {
  const { id } = await params;
  const title = /^\d{1,10}$/.test(id) ? await getTitle(kind, Number(id)) : null;
  if (!title) return siteImage();

  const meta = [title.year, kindLabel(title.kind), ...title.genres.slice(0, 2)].filter(Boolean);

  return render(
    <>
      {title.backdropPath && (
        // eslint-disable-next-line @next/next/no-img-element -- next/og renders <img>, not next/image.
        <img
          src={backdropUrl(title.backdropPath)}
          alt=""
          width={OG_SIZE.width}
          height={OG_SIZE.height}
          style={{ ...FILL, objectFit: "cover" }}
        />
      )}
      {/* The same left and bottom fades as the site's hero, so the text reads on any backdrop.
          Two layers: next/og draws only the first of several gradients in one backgroundImage. */}
      <div
        style={{
          ...FILL,
          display: "flex",
          backgroundImage: "linear-gradient(90deg, rgba(10,12,18,0.96) 0%, rgba(10,12,18,0.78) 45%, rgba(10,12,18,0.15) 85%)",
        }}
      />
      <div
        style={{
          ...FILL,
          display: "flex",
          backgroundImage: "linear-gradient(0deg, rgba(10,12,18,0.92) 0%, rgba(10,12,18,0) 60%)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          padding: "56px 64px",
        }}
      >
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 860 }}>
          <div
            style={{
              fontFamily: "Bricolage Grotesque",
              fontSize: titleSize(title.title),
              lineHeight: 0.95,
              letterSpacing: -3,
              // Clamping needs block layout in next/og, not flex.
              display: "block",
              lineClamp: 2,
            }}
          >
            {title.title}
          </div>
          <div style={{ display: "flex", gap: 22, fontSize: 26, color: COLOR.soft }}>
            {/* next/og needs an explicit display on every item here, or it refuses the whole image. */}
            {meta.map((part) => (
              <div key={String(part)} style={{ display: "flex" }}>
                {part}
              </div>
            ))}
            {title.rating && (
              // The star is drawn: neither font file has a ★, and next/og would try to download one.
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <svg width="22" height="22" viewBox="0 0 24 24">
                  <path
                    d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
                    fill={COLOR.accent}
                  />
                </svg>
                {title.rating}
              </div>
            )}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: COLOR.accent }}>Trailer and where to watch on {site.title}</div>
        </div>
      </div>
    </>,
  );
}

/** The default preview for every other page: the brand, the question it answers, and what's trending. */
export async function siteImage() {
  const backdrops = (await getTrending())
    .map((item) => item.backdropPath)
    .filter((path) => path !== null)
    .slice(0, 3);

  return render(
    <>
      <div
        style={{
          ...FILL,
          display: "flex",
          backgroundImage: "radial-gradient(70% 90% at 85% 10%, rgba(164,173,255,0.22), rgba(10,12,18,0) 70%)",
        }}
      />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", width: "100%", padding: "56px 64px", gap: 40 }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontFamily: "Bricolage Grotesque", fontSize: 88, lineHeight: 0.95, letterSpacing: -3, maxWidth: 900 }}>
            What should we watch tonight?
          </div>
          <div style={{ display: "flex", fontSize: 26, color: COLOR.soft }}>
            Where it&apos;s streaming, trailers, and a list for later.
          </div>
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: "auto" }}>
          {backdrops.map((path) => (
            // eslint-disable-next-line @next/next/no-img-element -- next/og renders <img>, not next/image.
            <img
              key={path}
              src={backdropUrl(path)}
              alt=""
              width={344}
              height={150}
              style={{ width: 344, height: 150, objectFit: "cover", borderRadius: 18 }}
            />
          ))}
        </div>
      </div>
    </>,
  );
}

/** The preview for a shared list: whose list, how many titles, and a grid of the first few. */
export async function listImage(lists: SharedList[]) {
  if (lists.length === 0) return siteImage();

  const titles = lists.flatMap((list) => list.titles).slice(0, 12);
  const items = (await Promise.all(titles.map((t) => getMediaItem(t.kind, t.id)))).filter((item) => item !== null);
  const backdrops = items
    .map((item) => item.backdropPath)
    .filter((path) => path !== null)
    .slice(0, 4);
  const count = lists.reduce((sum, list) => sum + list.titles.length, 0);
  const heading = lists.length === 1 ? listTitle(lists[0].name) : `${lists.length} lists to compare`;

  return render(
    <>
      <div
        style={{
          ...FILL,
          display: "flex",
          backgroundImage: "radial-gradient(70% 90% at 15% 90%, rgba(164,173,255,0.18), rgba(10,12,18,0) 70%)",
        }}
      />
      <div style={{ position: "relative", display: "flex", width: "100%", padding: "56px 64px", gap: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 470 }}>
          <Brand />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontFamily: "Bricolage Grotesque", fontSize: 76, lineHeight: 0.95, letterSpacing: -3, display: "block", lineClamp: 2 }}>
              {heading}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: COLOR.soft }}>
              {`${count} ${count === 1 ? "film or series" : "films and series"}`}
            </div>
            <div style={{ display: "flex", fontSize: 24, color: COLOR.accent }}>Where to watch them on {site.title}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, width: 554, alignContent: "center" }}>
          {backdrops.map((path) => (
            // eslint-disable-next-line @next/next/no-img-element -- next/og renders <img>, not next/image.
            <img
              key={path}
              src={backdropUrl(path)}
              alt=""
              width={269}
              height={168}
              style={{ width: 269, height: 168, objectFit: "cover", borderRadius: 18 }}
            />
          ))}
        </div>
      </div>
    </>,
  );
}
