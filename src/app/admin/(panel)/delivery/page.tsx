import {
  saveDeliveryCity,
  saveDeliveryCountry,
} from "@/app/admin/delivery-actions";
import { requireAdmin } from "@/lib/admin";
import type { DeliveryCity, DeliveryCountry } from "@/generated/prisma/client";
import {
  AdminTitle,
  Badge,
  Feedback,
  Panel,
  adminMeta,
} from "@/components/admin/ui";

export const metadata = adminMeta("Delivery rates");

function CountryForm({ country }: { country?: DeliveryCountry }) {
  return (
    <form action={saveDeliveryCountry} className="ops-form">
      {country && <input type="hidden" name="edit" value="1" />}
      <div className="ops-fields">
        <label>
          Country code
          <input
            name="code"
            defaultValue={country?.code}
            readOnly={!!country}
            pattern="[A-Za-z]{2}"
            placeholder="EG"
            required
          />
        </label>
        <label>
          Country name
          <input
            name="name"
            defaultValue={country?.name}
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label>
          Default fee (EGP)
          <input
            name="defaultFee"
            type="number"
            min="0"
            max="999999.99"
            step=".01"
            defaultValue={
              country?.defaultFee != null
                ? (country.defaultFee / 100).toFixed(2)
                : undefined
            }
          />
        </label>
      </div>
      <div className="actions">
        <label className="ops-check">
          <input
            type="checkbox"
            name="active"
            defaultChecked={country?.active ?? false}
          />{" "}
          Available at checkout
        </label>
        <label className="ops-check">
          <input
            type="checkbox"
            name="cash"
            defaultChecked={country?.cash ?? false}
          />{" "}
          Cash on delivery
        </label>
        <label className="ops-check">
          <input
            type="checkbox"
            name="card"
            defaultChecked={country?.card ?? false}
          />{" "}
          Paymob card
        </label>
      </div>
      <button className="ops-button ops-primary" type="submit">
        {country ? "Save country" : "Add country"}
      </button>
    </form>
  );
}

function CityForm({
  country,
  entry,
}: {
  country: DeliveryCountry;
  entry?: DeliveryCity;
}) {
  return (
    <form action={saveDeliveryCity} className="ops-form">
      <input type="hidden" name="countryCode" value={country.code} />
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <div className="ops-fields">
        <label>
          State or governorate
          <input name="region" defaultValue={entry?.region} maxLength={80} />
        </label>
        <label>
          City or district
          <input
            name="city"
            defaultValue={entry?.city}
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label>
          Delivery fee (EGP)
          <input
            name="fee"
            type="number"
            min="0"
            max="999999.99"
            step=".01"
            defaultValue={entry ? (entry.fee / 100).toFixed(2) : undefined}
            required
          />
        </label>
      </div>
      <label className="ops-check">
        <input
          type="checkbox"
          name="active"
          defaultChecked={entry?.active ?? true}
        />{" "}
        Available at checkout
      </label>
      <button className="ops-button" type="submit">
        {entry ? "Save city rate" : "Add city"}
      </button>
    </form>
  );
}

export default async function AdminDelivery({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const db = await requireAdmin();
  const [query, countries] = await Promise.all([
    searchParams,
    db.deliveryCountry.findMany({
      orderBy: { name: "asc" },
      include: { cities: { orderBy: [{ city: "asc" }, { region: "asc" }] } },
    }),
  ]);
  const message =
    query.status === "saved"
      ? "Delivery settings saved."
      : query.status === "duplicate"
        ? "This country or city is already listed."
        : query.status === "invalid"
          ? "Check the country, city and delivery fee."
          : undefined;
  return (
    <>
      <AdminTitle
        title="Delivery rates"
        description="Manage the countries and cities customers can select at checkout."
      />
      <Feedback message={message} error={query.status !== "saved"} />
      <Panel
        title="Add a country"
        caption="Use a two-letter country code. Enter 0 for free delivery or leave the default fee blank to serve selected cities only."
      >
        <CountryForm />
      </Panel>
      {countries.map((country) => (
        <Panel
          key={country.code}
          title={country.name}
          action={
            <Badge tone={country.active ? "good" : "neutral"}>
              {country.active ? "Enabled" : "Disabled"}
            </Badge>
          }
        >
          <CountryForm country={country} />
          <div className="ops-form">
            <h3>City rates</h3>
            <details>
              <summary>Add a city or district</summary>
              <CityForm country={country} />
            </details>
            <ul className="ops-inbox">
              {country.cities.map((entry) => (
                <li key={entry.id}>
                  <details>
                    <summary>
                      {entry.city}
                      {entry.region && ", " + entry.region}
                      {!entry.active && " — disabled"}
                    </summary>
                    <CityForm country={country} entry={entry} />
                  </details>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      ))}
    </>
  );
}
