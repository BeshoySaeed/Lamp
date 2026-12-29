"use client";
import { useState } from "react";
import Image from "next/image";
import { Moon, Sun } from "lucide-react";

export function RoomVignette() {
  const [night, setNight] = useState(false);
  return (
    <div className="feature-photo vignette" data-night={night}>
      <Image
        src="/images/room.webp"
        alt="Walnut sideboard and armchair in a softly lit room"
        fill
        sizes="(max-width: 800px) 100vw, 54vw"
      />
      <button
        className="hero-switch"
        type="button"
        aria-label="Show evening room lighting"
        aria-pressed={night}
        onClick={() => setNight(!night)}
      >
        {night ? <Moon size={16} /> : <Sun size={16} />}{" "}
        {night ? "Evening" : "Daylight"}
      </button>
    </div>
  );
}
