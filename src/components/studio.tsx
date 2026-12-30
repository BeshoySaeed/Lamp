"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Camera, ArrowUpRight, RotateCcw } from "lucide-react";
import Link from "@/components/activity-link";
import { lampBuildHref, type LampBuild } from "@/lib/lamp-build";
import { defaultRoomPlacement, type RoomSample } from "@/lib/room-samples";
import {
  intents,
  money,
  recommend,
  type Configuration,
  type Product,
} from "@/lib/catalog";
import {
  compatiblePartCombinations,
  configurationQuote,
  partKinds,
  partNames,
  type LampPart,
} from "@/lib/part-stock";
import { AddToBag } from "./shopping";
import { LightSwitch } from "./lighting";
import { LampModel } from "./lamp-model";
import { useRoomScene } from "./room-scene";
import { sendCatalogActivity } from "./catalog-activity";
import { compatibleConfiguration } from "@/lib/lamp-compatibility";

function ConfigOptions({
  config,
  product,
  onChange,
  catalog,
  partPhotos,
}: {
  config: Configuration;
  product: Product;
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
              .filter(
                (part) =>
                  part.kind === key &&
                  part.active &&
                  compatibleConfiguration(product, {
                    ...config,
                    [key]: part.id,
                  }),
              )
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
  incompleteLink,
  room = false,
  sample,
  sampleRoom,
}: {
  products: Product[];
  catalog: LampPart[];
  partPhotos: Record<string, string>;
  initial?: LampBuild;
  incompleteLink: boolean;
  room?: boolean;
  sample?: RoomSample;
  sampleRoom: { image: string; alt: string };
}) {
  const [build, setBuild] = useState(initial);
  const product = products.find((p) => p.slug === build?.slug);
  const [needsSelection, setNeedsSelection] = useState(incompleteLink);
  const [lit, setLit] = useState(true);
  const [intent, setIntent] = useState<string>("Reading");
  const [budget, setBudget] = useState<number | "any">(50000);
  const [showCombinations, setShowCombinations] = useState(false);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [suggested, setSuggested] = useState(false);
  const adjustmentRecorded = useRef(false);
  const {
    photo,
    photoError,
    uploadPhoto,
    clearPhoto,
    placement: adjustedPlacement,
    setPlacement,
    resetPlacement,
    night,
    setNight,
  } = useRoomScene();
  const analyticsSource = room ? "room_preview" : "studio";
  if (!product || !build) return <p>No lamps are available to configure.</p>;
  const showPreview = product.previewEnabled !== false;
  const placement =
    adjustedPlacement ??
    (!photo ? product.merchandising?.rooms[sample ?? "reading"] : undefined) ??
    defaultRoomPlacement;

  function moveLamp(next: typeof placement) {
    setPlacement(next);
    if (!adjustmentRecorded.current) {
      adjustmentRecorded.current = true;
      sendCatalogActivity({ event: "room_adjusted" });
    }
  }

  const { config } = build;
  const isStandard = partKinds.every(
    (kind) => config[kind] === product.config[kind],
  );
  function changeBuild(next: LampBuild) {
    if (
      next.slug !== product?.slug ||
      partKinds.some((kind) => next.config[kind] !== config[kind])
    ) {
      sendCatalogActivity({
        event: "build_changed",
        source: analyticsSource,
        slug: next.slug,
      });
    }
    setBuild(next);
    setNeedsSelection(false);
    window.history.replaceState(
      null,
      "",
      lampBuildHref(room ? "/room-preview" : "/studio", next, sample),
    );
  }
  const pick = (lamp: Product) =>
    changeBuild({ slug: lamp.slug, config: lamp.config });
  function suggest() {
    setRecommendations(
      recommend(
        products,
        intent,
        budget === "any" ? Infinity : budget,
        photo?.tone ?? "dark",
      ),
    );
    setSuggested(true);
    sendCatalogActivity({ event: "room_suggestions" });
  }
  const quote = configurationQuote(
    { ...product, stock: product.baseStock ?? product.stock },
    config,
    catalog,
  );
  const optionConfig = quote.valid && !needsSelection ? config : product.config;
  const hasPairs =
    product.customizable !== false &&
    Boolean(product.compatibility?.excludedPairs.length);
  const combinations =
    hasPairs && showCombinations
      ? compatiblePartCombinations(
          { ...product, stock: product.baseStock ?? product.stock },
          optionConfig,
          catalog,
        )
      : [];
  const roomTools = (
    <section className="room-tools">
      <h2>Find a lamp for your room</h2>
      <div className="studio-fields">
        <label>
          What’s it for?
          <select
            value={intent}
            onChange={(e) => {
              setIntent(e.target.value);
              setSuggested(false);
            }}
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
            onChange={(e) => {
              setBudget(
                e.target.value === "any" ? "any" : Number(e.target.value),
              );
              setSuggested(false);
            }}
          >
            {[25000, 35000, 50000, 75000, 100000].map((x) => (
              <option value={x} key={x}>
                {money(x)}
              </option>
            ))}
            <option value="any">No price limit</option>
          </select>
        </label>
      </div>
      <button className="button outline" type="button" onClick={suggest}>
        Suggest lamps <ArrowUpRight size={16} />
      </button>
      {suggested && (
        <div className="results" aria-live="polite">
          {recommendations.length ? (
            recommendations.map((p) => (
              <button
                type="button"
                className="choice"
                aria-pressed={p.slug === build.slug && isStandard}
                key={p.slug}
                onClick={() => {
                  pick(p);
                  sendCatalogActivity({
                    event: "room_recommendation_selected",
                    slug: p.slug,
                  });
                }}
              >
                {p.name} · {money(p.price)}
              </button>
            ))
          ) : (
            <p>
              {products.every((lamp) => lamp.stock === 0)
                ? "No lamps are in stock to recommend right now."
                : "No in-stock lamps fit this price. Try a higher budget."}
            </p>
          )}
        </div>
      )}
      {suggested && recommendations.length > 0 && (
        <p className="form-note">
          Suggestions show standard prices. Select a lamp to preview its
          standard build.
        </p>
      )}
    </section>
  );
  const partTools = (
    <section className="part-tools">
      <h2>{room ? "Your build" : "Build your lamp"}</h2>
      {needsSelection && (
        <p role="alert">
          This build link is incomplete or the lamp is unavailable. Choose a
          lamp or use the standard build to continue.
        </p>
      )}
      {!needsSelection && !quote.valid && (
        <p role="alert">
          One or more selected parts are no longer compatible or available for
          this lamp. Choose different parts or use the standard build.
        </p>
      )}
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
          config={optionConfig}
          product={product}
          onChange={(nextConfig) =>
            changeBuild({ slug: product.slug, config: nextConfig })
          }
          catalog={catalog}
          partPhotos={partPhotos}
        />
      )}
      {hasPairs && (
        <details
          className="studio-combinations"
          onToggle={(event) => setShowCombinations(event.currentTarget.open)}
        >
          <summary>Compatible combinations</summary>
          <p className="form-note">Some parts need to be changed together.</p>
          {showCombinations &&
            (combinations.length ? (
              <div className="choice-list">
                {combinations.map(({ config: next, label, price }) => (
                  <button
                    type="button"
                    className="choice"
                    key={partKinds.map((kind) => next[kind]).join(":")}
                    onClick={() =>
                      changeBuild({ slug: product.slug, config: next })
                    }
                  >
                    {label} · {money(price)}
                  </button>
                ))}
              </div>
            ) : (
              <p className="form-note">
                There are no other in-stock combinations that require changing
                parts together.
              </p>
            ))}
        </details>
      )}
      {(!isStandard || needsSelection) && (
        <button
          className="arrow-link studio-reset-build"
          type="button"
          onClick={() => pick(product)}
        >
          Use standard build
        </button>
      )}
      <p className="form-note studio-build-parts">{quote.label}</p>
      <div className="studio-total">
        <p aria-live="polite">
          {!needsSelection && quote.valid
            ? money(quote.price)
            : "Configuration unavailable"}
        </p>
        {!needsSelection && quote.valid && (
          <AddToBag
            key={JSON.stringify([build, quote.price])}
            slug={build.slug}
            config={config}
            expectedUnit={quote.price}
            analyticsSource={analyticsSource}
            disabled={!quote.stock}
          />
        )}
      </div>
    </section>
  );
  return (
    <div className={showPreview ? "studio-layout" : "studio-layout-text"}>
      {showPreview && (
        <section aria-label="Lamp preview" className="studio-view">
          <div
            className="studio-preview"
            data-room={room}
            data-night={room && night}
            onPointerDown={(event) => {
              if (!room || event.target !== event.currentTarget) return;
              const rect = event.currentTarget.getBoundingClientRect();
              moveLamp({
                ...placement,
                x: Math.max(
                  5,
                  Math.min(
                    95,
                    ((event.clientX - rect.left) / rect.width) * 100,
                  ),
                ),
                y: Math.max(
                  25,
                  Math.min(
                    95,
                    ((event.clientY - rect.top) / rect.height) * 100,
                  ),
                ),
              });
            }}
          >
            {room && (
              <Image
                className="studio-room-photo"
                src={photo?.url ?? sampleRoom.image}
                alt={photo ? "Your room photo" : sampleRoom.alt}
                fill
                sizes="(max-width: 540px) calc(100vw - 30px), (max-width: 800px) calc(100vw - 40px), (max-width: 1300px) 53vw, 650px"
                loading="eager"
                fetchPriority={room && !photo ? "high" : undefined}
                unoptimized={Boolean(photo)}
              />
            )}
            {!needsSelection && quote.valid && (
              <div
                className="render-position"
                style={{
                  left: (room ? placement.x : 50) + "%",
                  top: (room ? placement.y : 76) + "%",
                  height: (room ? placement.size : 62) + "%",
                }}
              >
                <LampModel
                  config={config}
                  lit={lit}
                  category={product.category}
                  catalog={catalog}
                />
              </div>
            )}
            {!needsSelection && quote.valid && (
              <LightSwitch value={lit} onChange={setLit} />
            )}
            {room && (
              <button
                type="button"
                className="studio-reset icon-button"
                aria-label="Reset lamp position"
                onClick={resetPlacement}
              >
                <RotateCcw size={17} />
              </button>
            )}
          </div>
          <div className="preview-toolbar">
            {room &&
              product.customizable !== false &&
              !needsSelection &&
              quote.valid && (
                <Link
                  className="choice"
                  href={lampBuildHref("/studio", build, sample)}
                  prefetch={false}
                >
                  Edit this build in Studio <ArrowUpRight size={15} />
                </Link>
              )}
            {!room && !needsSelection && quote.valid && (
              <Link
                className="choice"
                href={lampBuildHref("/room-preview", build, sample)}
                prefetch={false}
              >
                Preview this build in your room <ArrowUpRight size={15} />
              </Link>
            )}
            {room && (
              <button
                type="button"
                className="choice"
                aria-pressed={night}
                onClick={() => setNight(!night)}
              >
                Night view
              </button>
            )}
          </div>
          {room && (
            <>
              <div className="room-photo-controls">
                <label className="upload">
                  <Camera size={18} aria-hidden="true" />
                  <span>
                    {photo ? "Replace room photo" : "Upload a room photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      uploadPhoto(file);
                      setSuggested(false);
                      event.target.value = "";
                    }}
                  />
                </label>
                {photo && (
                  <button
                    type="button"
                    className="arrow-link"
                    onClick={() => {
                      clearPhoto();
                      setSuggested(false);
                    }}
                  >
                    Use sample room
                  </button>
                )}
              </div>
              <p className="form-note">Your photo stays on this device.</p>
              {photoError && <p role="alert">{photoError}</p>}
              <p className="form-note">
                Click the photo to position the lamp, or use the controls below.
                The build uses your selected parts. The rendering, size and
                light are approximate.
              </p>
              <div className="position-controls">
                <label>
                  Horizontal{" "}
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={placement.x}
                    onChange={(e) =>
                      moveLamp({ ...placement, x: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Vertical{" "}
                  <input
                    type="range"
                    min="25"
                    max="95"
                    value={placement.y}
                    onChange={(e) =>
                      moveLamp({ ...placement, y: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Size{" "}
                  <input
                    type="range"
                    min="12"
                    max="75"
                    value={placement.size}
                    onChange={(e) =>
                      moveLamp({ ...placement, size: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            </>
          )}
        </section>
      )}
      <div className="studio-controls">
        {!showPreview && (
          <p className="form-note">
            Interactive preview isn’t available for this lamp.
          </p>
        )}
        {partTools}
        {room && roomTools}
      </div>
    </div>
  );
}
