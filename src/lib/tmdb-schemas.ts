import "server-only";
import { z } from "zod";

// What we rely on from TMDb's responses, checked at runtime. TMDb is an outside API, so a field
// we expect can be missing or null. Each schema lists only the fields we use (the rest are
// stripped). Optional strings and numbers are `nullish`, and the mappers in `tmdb.ts` pick defaults.

/**
 * An array that drops items failing `item` rather than failing the whole response. One odd search
 * result shouldn't take down the page.
 */
function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).transform((items) =>
    items.flatMap((value) => {
      const parsed = item.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    }),
  );
}

export const resultSchema = z.object({
  id: z.number().int(),
  /** Only on mixed lists (trending, search): `movie`, `tv` or `person`. */
  media_type: z.string().nullish(),
  title: z.string().nullish(),
  name: z.string().nullish(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  overview: z.string().nullish(),
  vote_average: z.number().nullish(),
  vote_count: z.number().nullish(),
  genre_ids: z.array(z.number()).nullish(),
  popularity: z.number().nullish(),
});

export const pageSchema = z.object({
  results: lenientArray(resultSchema),
  total_results: z.number().nullish(),
  total_pages: z.number().nullish(),
});

const genreSchema = z.object({ id: z.number(), name: z.string() });

export const genresSchema = z.object({ genres: lenientArray(genreSchema) });

export const providerSchema = z.object({
  provider_id: z.number(),
  provider_name: z.string(),
  logo_path: z.string().nullish(),
  // Sorts last when missing.
  display_priority: z.number().catch(999),
  /** Only on the `/watch/providers` lists: the service's rank in each country. */
  display_priorities: z.record(z.string(), z.number()).nullish(),
});

export const providerListSchema = z.object({ results: lenientArray(providerSchema) });

const watchRegionSchema = z.object({
  link: z.string().catch(""),
  flatrate: lenientArray(providerSchema).optional(),
  free: lenientArray(providerSchema).optional(),
  ads: lenientArray(providerSchema).optional(),
  rent: lenientArray(providerSchema).optional(),
  buy: lenientArray(providerSchema).optional(),
});

/** Where to watch, keyed by country code. An unreadable block means no options rather than an error. */
export const watchProvidersSchema = z.object({
  results: z.record(z.string(), watchRegionSchema).catch({}),
});

const videoSchema = z.object({
  key: z.string(),
  name: z.string().catch(""),
  site: z.string(),
  type: z.string(),
  official: z.boolean().catch(false),
  iso_639_1: z.string().nullish(),
  published_at: z.string().catch(""),
});

export const videosSchema = z.object({ results: lenientArray(videoSchema) });

/** Movies: age ratings by country, under each release (theatrical, digital and so on). */
const releaseDatesSchema = z.object({
  results: lenientArray(
    z.object({
      iso_3166_1: z.string(),
      release_dates: lenientArray(z.object({ certification: z.string().catch(""), type: z.number().catch(0) })),
    }),
  ),
});

/** TV: one age rating per country. */
const contentRatingsSchema = z.object({
  results: lenientArray(z.object({ iso_3166_1: z.string(), rating: z.string().catch("") })),
});

/** Who's in it. TV's `aggregate_credits` lists every season's cast, with roles in place of character. */
const castMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  profile_path: z.string().nullish(),
  character: z.string().nullish(),
  roles: lenientArray(z.object({ character: z.string().catch("") })).nullish(),
  order: z.number().catch(999),
});

const creditsSchema = z.object({ cast: lenientArray(castMemberSchema).catch([]) });

export const detailsSchema = resultSchema.extend({
  genres: lenientArray(genreSchema).nullish(),
  tagline: z.string().nullish(),
  runtime: z.number().nullish(),
  number_of_seasons: z.number().nullish(),
  number_of_episodes: z.number().nullish(),
  /** TV only, e.g. "Miniseries" or "Scripted". */
  type: z.string().nullish(),
  /** TV only, e.g. "Returning Series", "Ended" or "Canceled". */
  status: z.string().nullish(),
  release_dates: releaseDatesSchema.nullish().catch(null),
  credits: creditsSchema.nullish().catch(null),
  aggregate_credits: creditsSchema.nullish().catch(null),
  recommendations: z.object({ results: lenientArray(resultSchema) }).nullish().catch(null),
  content_ratings: contentRatingsSchema.nullish().catch(null),
  // Only when asked for with `append_to_response`. A broken block just means it's left out.
  "watch/providers": watchProvidersSchema.nullish().catch(null),
  videos: videosSchema.nullish().catch(null),
});

/** A search result that may be a person, with the titles they're best known for. */
export const multiResultSchema = resultSchema.extend({
  profile_path: z.string().nullish(),
  known_for_department: z.string().nullish(),
  known_for: lenientArray(resultSchema).nullish().catch(null),
});

export const multiPageSchema = z.object({
  results: lenientArray(multiResultSchema),
  total_results: z.number().nullish(),
  total_pages: z.number().nullish(),
});

/** One film or series a person was in or worked on. */
const creditSchema = resultSchema.extend({
  character: z.string().nullish(),
  job: z.string().nullish(),
  department: z.string().nullish(),
  episode_count: z.number().nullish(),
});

export const personSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  biography: z.string().nullish(),
  birthday: z.string().nullish(),
  deathday: z.string().nullish(),
  place_of_birth: z.string().nullish(),
  profile_path: z.string().nullish(),
  known_for_department: z.string().nullish(),
  // Only when asked for with `append_to_response`. A broken block just means no credits.
  combined_credits: z
    .object({ cast: lenientArray(creditSchema).catch([]), crew: lenientArray(creditSchema).catch([]) })
    .nullish()
    .catch(null),
});

export const regionsSchema = z.object({
  results: lenientArray(z.object({ iso_3166_1: z.string() })),
});

export type TmdbResult = z.output<typeof resultSchema>;
export type TmdbMultiResult = z.output<typeof multiResultSchema>;
export type TmdbCredit = z.output<typeof creditSchema>;
export type TmdbProvider = z.output<typeof providerSchema>;
export type TmdbWatchRegion = z.output<typeof watchRegionSchema>;
export type TmdbVideos = z.output<typeof videosSchema>;
export type TmdbVideo = TmdbVideos["results"][number];
