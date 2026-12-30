"use client";
import { sendCatalogActivity } from "./catalog-activity";
import type { RoomPlacement } from "@/lib/room-samples";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type RoomPhoto = { url: string; tone: "light" | "dark" };
const photoTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
type RoomScene = {
  photo: RoomPhoto | null;
  photoError: string;
  uploadPhoto: (file: File) => void;
  clearPhoto: () => void;
  placement?: RoomPlacement;
  setPlacement: (placement: RoomPlacement) => void;
  resetPlacement: () => void;
  night: boolean;
  setNight: (night: boolean) => void;
};
const RoomSceneContext = createContext<RoomScene | null>(null);

function photoTone(image: HTMLImageElement): RoomPhoto["tone"] {
  const canvas = document.createElement("canvas");
  canvas.width = 24;
  canvas.height = 24;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "dark";
  ctx.drawImage(image, 0, 0, 24, 24);
  const pixels = ctx.getImageData(0, 0, 24, 24).data;
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
  }
  return sum / (24 * 24) > 130 ? "light" : "dark";
}

export function RoomSceneProvider({ children }: { children: ReactNode }) {
  const [photo, setPhoto] = useState<RoomPhoto | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [placement, setPlacement] = useState<RoomPlacement>();
  const [night, setNight] = useState(false);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);
  useEffect(
    () => () => {
      if (pending.current) URL.revokeObjectURL(pending.current);
      pending.current = null;
    },
    [],
  );

  function cancelPending() {
    if (pending.current) URL.revokeObjectURL(pending.current);
    pending.current = null;
  }

  function uploadPhoto(file: File) {
    cancelPending();
    if (!photoTypes.includes(file.type) || file.size > 12 * 1024 * 1024) {
      setPhotoError("Choose a JPG, PNG, WebP or AVIF photo under 12 MB.");
      return;
    }
    setPhotoError("");
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    pending.current = url;
    image.onerror = () => {
      if (pending.current !== url) return;
      cancelPending();
      setPhotoError("This photo could not be opened. Try another file.");
    };
    image.onload = () => {
      if (pending.current !== url) return;
      const tone = photoTone(image);
      pending.current = null;
      setPhoto({ url, tone });
      sendCatalogActivity({ event: "room_photo_ready" });
    };
    image.src = url;
  }

  function clearPhoto() {
    cancelPending();
    setPhoto(null);
    setPhotoError("");
  }

  return (
    <RoomSceneContext.Provider
      value={{
        photo,
        photoError,
        uploadPhoto,
        clearPhoto,
        placement,
        setPlacement,
        resetPlacement: () => setPlacement(undefined),
        night,
        setNight,
      }}
    >
      {children}
    </RoomSceneContext.Provider>
  );
}

export function useRoomScene() {
  const scene = useContext(RoomSceneContext);
  if (!scene) throw new Error("Room preview requires its shared layout.");
  return scene;
}
