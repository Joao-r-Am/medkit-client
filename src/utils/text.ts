/** Texto comparável em buscas: minúsculo, sem acento e sem espaços nas pontas. */
export function normalizeSearch(text: unknown): string {
  const raw =
    typeof text === "string" || typeof text === "number" ? String(text) : "";
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

/** Verdadeiro se o termo aparece em algum dos campos (CPF/telefone também sem máscara). */
export function matchesSearch(term: string, fields: unknown[]): boolean {
  const needle = normalizeSearch(term);
  if (!needle) return true;
  const digits = needle.replace(/\D/g, "");
  return fields.some(field => {
    const value = normalizeSearch(field);
    if (value.includes(needle)) return true;
    return digits.length >= 3 && value.replace(/\D/g, "").includes(digits);
  });
}
