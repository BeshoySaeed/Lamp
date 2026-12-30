import {
  StudioPage,
  studioMetadata,
  type StudioPageProps,
} from "@/components/studio-page";

export function generateMetadata(props: StudioPageProps) {
  return studioMetadata("/room-preview", props);
}

export default function Page(props: StudioPageProps) {
  return <StudioPage path="/room-preview" {...props} />;
}
