export type CatalogSearchEntry = {
  slug: string;
  name: string;
  material: string;
  category: string;
  categorySlug: string;
  summary: string;
};
export type CatalogSuggestionEntry = Omit<
  CatalogSearchEntry,
  "summary" | "categorySlug"
>;

type Suggestion = {
  kind: "Lamp" | "Material" | "Category";
  label: string;
  slug?: string;
};
const lampWords = new Set(["lamp", "lamps", "light", "lights", "lighting"]);

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function wordMatch(query: string, field: string) {
  return field
    .split(" ")
    .some(
      (word) =>
        word.startsWith(query) ||
        (query.length > 3 &&
          query.endsWith("s") &&
          word.startsWith(query.slice(0, -1))),
    );
}

function searchTerms(query: string) {
  return query.split(" ").filter((token) => token && !lampWords.has(token));
}

export function prepareSearchEntry(entry: CatalogSearchEntry) {
  const values = [
    entry.name,
    entry.material,
    entry.category,
    entry.categorySlug,
    entry.summary,
  ].map(normalizeSearch);
  return { name: values[0], fields: values.map((field) => field.split(" ")) };
}

export function prepareSearchQuery(term: string) {
  const text = normalizeSearch(term);
  const prefixes = searchTerms(text).map((word) =>
    word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word,
  );
  return { text, prefixes };
}

export function rankSearchEntry(
  entry: ReturnType<typeof prepareSearchEntry>,
  query: ReturnType<typeof prepareSearchQuery>,
) {
  if (!query.text) return 0;
  if (entry.name === query.text) return 100;
  let relevance = 0;
  for (const prefix of query.prefixes) {
    const field = entry.fields.findIndex((words) =>
      words.some((word) => word.startsWith(prefix)),
    );
    if (field === -1) return -1;
    relevance += [10, 6, 5, 5, 1][field];
  }
  return relevance;
}

export function searchRelevance(entry: CatalogSearchEntry, term: string) {
  return rankSearchEntry(prepareSearchEntry(entry), prepareSearchQuery(term));
}

function suggestionIndex(entries: CatalogSuggestionEntry[]) {
  const options = new Map<string, Suggestion & { uses: number }>();
  function add(suggestion: Suggestion) {
    const key =
      suggestion.kind +
      ":" +
      normalizeSearch(suggestion.label) +
      ":" +
      (suggestion.slug ?? "");
    const existing = options.get(key);
    if (existing) existing.uses++;
    else options.set(key, { ...suggestion, uses: 1 });
  }
  for (const entry of entries) {
    add({ kind: "Lamp", label: entry.name, slug: entry.slug });
    add({ kind: "Category", label: entry.category });
    for (const material of entry.material.split(/[,;/\n]|\s+(?:and|&)\s+/i)) {
      if (normalizeSearch(material))
        add({ kind: "Material", label: material.trim() });
    }
  }
  return [...options.values()];
}

function oneEditApart(a: string, b: string) {
  if (a.length < 3 || Math.abs(a.length - b.length) > 1 || a === b)
    return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  if (short.length !== long.length) return short.slice(i) === long.slice(i + 1);
  if (short.slice(i + 1) === long.slice(i + 1)) return true;
  return (
    short[i] === long[i + 1] &&
    short[i + 1] === long[i] &&
    short.slice(i + 2) === long.slice(i + 2)
  );
}

export function catalogSuggestions(
  entries: CatalogSuggestionEntry[],
  term: string,
) {
  const query = normalizeSearch(term);
  const terms = searchTerms(query);
  const options = suggestionIndex(entries);
  const ranked = options
    .map((option) => {
      const label = normalizeSearch(option.label);
      const score = !query
        ? 0
        : label === query
          ? 5
          : terms.length && terms.every((word) => wordMatch(word, label))
            ? 4
            : !query.includes(" ") &&
                label.split(" ").some((word) => oneEditApart(query, word))
              ? 1
              : 0;
      return { option, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.option.uses - a.option.uses ||
        a.option.label.localeCompare(b.option.label),
    );
  if (ranked.length) return ranked.slice(0, 5).map(({ option }) => option);

  const browse = options.sort(
    (a, b) => b.uses - a.uses || a.label.localeCompare(b.label),
  );
  return [
    ...browse.filter(({ kind }) => kind === "Category").slice(0, 3),
    ...browse.filter(({ kind }) => kind === "Material").slice(0, 2),
  ];
}

export function suggestionHref(path: string, suggestion: Suggestion) {
  if (suggestion.kind === "Lamp") return "/shop/" + suggestion.slug;
  return path + "?" + new URLSearchParams({ q: suggestion.label });
}
