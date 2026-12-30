"use client";
import { useState, type CSSProperties } from "react";
import Link from "@/components/activity-link";
import Image from "next/image";
import { ArrowUpRight, Power, Sun } from "lucide-react";
import { money, categoryName, type Product } from "@/lib/catalog";
import { AddToBag, Modal } from "./shopping";
import { sendCatalogActivity } from "./catalog-activity";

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
export function LampProductCard({
  product,
  heading: Heading,
}: {
  product: Product;
  heading: "h2" | "h3";
}) {
  const [lit, setLit] = useState<boolean | undefined>(undefined);
  const [quick, setQuick] = useState(false);
  const title = product.categoryLabel ?? categoryName(product.category);
  const hasPhoto = product.hasPhoto !== false;
  const hasLighting = hasPhoto && product.previewEnabled !== false;
  return (
    <article className="product-card">
      <div
        className="card-photo lamp-scene"
        data-lit={lit}
        data-fit={
          product.category === "floor" || product.category === "architectural"
            ? "full"
            : undefined
        }
      >
        {!hasPhoto && (
          <span className="product-photo-empty">Photo unavailable</span>
        )}
        <Link
          className="photo-link"
          href={"/shop/" + product.slug}
          aria-label={"View " + product.name}
        >
          {hasPhoto ? (
            <Image
              src={product.image}
              alt={product.imageAlt ?? product.name + " " + title.toLowerCase()}
              fill
              sizes="(max-width: 650px) 92vw, (max-width: 1000px) 45vw, 33vw"
            />
          ) : null}
          {hasLighting && <LightGlow product={product} />}
        </Link>
        {hasLighting && (
          <LightSwitch
            value={!!lit}
            onChange={setLit}
            label={"Toggle " + product.name + " lighting"}
          />
        )}
        <div className="card-actions">
          <button
            onClick={() => {
              setQuick(true);
              sendCatalogActivity({ event: "quick_view", slug: product.slug });
            }}
            className="button pale small"
          >
            Quick view
          </button>
          <AddToBag
            slug={product.slug}
            config={product.config}
            expectedUnit={product.price}
            small
            disabled={!product.stock}
          />
        </div>
      </div>
      <div className="card-caption">
        <div>
          <p className="eyebrow">{title}</p>
          <Heading>
            <Link href={"/shop/" + product.slug}>{product.name}</Link>
          </Heading>
        </div>
        <div className="card-price">
          <strong>{money(product.price)}</strong>
          <p>{product.stock ? "In stock" : "Sold out"}</p>
        </div>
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
              expectedUnit={product.price}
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
export function ProductGrid({
  products,
  heading = "h3",
}: {
  products: Product[];
  heading?: "h2" | "h3";
}) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <LampProductCard
          key={product.slug}
          product={product}
          heading={heading}
        />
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
  const hasLighting = product.previewEnabled !== false;
  const views = images.length
    ? images
    : [
        {
          url: product.image,
          alt: product.name + " lamp in the Vesper studio",
        },
      ];
  const view = views[image] ?? views[0];
  return (
    <div className="product-gallery">
      <div
        className="gallery-photo lamp-scene"
        data-lit={lit}
        data-fit={
          product.category === "floor" || product.category === "architectural"
            ? "full"
            : undefined
        }
      >
        <Image
          loading="eager"
          fetchPriority={image === 0 ? "high" : undefined}
          src={view.url}
          alt={view.alt}
          fill
          sizes="(max-width: 800px) 94vw, 55vw"
        />
        {hasLighting && (
          <LightGlow
            product={product}
            brightness={brightness / 100}
            tone={tone}
          />
        )}
        {hasLighting && <LightSwitch value={!!lit} onChange={setLit} />}
      </div>
      {views.length > 1 && (
        <div className="thumbnails">
          {views.map((view, i) => (
            <button
              type="button"
              key={view.url}
              onClick={() => setImage(i)}
              aria-label={"View image " + (i + 1) + ": " + view.alt}
              aria-pressed={image === i}
            >
              <Image src={view.url} alt="" height={65} width={65} />
            </button>
          ))}
        </div>
      )}
      {hasLighting && (
        <details className="gallery-lighting">
          <summary>Preview light settings</summary>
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
          <p className="form-note">Illustrative preview of light and color.</p>
        </details>
      )}
    </div>
  );
}
