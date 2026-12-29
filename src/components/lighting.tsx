"use client";
import { useState, type CSSProperties } from "react";
import Link from "@/components/activity-link";
import Image from "next/image";
import { ArrowUpRight, Power, Sun } from "lucide-react";
import { money, categoryName, type Product } from "@/lib/catalog";
import { AddToBag, Modal } from "./shopping";

export function LightGlow({
  product,
  brightness = 1,
  tone,
}: {
  product: Product;
  brightness?: number;
  tone?: string;
}) {
  const g = product.glow;
  return (
    <span
      aria-hidden="true"
      className="light-glow"
      style={
        {
          "--gx": g.x + "%",
          "--gy": g.y + "%",
          "--spread": g.spread + "%",
          "--warm": tone ?? g.color,
          "--strength": g.intensity * brightness,
          "--glow-duration": g.duration + "ms",
        } as CSSProperties
      }
    />
  );
}
export function LightSwitch({
  value,
  onChange,
  label = "Preview illumination",
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      className="light-switch"
      type="button"
      aria-label={label}
      aria-pressed={value}
      onClick={() => onChange(!value)}
    >
      <Power size={16} />
    </button>
  );
}
export function BrightnessSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="range-label">
      <span>
        <Sun size={17} /> Brightness
      </span>
      <input
        type="range"
        min="10"
        max="100"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output>{value}%</output>
    </label>
  );
}
const temperatures = [
  { label: "Warm", value: "#ffc878" },
  { label: "Neutral", value: "#fff1d5" },
  { label: "Cool", value: "#c2ddfa" },
];
export function ColorTemperatureControl({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="temperature">
      <legend>Light temperature</legend>
      {temperatures.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={value === t.value}
          onClick={() => onChange(t.value)}
        >
          {t.label}
        </button>
      ))}
    </fieldset>
  );
}
export function LampProductCard({ product }: { product: Product }) {
  const [lit, setLit] = useState<boolean | undefined>(undefined);
  const [quick, setQuick] = useState(false);
  const title = categoryName(product.category);
  return (
    <article className="product-card">
      <div className="card-photo lamp-scene" data-lit={lit}>
        <Link
          className="photo-link"
          href={"/shop/" + product.slug}
          aria-label={"View " + product.name}
        >
          <Image
            src={product.image}
            alt={product.name + " " + title.toLowerCase() + " in a studio"}
            fill
            sizes="(max-width: 650px) 92vw, (max-width: 1000px) 45vw, 33vw"
          />
          <LightGlow product={product} />
        </Link>
        <LightSwitch
          value={!!lit}
          onChange={setLit}
          label={"Toggle " + product.name + " lighting"}
        />
        <div className="card-actions">
          <button onClick={() => setQuick(true)} className="button pale small">
            Quick view
          </button>
          <AddToBag
            slug={product.slug}
            config={product.config}
            small
            disabled={!product.stock}
          />
        </div>
      </div>
      <div className="card-caption">
        <div>
          <p className="eyebrow">{title}</p>
          <h3>
            <Link href={"/shop/" + product.slug}>{product.name}</Link>
          </h3>
        </div>
        <span>{money(product.price)}</span>
      </div>
      {quick && (
        <Modal title={product.name} onClose={() => setQuick(false)}>
          <p>{product.summary}</p>
          <p>
            <strong>{money(product.price)}</strong>
          </p>
          <div className="actions">
            <AddToBag
              slug={product.slug}
              config={product.config}
              disabled={!product.stock}
            />
            <Link href={"/shop/" + product.slug} className="button outline">
              Full details <ArrowUpRight size={15} />
            </Link>
          </div>
        </Modal>
      )}
    </article>
  );
}
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <LampProductCard key={product.slug} product={product} />
      ))}
    </div>
  );
}
export function ProductGallery({
  product,
  images,
}: {
  product: Product;
  images: { url: string; alt: string }[];
}) {
  const [lit, setLit] = useState<boolean | undefined>(undefined);
  const [image, setImage] = useState(0);
  const [brightness, setBrightness] = useState(85);
  const [tone, setTone] = useState("#ffc878");
  const views = images.length
    ? images
    : [
        {
          url: product.image,
          alt: product.name + " lamp in the Vesper studio",
        },
      ];
  return (
    <div>
      <div className="gallery-photo lamp-scene" data-lit={lit}>
        <Image
          priority
          src={views[image].url}
          alt={views[image].alt}
          fill
          sizes="(max-width: 750px) 94vw, 55vw"
        />
        <LightGlow
          product={product}
          brightness={brightness / 100}
          tone={tone}
        />
        <LightSwitch value={!!lit} onChange={setLit} />
      </div>
      {views.length > 1 && (
        <div className="thumbnails">
          {views.map((view, i) => (
            <button
              type="button"
              key={view.url}
              onClick={() => setImage(i)}
              aria-label={"View image " + (i + 1)}
              aria-pressed={image === i}
            >
              <Image src={view.url} alt="" height={65} width={65} />
            </button>
          ))}
        </div>
      )}
      <div className="lighting-controls">
        <BrightnessSlider
          value={brightness}
          onChange={(v) => {
            setLit(true);
            setBrightness(v);
          }}
        />
        <ColorTemperatureControl
          value={tone}
          onChange={(v) => {
            setLit(true);
            setTone(v);
          }}
        />
      </div>
    </div>
  );
}
