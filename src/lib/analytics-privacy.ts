export function analyticsSearchTerm(input: string) {
  const value = input.normalize("NFC").trim();
  if (value.length > 64 || !/^[\p{L}\p{M} '\u2019-]+$/u.test(value)) return "";
  return value.toLowerCase().replace(/\s+/g, " ");
}
