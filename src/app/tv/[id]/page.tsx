import { TitlePage, titleMetadata, titleStaticParams } from "@/components/title-page";

export function generateStaticParams() {
  return titleStaticParams("tv");
}

export function generateMetadata({ params }: PageProps<"/tv/[id]">) {
  return titleMetadata("tv", params);
}

export default function Page({ params, searchParams }: PageProps<"/tv/[id]">) {
  return <TitlePage kind="tv" params={params} searchParams={searchParams} />;
}
