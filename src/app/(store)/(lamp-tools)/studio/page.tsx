import {
  StudioPage,
  studioMetadata,
  type StudioPageProps,
} from "@/components/studio-page";

export function generateMetadata(props: StudioPageProps) {
  return studioMetadata("/studio", props);
}

export default function Page(props: StudioPageProps) {
  return <StudioPage path="/studio" {...props} />;
}
