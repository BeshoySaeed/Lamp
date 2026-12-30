import type { Configuration } from "./catalog";
import type { RoomSample } from "./room-samples";

export type LampBuild = { slug: string; config: Configuration };
export type LampView = "/studio" | "/room-preview";

export function lampBuildHref(
  view: LampView,
  { slug, config }: LampBuild,
  sample?: RoomSample,
) {
  const params = new URLSearchParams({
    lamp: slug,
    shade: config.shade,
    stem: config.stem,
    finish: config.finish,
  });
  if (sample) params.set("sample", sample);
  return view + "?" + params.toString();
}
