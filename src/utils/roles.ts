/** Rótulos pt-BR dos papéis de sistema. */
const ROLE_LABELS: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  professional: "Profissional",
  operator: "Operador"
};

export function roleLabel(name: string): string {
  return ROLE_LABELS[name] ?? name;
}

/** `AccessType.ROOT` da API: usuário da plataforma, não de uma clínica. */
const ACCESS_TYPE_ROOT = 0;

/**
 * Usuário root da plataforma (único que altera o catálogo global de exames).
 * O login guarda o usuário serializado pela API, que pode vir em camelCase.
 */
export function isPlatformRoot(
  user: Record<string, unknown> | null | undefined
) {
  const raw = user?.accessType ?? user?.access_type;
  if (raw === null || raw === undefined || raw === "") return false;
  return Number(raw) === ACCESS_TYPE_ROOT;
}
