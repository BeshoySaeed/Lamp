import { z } from "zod";

export const specificationGroups = [
  {
    key: "fit",
    title: "Dimensions & fit",
    fields: [
      ["dimensions", "Measured dimensions (include units)"],
      ["weight", "Weight (include units)"],
      ["fit", "Footprint, clearance or mounting dimensions"],
    ],
  },
  {
    key: "materials",
    title: "Materials & care",
    fields: [
      ["materials", "Approved materials and finishes"],
      ["care", "Care instructions"],
    ],
  },
  {
    key: "electrical",
    title: "Light source & installation",
    fields: [
      ["electrical", "Electrical ratings"],
      ["lightSource", "Compatible light source and what is included"],
      ["controls", "Switch, dimming or supported controls"],
      ["installation", "Installation instructions"],
      ["market", "Applicable market"],
    ],
  },
] as const;

export const checklistItems = {
  fit: "Measurements and fit checked",
  materials: "Materials and care checked",
  electrical: "Lighting and installation checked",
  additional: "Additional specifications checked",
  compatibility: "Default parts and supported assemblies checked",
  inventory: "Selling price, option prices and stock checked",
  photography: "Product photography and descriptions checked",
  cutout: "Room Preview cutout, scale and anchor checked",
  storefront: "Product, Studio, Room Preview and bag checked",
} as const;

export const checklistNotes = [
  ["drawing", "Drawing or measurement reference"],
  ["compatibility", "Verified assemblies and pairing restrictions"],
  ["photography", "Photo set and lit/unlit references"],
  ["cutout", "Room Preview cutout reference"],
  ["scale", "Cutout scale or reference measurement"],
  ["anchor", "Cutout placement anchor"],
] as const;

const specificationKeys = specificationGroups.flatMap(({ fields }) =>
  fields.map(([key]) => key),
);
const notesKeys = checklistNotes.map(([key]) => key);
export const customSpecificationLimit = 16;
export function specificationLabelKey(label: string) {
  return label.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
}
export type PublicSpecification = {
  key: string;
  label: string;
  value: string;
  compare?: boolean;
};
export const checklistKeys = Object.keys(checklistItems) as Array<
  keyof typeof checklistItems
>;
export const productChecklistSchema = z
  .object({
    specs: z
      .partialRecord(z.enum(specificationKeys), z.string().trim().max(600))
      .default({}),
    notes: z
      .partialRecord(z.enum(notesKeys), z.string().trim().max(1000))
      .default({}),
    customSpecs: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(80),
          value: z.string().trim().min(1).max(600),
          compare: z.boolean(),
        }),
      )
      .max(customSpecificationLimit)
      .refine(
        (rows) =>
          new Set(rows.map(({ label }) => specificationLabelKey(label)))
            .size === rows.length,
      )
      .default([]),
    checked: z
      .array(z.enum(checklistKeys))
      .max(checklistKeys.length)
      .default([]),
    reviewer: z.string().trim().max(120).default(""),
    date: z.union([z.iso.date(), z.literal("")]).default(""),
    evidence: z.string().trim().max(1600).default(""),
    published: z.boolean().default(false),
  })
  .refine(
    (checklist) =>
      !checklist.published ||
      (checklist.reviewer &&
        checklist.date &&
        checklist.evidence &&
        ((checklist.checked.includes("additional") &&
          checklist.customSpecs.length > 0) ||
          specificationGroups.some(
            ({ key, fields }) =>
              checklist.checked.includes(key) &&
              fields.some(([field]) => checklist.specs[field]),
          ))),
  );

export const partVerificationSchema = z.object({
  models: z.string().trim().max(400),
  restrictions: z.string().trim().max(1000),
  reference: z.string().trim().max(1000),
  reviewer: z.string().trim().max(120),
  date: z.union([z.iso.date(), z.literal("")]),
});

export function readProductChecklist(value: unknown) {
  return productChecklistSchema.safeParse(value ?? {}).data;
}

export function missingLaunchChecks(
  value: unknown,
  hasPhoto: boolean,
  previewEnabled: boolean,
) {
  const record = readProductChecklist(value);
  const required = [
    "fit",
    "materials",
    "electrical",
    "compatibility",
    "inventory",
    "photography",
    "storefront",
    ...(previewEnabled ? (["cutout"] as const) : []),
  ] as const;
  const missing: string[] = [];
  if (!record?.published)
    missing.push("published checklist with review evidence");
  for (const key of required) {
    if (!record?.checked.includes(key)) missing.push(checklistItems[key]);
  }
  if (!record?.specs.dimensions) missing.push("measured dimensions");
  if (!record?.specs.weight) missing.push("measured weight");
  if (!record?.specs.materials) missing.push("materials");
  if (!record?.specs.electrical) missing.push("electrical ratings");
  if (!record?.specs.installation) missing.push("installation details");
  if (!hasPhoto) missing.push("product photo");
  return missing;
}

export function publicSpecificationGroups(
  value: unknown,
): { title: string; rows: PublicSpecification[] }[] {
  const checklist = readProductChecklist(value);
  if (!checklist?.published) return [];
  const groups: { title: string; rows: PublicSpecification[] }[] =
    specificationGroups
      .filter(({ key }) => checklist.checked.includes(key))
      .map(({ title, fields }) => ({
        title,
        rows: fields.flatMap(([key, label]) => {
          const value = checklist.specs[key];
          return value ? [{ key, label, value }] : [];
        }),
      }))
      .filter(({ rows }) => rows.length > 0);
  if (
    checklist.checked.includes("additional") &&
    checklist.customSpecs.length
  ) {
    groups.push({
      title: "Additional specifications",
      rows: checklist.customSpecs.map((row) => ({
        ...row,
        key: "custom:" + specificationLabelKey(row.label),
      })),
    });
  }
  return groups;
}
