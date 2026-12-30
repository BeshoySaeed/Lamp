"use client";
import { useState } from "react";
import Image from "next/image";
import { Moon, Sun } from "lucide-react";

export function RoomVignette({ image, alt }: { image: string; alt: string }) {
  const [night, setNight] = useState(false);
  return (
    <div className="feature-photo vignette" data-night={night}>
      <Image
        src={image}
        alt={alt}
        fill
        sizes="(max-width: 800px) 100vw, 54vw"
      />
      <button
        className="hero-switch"
        type="button"
        aria-pressed={night}
        onClick={() => setNight(!night)}
      >
        {night ? <Moon size={16} /> : <Sun size={16} />} Evening light
      </button>
    </div>
  );
}
