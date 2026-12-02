"use client";

import Image, { type ImageLoader } from "next/image";
import { useState } from "react";

const TMDB_IMAGES = "https://image.tmdb.org/t/p";

// TMDb serves fixed backdrop widths, so pick the smallest one that covers the requested width.
// This skips Next's optimiser entirely: TMDb's CDN already resizes.
// w780 also serves Next's 828 step, where a 300px card lands on a ~2.6x phone screen: at worst
// 94% of the pixels asked for, which can't be seen, at under half the bytes of w1280. Anything
// asking for 1080 or more keeps w1280, so no screen gets a visibly softer image.
const tmdbLoader: ImageLoader = ({ src, width }) => {
  const size = width <= 300 ? "w300" : width <= 828 ? "w780" : "w1280";
  return `${TMDB_IMAGES}/${size}${src}`;
};

type TmdbImageProps = {
  path: string | null;
  alt: string;
  sizes: string;
  /** The page's largest image (its LCP element), so it loads first. */
  priority?: boolean;
  /**
   * Send it through Next's image optimiser, as AVIF or WebP at exactly the size needed, instead of
   * TMDb's JPEGs. Costs an optimisation per new image, so only for LCP images: the home hero and
   * title backdrops. TMDb lets each one be cached for a year, so a title is optimised once.
   */
  optimise?: boolean;
  className?: string;
};

export function TmdbImage({ path, alt, sizes, priority, optimise, className = "" }: TmdbImageProps) {
  // Past Vercel's monthly optimisation allowance, new images fail with a 402: load those straight
  // from TMDb instead, so going over the allowance only costs bytes, never the image.
  const [optimiserFailed, setOptimiserFailed] = useState(false);
  const useOptimiser = optimise && !optimiserFailed;

  if (!path) {
    return (
      <div
        className={`absolute inset-0 bg-[radial-gradient(90%_70%_at_78%_18%,rgb(164_173_255/0.18),transparent_60%)] bg-raised ${className}`}
        aria-hidden
      />
    );
  }

  return (
    <Image
      // The largest backdrop as the source: the optimiser makes each smaller size from it.
      {...(useOptimiser ? { src: `${TMDB_IMAGES}/w1280${path}` } : { loader: tmdbLoader, src: path })}
      onError={useOptimiser ? () => setOptimiserFailed(true) : undefined}
      alt={alt}
      fill
      sizes={sizes}
      // The LCP image: fetched straight away, ahead of others (Next 16's replacement for \`priority\`).
      loading={priority ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      className={`object-cover ${className}`}
    />
  );
}

// Logos come in a different set of widths from backdrops.
const tmdbLogoLoader: ImageLoader = ({ src, width }) => {
  const size = width <= 45 ? "w45" : width <= 92 ? "w92" : "w154";
  return `https://image.tmdb.org/t/p/${size}${src}`;
};

/** A square logo, e.g. a streaming service's, at a fixed size in CSS pixels. */
export function TmdbLogo({ path, size, className = "" }: { path: string; size: number; className?: string }) {
  return <Image loader={tmdbLogoLoader} src={path} alt="" width={size} height={size} className={className} />;
}

// Portraits come in their own widths too. w185 also serves the 200 step (see next.config.ts), where
// a 112px cast photo lands on a 1.75x screen, rather than jumping to h632 at five times the bytes.
const tmdbProfileLoader: ImageLoader = ({ src, width }) => `https://image.tmdb.org/t/p/${width <= 200 ? "w185" : "h632"}${src}`;

/** A person's portrait, filling its (positioned) parent. A plain tile when there's no photo. */
export function TmdbProfile({ path, alt, sizes, priority, className = "" }: TmdbImageProps) {
  if (!path) {
    return <div className={`absolute inset-0 bg-raised ${className}`} aria-hidden />;
  }
  return (
    <Image
      loader={tmdbProfileLoader}
      src={path}
      alt={alt}
      fill
      sizes={sizes}
      // The LCP image: fetched straight away, ahead of others (Next 16's replacement for \`priority\`).
      loading={priority ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      className={`object-cover ${className}`}
    />
  );
}
