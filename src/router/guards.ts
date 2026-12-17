/**
 * Rotas públicas (sem token): login e cadastro.
 * `/to-schedule/<token>` é o autoagendamento público por link.
 */
export const PUBLIC_PATHS = ["/login", "/auth"];
export const PUBLIC_PREFIXES = ["/to-schedule/"];

/**
 * Rotas de conta: autenticadas, mas que não exigem clínica ativa.
 * São a única área navegável até o usuário criar/ser convidado
 * para uma clínica (o contexto ativo é validado aqui também).
 */
export const NO_CLINIC_PATHS = ["/clinics", "/profile"];

/** Para onde vai quem está logado sem clínica ativa: escolher ou criar uma. */
export const NO_CLINIC_REDIRECT = "/clinics";

export type NavigationGuardInput = {
  path: string;
  hasToken: boolean;
  hasClinicContext: boolean;
};

/**
 * Lógica pura da guarda de navegação, para ser testável sem montar
 * o router completo (rotas de arquivo via vue-router/auto-routes).
 */
export function resolveNavigationGuard({
  path,
  hasToken,
  hasClinicContext
}: NavigationGuardInput): string | undefined {
  const isBookingLink = path.startsWith("/to-schedule/");
  // O convite é público sem sessão e continua acessível com ela: quem já está
  // logado ainda pode aceitar o convite do link (inclusive sem clínica ativa).
  const isInviteAccept = path.startsWith("/accept-invite/");
  const isPublic =
    PUBLIC_PATHS.includes(path) ||
    (!isBookingLink && PUBLIC_PREFIXES.some(prefix => path.startsWith(prefix)));

  if (isBookingLink || isInviteAccept) {
    return undefined;
  }

  if (isPublic && hasToken) {
    return "/";
  }

  if (!isPublic && !hasToken) {
    return "/auth";
  }

  // Sem contexto de clínica, o usuário só acessa as rotas de conta
  // (lista de clínicas e perfil) e cai na lista para escolher ou criar uma.
  if (hasToken && !hasClinicContext && !NO_CLINIC_PATHS.includes(path)) {
    return NO_CLINIC_REDIRECT;
  }

  return undefined;
}
