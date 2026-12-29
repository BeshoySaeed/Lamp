"use client";
import Image from "next/image";
import {
  useEffect,
  useState,
  type CSSProperties,
  type ChangeEvent,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { Camera, ArrowUpRight, RotateCcw } from "lucide-react";
import {
  intents,
  money,
  recommend,
  type Configuration,
  type Product,
} from "@/lib/catalog";
import {
  chosenParts,
  configurationQuote,
  partKinds,
  partNames,
  type LampPart,
} from "@/lib/part-stock";
import { AddToBag } from "./shopping";
import { LightSwitch } from "./lighting";

function LampModel({
  config,
  lit,
  category,
  catalog,
}: {
  config: Configuration;
  lit: boolean;
  category: string;
  catalog: LampPart[];
}) {
  const [shade, stem, finish] = chosenParts(catalog, config);
  return (
    <span
      className="model"
      data-shade={shade?.profile}
      data-stem={stem?.profile}
      data-lit={lit}
      data-mount={category}
      aria-hidden="true"
      style={{ "--finish": finish?.color } as CSSProperties}
    >
      <i className="model-shade" />
      <i className="model-stem" />
      <i className="model-base" />
    </span>
  );
}
function ConfigOptions({
  config,
  onChange,
  catalog,
  partPhotos,
}: {
  config: Configuration;
  onChange: (v: Configuration) => void;
  catalog: LampPart[];
  partPhotos: Record<string, string>;
}) {
  return (
    <div className="config-options">
      {partKinds.map((key) => (
        <fieldset key={key}>
          <legend>{partNames[key]}</legend>
          <div className="choice-list">
            {catalog
              .filter((part) => part.kind === key && part.active)
              .map((option) => (
                <button
                  className="choice"
                  key={option.id}
                  type="button"
                  aria-pressed={config[key] === option.id}
                  disabled={option.stock === 0}
                  onClick={() => onChange({ ...config, [key]: option.id })}
                >
                  {partPhotos[option.id] ? (
                    <Image
                      className="choice-photo"
                      src={partPhotos[option.id]}
                      width={32}
                      height={32}
                      alt=""
                    />
                  ) : (
                    option.color && <i style={{ background: option.color }} />
                  )}
                  {option.name}
                  {option.stock === 0 ? " (sold out)" : ""}
                </button>
              ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
export function Studio({
  products,
  catalog,
  partPhotos,
  initial,
  room = false,
}: {
  products: Product[];
  catalog: LampPart[];
  partPhotos: Record<string, string>;
  initial?: string;
  room?: boolean;
}) {
  const starting =
    products.find((p) => p.slug === initial) ??
    products.find((p) => p.slug === "forma") ??
    products[0];
  const [selection, setSelection] = useState(starting?.slug ?? "");
  const product = products.find((p) => p.slug === selection) ?? starting;
  const [config, setConfig] = useState<Configuration | undefined>(
    starting?.config,
  );
  const [lit, setLit] = useState(true);
  const [night, setNight] = useState(false);
  const [roomMode, setRoomMode] = useState(room);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const [intent, setIntent] = useState<string>("Reading");
  const [budget, setBudget] = useState(50000);
  const [tone, setTone] = useState<"light" | "dark">("dark");
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [suggested, setSuggested] = useState(false);
  const [position, setPosition] = useState({ x: 66, y: 72 });
  const [size, setSize] = useState(44);

  const reduce = useReducedMotion();
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  const pick = (p: Product) => {
    setSelection(p.slug);
    setConfig(p.config);
  };
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowed.includes(file.type) || file.size > 12 * 1024 * 1024) {
      setError("Choose a JPG, PNG, WebP or AVIF photo under 12 MB.");
      event.target.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 24;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, 24, 24);
        const pixels = ctx.getImageData(0, 0, 24, 24).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4)
          sum +=
            0.2126 * pixels[i] +
            0.7152 * pixels[i + 1] +
            0.0722 * pixels[i + 2];
        setTone(sum / 576 > 130 ? "light" : "dark");
      }
      setPhoto(url);
      setRoomMode(true);
      setError("");
      setSuggested(false);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("This photo could not be opened. Try another file.");
    };
    img.src = url;
  }
  function suggest() {
    const results = recommend(products, intent, budget, tone);
    setRecommendations(results);
    setSuggested(true);
    if (results[0]) pick(results[0]);
  }
  if (!product || !config) return <p>No lamps are available to configure.</p>;
  const quote = configurationQuote(
    { ...product, stock: product.baseStock ?? product.stock },
    config,
    catalog,
  );
  return (
    <div className="studio-layout">
      <section aria-label="Lamp preview" className="studio-view">
        <div
          className="studio-preview"
          data-room={roomMode}
          data-night={night}
          style={
            roomMode
              ? {
                  backgroundImage:
                    'url("' + (photo || "/images/room.webp") + '")',
                }
              : undefined
          }
          onPointerDown={(event) => {
            if (!roomMode || event.target !== event.currentTarget) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setPosition({
              x: Math.max(
                5,
                Math.min(95, ((event.clientX - rect.left) / rect.width) * 100),
              ),
              y: Math.max(
                25,
                Math.min(95, ((event.clientY - rect.top) / rect.height) * 100),
              ),
            });
          }}
        >
          <motion.div
            className="render-position"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0 : 0.3 }}
            style={{
              left: (roomMode ? position.x : 50) + "%",
              top: (roomMode ? position.y : 76) + "%",
              height: (roomMode ? size : 62) + "%",
            }}
          >
            <LampModel
              config={config}
              lit={lit}
              category={product.category}
              catalog={catalog}
            />
          </motion.div>
          <LightSwitch value={lit} onChange={setLit} />
          <button
            type="button"
            className="studio-reset icon-button"
            aria-label="Reset lamp position"
            onClick={() => {
              setPosition({ x: 66, y: 72 });
              setSize(44);
            }}
          >
            <RotateCcw size={17} />
          </button>
        </div>
        <div className="preview-toolbar">
          <button
            type="button"
            className="choice"
            aria-pressed={!roomMode}
            onClick={() => setRoomMode(false)}
          >
            Studio view
          </button>
          <button
            type="button"
            className="choice"
            aria-pressed={roomMode}
            onClick={() => setRoomMode(true)}
          >
            Room view
          </button>
          {roomMode && (
            <button
              type="button"
              className="choice"
              aria-pressed={night}
              onClick={() => setNight(!night)}
            >
              {night ? "Night" : "Day"}
            </button>
          )}
        </div>
        {roomMode && (
          <>
            <p className="form-note">
              Click the photo to position the lamp, or use the controls below.
              Size and light are approximate.
            </p>
            <div className="position-controls">
              <label>
                Horizontal{" "}
                <input
                  type="range"
                  min="5"
                  max="95"
                  value={position.x}
                  onChange={(e) =>
                    setPosition({ ...position, x: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Vertical{" "}
                <input
                  type="range"
                  min="25"
                  max="95"
                  value={position.y}
                  onChange={(e) =>
                    setPosition({ ...position, y: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Size{" "}
                <input
                  type="range"
                  min="12"
                  max="75"
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                />
              </label>
            </div>
          </>
        )}
      </section>
      <div className="studio-controls" data-room-first={room}>
        <section className="room-tools">
          <h2>Find a lamp for your room</h2>
          <label className="upload">
            <Camera size={18} />{" "}
            <span>{photo ? "Replace room photo" : "Upload a room photo"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={upload}
            />
          </label>
          <p className="form-note">
            Your photo stays on this device. You can also use the sample room.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="studio-fields">
            <label>
              What’s it for?
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value)}
              >
                {intents.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Maximum price
              <select
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              >
                {[25000, 35000, 50000, 75000, 100000].map((x) => (
                  <option value={x} key={x}>
                    {money(x)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            className="button outline"
            type="button"
            onClick={() => {
              setRoomMode(true);
              suggest();
            }}
          >
            Suggest lamps <ArrowUpRight size={16} />
          </button>
          {suggested && (
            <div className="results" aria-live="polite">
              {recommendations.length ? (
                recommendations.map((p) => (
                  <button
                    type="button"
                    className="choice"
                    aria-pressed={p.slug === selection}
                    key={p.slug}
                    onClick={() => pick(p)}
                  >
                    {p.name} · {money(p.price)}
                  </button>
                ))
              ) : (
                <p>No in-stock lamps fit this price. Try a higher budget.</p>
              )}
            </div>
          )}
          {suggested && recommendations.length > 0 && (
            <p className="form-note">{product.summary}</p>
          )}
        </section>
        <section className="part-tools">
          <h2>Build your lamp</h2>
          <label>
            Starting lamp
            <select
              value={product.slug}
              onChange={(e) => {
                const p = products.find((p) => p.slug === e.target.value);
                if (p) pick(p);
              }}
            >
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name} · {money(p.price)}
                </option>
              ))}
            </select>
          </label>
          {product.customizable !== false && (
            <ConfigOptions
              config={config}
              onChange={setConfig}
              catalog={catalog}
              partPhotos={partPhotos}
            />
          )}
          <div className="studio-total">
            <p aria-live="polite">
              {quote.valid ? money(quote.price) : "Configuration unavailable"}
            </p>
            <AddToBag
              key={JSON.stringify(config) + product.slug}
              slug={product.slug}
              config={config}
              disabled={!quote.stock}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
