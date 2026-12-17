/** (11) 98765-4321 / (11) 3456-7890; devolve o valor original se não reconhecer. */
export function formatPhone(value?: string | null): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 11) {
    return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  }
  if (digits.length === 10) {
    return digits.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  }
  return String(value ?? "");
}

/** "segunda-feira, 14 de dezembro de 2026" com a inicial maiúscula. */
export function formatLongDate(date: Date): string {
  const text = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Primeiro nome de um nome completo ("" quando vazio). */
export function firstName(name?: unknown): string {
  return typeof name === "string" ? (name.trim().split(/\s+/)[0] ?? "") : "";
}

/** "3 pacientes" / "1 paciente". */
export function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
