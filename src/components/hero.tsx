"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "@/components/activity-link";
import { ArrowDown, ArrowUpRight, Power } from "lucide-react";

export function AnimatedHero() {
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
        src="/images/hero.webp"
        alt="Forma linen dome lamp casting amber light across a dark walnut sideboard"
        fill
        preload
        sizes="100vw"
        className="hero-image"
      />
      <div className="hero-scrim" />
      <div className="hero-glow" />
      <div className="wrap hero-content">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="light-dot" /> THE INAUGURAL COLLECTION
          </div>
          <h1>
            Light, shaped
            <br />
            <em>for living.</em>
          </h1>
          <p>
            Architectural lighting with interchangeable parts. Choose a form you
            love and make it yours.
          </p>
          <div className="actions">
            <Link href="/shop" className="button gold">
              Explore the collection <ArrowUpRight size={17} />
            </Link>
            <Link href="/studio" className="button outline">
              Design your lamp <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="hero-foot">
          <a href="#collection" className="scroll-link">
            <ArrowDown size={16} /> Scroll to explore
          </a>
          <button
            className="hero-switch"
            aria-label="Show hero lamp illumination"
            aria-pressed={lit}
            onClick={() => setLit(!lit)}
          >
            <Power size={15} />
            <span>{lit ? "Light on" : "Light off"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
