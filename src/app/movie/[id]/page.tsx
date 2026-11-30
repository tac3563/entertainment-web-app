import { TitlePage, titleMetadata, titleStaticParams } from "@/components/title-page";

export function generateStaticParams() {
  return titleStaticParams("movie");
}

export function generateMetadata({ params }: PageProps<"/movie/[id]">) {
  return titleMetadata("movie", params);
}

export default function Page({ params, searchParams }: PageProps<"/movie/[id]">) {
  return <TitlePage kind="movie" params={params} searchParams={searchParams} />;
}
