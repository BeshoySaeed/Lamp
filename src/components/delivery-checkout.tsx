"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { placeDeliveryOrder } from "@/app/delivery-checkout-actions";
import { money } from "@/lib/catalog";

type Country = {
  code: string;
  name: string;
  defaultFee: number | null;
  cash: boolean;
  card: boolean;
  cities: { id: string; city: string; region: string; fee: number }[];
};

function Submit({ card, disabled }: { card: boolean; disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      className="button dark"
      type="submit"
      disabled={disabled || pending}
    >
      {pending
        ? "Preparing your order…"
        : card
          ? "Continue to Paymob"
          : "Place cash on delivery order"}
    </button>
  );
}

export function DeliveryCheckout({
  countries,
  token,
  quote,
  subtotal,
  summary,
  userName,
  userEmail,
  unavailable,
}: {
  countries: Country[];
  token: string;
  quote: string;
  subtotal: number;
  summary: ReactNode;
  userName?: string;
  userEmail?: string;
  unavailable: boolean;
}) {
  const [code, setCode] = useState(
    countries.length === 1 ? countries[0].code : "",
  );
  const [cityId, setCityId] = useState("");
  const [method, setMethod] = useState("");
  const country = countries.find((entry) => entry.code === code);
  const city = country?.cities.find((entry) => entry.id === cityId);
  const customCity =
    !!country &&
    (cityId === "other" ||
      (!country.cities.length && country.defaultFee != null));
  const fee = city?.fee ?? (customCity ? country?.defaultFee : null);
  const payment =
    method === "PAYMOB_CARD" && country?.card
      ? method
      : method === "CASH_ON_DELIVERY" && country?.cash
        ? method
        : country?.cash
          ? "CASH_ON_DELIVERY"
          : country?.card
            ? "PAYMOB_CARD"
            : "";

  return (
    <div className="detail-grid">
      <form action={placeDeliveryOrder} className="stack-form">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="quote" value={quote} />
        <input type="hidden" name="deliveryFee" value={fee ?? ""} />
        <input type="hidden" name="deliveryCity" value={city?.id ?? ""} />
        <label>
          Full name{" "}
          <input
            name="name"
            autoComplete="name"
            defaultValue={userName}
            minLength={2}
            maxLength={100}
            required
          />
        </label>
        <label>
          Email{" "}
          <input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={userEmail}
            required
          />
        </label>
        <label>
          Country
          <select
            name="country"
            autoComplete="country"
            value={code}
            required
            onChange={(event) => {
              setCode(event.target.value);
              setCityId("");
              setMethod("");
            }}
          >
            <option value="" disabled>
              Choose country
            </option>
            {countries.map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        {country && country.cities.length > 0 && (
          <label>
            Delivery city or district
            <select
              value={cityId}
              required
              onChange={(event) => setCityId(event.target.value)}
            >
              <option value="" disabled>
                Choose city or district
              </option>
              {country.cities.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.city}
                  {entry.region && ", " + entry.region}
                </option>
              ))}
              {country.defaultFee != null && (
                <option value="other">Other city</option>
              )}
            </select>
          </label>
        )}
        <div key={code + "/" + cityId} className="stack-form">
          {city || !customCity ? (
            <>
              <input type="hidden" name="city" value={city?.city ?? ""} />
              <input type="hidden" name="region" value={city?.region ?? ""} />
            </>
          ) : (
            <>
              <label>
                City{" "}
                <input
                  name="city"
                  autoComplete="address-level2"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>
              <label>
                State or governorate (optional){" "}
                <input
                  name="region"
                  autoComplete="address-level1"
                  maxLength={80}
                />
              </label>
            </>
          )}
        </div>
        <label>
          Phone{" "}
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={30}
            required
            aria-describedby="delivery-phone-note"
          />
        </label>
        <p className="form-note" id="delivery-phone-note">
          {code === "EG"
            ? "Enter a local Egyptian mobile number or use +20."
            : "Include the country calling code, starting with +."}
        </p>
        <label>
          Street address{" "}
          <input
            name="address"
            autoComplete="street-address"
            minLength={5}
            maxLength={180}
            required
          />
        </label>
        <label>
          Postal code (optional){" "}
          <input name="postal" autoComplete="postal-code" maxLength={16} />
        </label>
        <label>
          Payment method
          <select
            name="method"
            value={payment}
            required
            onChange={(event) => setMethod(event.target.value)}
          >
            {!payment && (
              <option value="" disabled>
                Choose delivery country first
              </option>
            )}
            {country?.cash && (
              <option value="CASH_ON_DELIVERY">Cash on delivery</option>
            )}
            {country?.card && (
              <option value="PAYMOB_CARD">Visa or card via Paymob</option>
            )}
          </select>
        </label>
        <Submit
          disabled={unavailable || fee == null || !payment}
          card={payment === "PAYMOB_CARD"}
        />
      </form>
      <section aria-labelledby="delivery-order-summary">
        <h2 id="delivery-order-summary">Order summary</h2>
        {summary}
        <dl aria-live="polite">
          <div className="subtotal">
            <dt>Subtotal</dt>
            <dd>{money(subtotal)}</dd>
          </div>
          <div className="subtotal">
            <dt>Delivery</dt>
            <dd>
              {fee == null
                ? "Choose your delivery area"
                : fee === 0
                  ? "Free"
                  : money(fee)}
            </dd>
          </div>
          <div className="subtotal">
            <dt>Total</dt>
            <dd>
              <strong>{fee == null ? "—" : money(subtotal + fee)}</strong>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
