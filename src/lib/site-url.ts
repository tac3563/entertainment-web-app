/**
 * The site's public address, for links that must be absolute (the sitemap, robots.txt). Vercel
 * provides the production domain; locally it's the dev server.
 */
export function siteUrl(): string {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return production ? `https://${production}` : "http://localhost:3000";
}
