import type { IClinicMember } from "@/interfaces/clinic";
import type { ITeamInvitation } from "@/interfaces/invitation";
import { formatDate } from "@/utils/date";

/**
 * O que cada papel de sistema pode fazer, escrito a partir das permissões da
 * API (migração `create_role_permissions_table`). Não há restrição do
 * profissional à própria agenda: ele vê todos os agendamentos.
 */
export const ROLE_DESCRIPTIONS: Record<string, string> = {
  owner: "Acesso total à clínica, inclusive cobrança.",
  admin: "Configurações, cadastros e equipe. Só não mexe na cobrança.",
  operator:
    "Recepção: pacientes, agenda, agendamentos e convites de agendamento. Não vê a equipe.",
  professional:
    "Agenda, agendamentos e convites de agendamento. Vê pacientes, cadastros e equipe sem editar."
};

/** Ordem dos papéis nas explicações e no convite. */
export const ROLE_ORDER = ["owner", "admin", "operator", "professional"];

export type TeamRowStatus =
  | "active"
  | "suspended"
  | "accepted"
  | "pending"
  | "expired"
  | "revoked";

/** Chip de filtro em que a linha entra. */
export type TeamFilter = "active" | "pending" | "revoked";

export type TeamRow = {
  key: string;
  kind: "member" | "invitation";
  name: string;
  email: string;
  role: string | null;
  status: TeamRowStatus;
  filter: TeamFilter;
  /** Linha de apoio: "Você", "Convidado por X · aceito em 19/11/2026"... */
  context: string;
  isSelf: boolean;
  invitation: ITeamInvitation | null;
};

const SORT_WEIGHT: Record<TeamRowStatus, number> = {
  active: 1,
  suspended: 1,
  accepted: 2,
  pending: 3,
  expired: 4,
  revoked: 5
};

export const STATUS_LABELS: Record<TeamRowStatus, string> = {
  active: "Ativo",
  suspended: "Suspenso",
  accepted: "Aceito",
  pending: "Aguardando aceite",
  expired: "Expirado",
  revoked: "Revogado"
};

function sameEmail(a?: string | null, b?: string | null): boolean {
  return !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function isExpired(invitation: ITeamInvitation, now = Date.now()) {
  return (
    invitation.status === "pending" &&
    new Date(invitation.expires_at).getTime() < now
  );
}

function invitedBy(invitation: ITeamInvitation): string {
  return invitation.invited_by
    ? `convidado por ${invitation.invited_by.name}`
    : "";
}

function joinParts(parts: string[]): string {
  return parts.filter(Boolean).join(" · ");
}

function memberName(member: IClinicMember): string {
  const user = member.user;
  if (!user) return "";
  return [user.name, user.lastname].filter(Boolean).join(" ").trim();
}

function invitationRow(invitation: ITeamInvitation, now: number): TeamRow {
  const expired = isExpired(invitation, now);
  let status: TeamRowStatus;
  let context: string;
  if (invitation.status === "accepted") {
    status = "accepted";
    context = joinParts([
      invitedBy(invitation),
      invitation.accepted_at
        ? `aceito em ${formatDate(invitation.accepted_at)}`
        : ""
    ]);
  } else if (invitation.status === "revoked") {
    status = "revoked";
    context = joinParts(["Convite revogado", invitedBy(invitation)]);
  } else {
    status = expired ? "expired" : "pending";
    context = joinParts([
      invitedBy(invitation),
      `${expired ? "expirou" : "expira"} em ${formatDate(invitation.expires_at)}`
    ]);
  }
  return {
    key: `invitation:${invitation.id}`,
    kind: "invitation",
    name: "",
    email: invitation.email,
    role: invitation.role?.name ?? null,
    status,
    filter:
      status === "revoked"
        ? "revoked"
        : status === "accepted"
          ? "active"
          : "pending",
    context: context.charAt(0).toUpperCase() + context.slice(1),
    isSelf: false,
    invitation
  };
}

/**
 * Lista única da tela de Equipe: membros (de `/members`) e convites ainda não
 * transformados em membro (de `/invitations`). O convite aceito de um membro
 * não vira linha própria: só empresta "convidado por · aceito em".
 */
export function buildTeamRows(
  members: IClinicMember[],
  invitations: ITeamInvitation[],
  currentUserId?: string | null,
  now = Date.now()
): TeamRow[] {
  const memberEmails = new Set(
    members.map(member => member.user?.email?.trim().toLowerCase() ?? "")
  );

  const memberRows = members.map<TeamRow>(member => {
    const email = member.user?.email ?? "";
    const isSelf =
      !!currentUserId &&
      String(member.user?.id ?? "") === String(currentUserId);
    const accepted = invitations.find(
      invitation =>
        invitation.status === "accepted" && sameEmail(invitation.email, email)
    );
    const context = isSelf
      ? "Você"
      : accepted
        ? joinParts([
            invitedBy(accepted),
            accepted.accepted_at
              ? `aceito em ${formatDate(accepted.accepted_at)}`
              : ""
          ])
        : "";
    const status: TeamRowStatus =
      member.status === "suspended" ? "suspended" : "active";
    return {
      key: `member:${member.membership_id}`,
      kind: "member",
      name: memberName(member),
      email,
      role: member.roles[0]?.name ?? null,
      status,
      filter: "active",
      context: context.charAt(0).toUpperCase() + context.slice(1),
      isSelf,
      invitation: null
    };
  });

  const invitationRows = invitations
    .filter(
      invitation =>
        invitation.status !== "accepted" ||
        !memberEmails.has(invitation.email.trim().toLowerCase())
    )
    .map(invitation => invitationRow(invitation, now));

  return [...memberRows, ...invitationRows].sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    const weight = SORT_WEIGHT[a.status] - SORT_WEIGHT[b.status];
    if (weight !== 0) return weight;
    if (a.status === "pending" && a.invitation && b.invitation) {
      return (
        new Date(a.invitation.expires_at).getTime() -
        new Date(b.invitation.expires_at).getTime()
      );
    }
    return (a.name || a.email).localeCompare(b.name || b.email, "pt-BR");
  });
}
