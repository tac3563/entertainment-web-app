import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Suspense, ViewTransition } from "react";
import { RoomsCount } from "@/components/rooms-count";
import { ServicesCount } from "@/components/services-count";
import { SiteHeader } from "@/components/site-header";
import { TabBar } from "@/components/tab-bar";
import { site } from "@/config/site";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: site.title, template: `%s · ${site.title}` },
  description: site.description,
  // On Vercel, image URLs resolve against the production or branch URL without a metadataBase.
  openGraph: { siteName: site.title, type: "website", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
  // Added to an iPhone's home screen: opens full screen, under an opaque black status bar.
  appleWebApp: { capable: true, title: site.title, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#0a0c12",
  colorScheme: "dark",
  // Lets the tab bar's safe-area padding work, so it sits above the iPhone home indicator.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${geist.variable} ${geistMono.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-fg px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        <div className="container-page flex min-h-dvh flex-col gap-14 pt-6 pb-28 md:pb-16">
          <SiteHeader
            servicesCount={
              <Suspense fallback={null}>
                <ServicesCount />
              </Suspense>
            }
            roomsCount={
              <Suspense fallback={null}>
                <RoomsCount />
              </Suspense>
            }
          />
          {/* At least a screen tall, so content that fills in on the client (My cue, picks) never shifts the footer in view. */}
          <main id="main" className="flex min-h-dvh flex-1 flex-col gap-14">
            {/* Only navigations from links tagged "page" animate. Filter changes, Suspense reveals
                and refreshes have no type, so they don't. The header stays put. */}
            <ViewTransition default={{ page: "page-fade", default: "none" }}>{children}</ViewTransition>
          </main>
          <footer className="flex flex-wrap justify-between gap-3 border-t border-line pt-6 text-meta text-muted">
            <span>This product uses the TMDb API but is not endorsed or certified by TMDb.</span>
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="hover:text-fg">
              Data from TMDb
            </a>
          </footer>
        </div>
        <TabBar
          roomsCount={
            <Suspense fallback={null}>
              <RoomsCount />
            </Suspense>
          }
        />
        {/* Real visitors' Core Web Vitals, reported to Vercel (turn on Speed Insights in the project). */}
        <SpeedInsights />
      </body>
    </html>
  );
}
