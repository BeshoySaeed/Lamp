"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "@/components/activity-link";
import { ArrowDown, ArrowUpRight, Power } from "lucide-react";

export function AnimatedHero({
  image = "/images/room.webp",
  alt = "",
  title,
  accent,
  copy,
}: {
  image?: string;
  alt?: string;
  title: string;
  accent: string;
  copy: string;
}) {
  const [lit, setLit] = useState(true);
  return (
    <section
      className="hero"
      data-lit={lit}
      onPointerMove={(event) => {
        if (
          event.pointerType !== "mouse" ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const el = event.currentTarget;
        const rect = el.getBoundingClientRect();
        el.style.setProperty(
          "--mx",
          ((event.clientX - rect.left) / rect.width) * 100 + "%",
        );
        el.style.setProperty(
          "--my",
          ((event.clientY - rect.top) / rect.height) * 100 + "%",
        );
      }}
    >
      <Image
        src={image}
        alt={alt}
        fill
        preload
        sizes="100vw"
        className="hero-image"
      />
      <div className="hero-scrim" />
      <div className="hero-glow" />
      <div className="wrap hero-content">
        <div className="hero-copy">
          <h1>
            {title} <br />
            <em>{accent}</em>
          </h1>
          <p>{copy}</p>
          <nav className="actions hero-paths" aria-label="Explore the lamps">
            <Link href="/shop" className="button gold">
              Shop lamps <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/studio" className="button outline">
              Lamp Studio <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/room-preview" className="button outline">
              Room Preview <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </nav>
        </div>
        <div className="hero-foot">
          <a href="#collection" className="scroll-link">
            <ArrowDown size={16} aria-hidden="true" /> Meet the lamps
          </a>
          <button
            className="hero-switch"
            type="button"
            aria-pressed={lit}
            onClick={() => setLit(!lit)}
          >
            <Power size={15} />
            <span>Lamp light</span>
          </button>
        </div>
      </div>
    </section>
  );
}
