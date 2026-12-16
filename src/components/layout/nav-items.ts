/*
 * Fonte única da navegação do app: o menu lateral, a barra inferior do
 * celular, a folha "Mais" e o breadcrumb leem daqui.
 */

export type NavGroup = "main" | "registrations" | "clinic";

export type NavItem = {
  to: string;
  label: string;
  /** Rótulo curto da barra inferior do celular. */
  shortLabel?: string;
  /** Ícone de linha (material-symbols-outlined, prefixo `sym_o_`). */
  icon: string;
  group: NavGroup;
  /** Permissão exigida na clínica ativa; sem ela o item fica sempre visível. */
  permission?: string;
};

export const NAV_GROUP_LABELS: Record<NavGroup, string> = {
  main: "",
  registrations: "Cadastros",
  clinic: "Clínica"
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: "sym_o_home", group: "main" },
  {
    to: "/appointments",
    label: "Agendamentos",
    shortLabel: "Agenda",
    icon: "sym_o_calendar_month",
    group: "main",
    permission: "appointments.read"
  },
  {
    to: "/patients",
    label: "Pacientes",
    icon: "sym_o_person",
    group: "main",
    permission: "patients.read"
  },
  {
    to: "/registrations/professionals",
    label: "Profissionais",
    icon: "sym_o_stethoscope",
    group: "registrations",
    permission: "professionals.read"
  },
  {
    to: "/registrations/procedures",
    label: "Procedimentos",
    icon: "sym_o_vaccines",
    group: "registrations",
    permission: "procedures.read"
  },
  {
    to: "/registrations/exams",
    label: "Exames",
    icon: "sym_o_microbiology",
    group: "registrations",
    permission: "exams.read"
  },
  {
    to: "/team",
    label: "Equipe",
    icon: "sym_o_group",
    group: "clinic",
    permission: "team.read"
  },
  {
    // Até a tela de Configurações da clínica existir (Fase 4 do redesign),
    // o item leva às credenciais/chave de API.
    to: "/credentials",
    label: "Configurações",
    shortLabel: "Ajustes",
    icon: "sym_o_settings",
    group: "clinic"
  }
];

/** Abas fixas da barra inferior do celular (a 5ª é "Mais"). */
export const BOTTOM_NAV_PATHS = ["/", "/appointments", "/patients", "/team"];

export function visibleNavItems(can: (code: string) => boolean): NavItem[] {
  return NAV_ITEMS.filter(item => !item.permission || can(item.permission));
}

/** Itens visíveis agrupados na ordem do menu (grupos vazios somem). */
export function groupedNavItems(
  can: (code: string) => boolean
): { group: NavGroup; label: string; items: NavItem[] }[] {
  const visible = visibleNavItems(can);
  return (Object.keys(NAV_GROUP_LABELS) as NavGroup[])
    .map(group => ({
      group,
      label: NAV_GROUP_LABELS[group],
      items: visible.filter(item => item.group === group)
    }))
    .filter(section => section.items.length > 0);
}

/** Item de navegação dono da rota (prefixo mais longo vence; "/" só exato). */
export function navItemForPath(path: string): NavItem | undefined {
  return [...NAV_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find(item =>
      item.to === "/"
        ? path === "/"
        : path === item.to || path.startsWith(`${item.to}/`)
    );
}

export type BreadcrumbItem = { label: string; to?: string };

/**
 * Breadcrumb "Home / Cadastros / Profissionais". O título da página vence o
 * rótulo do item (ex.: "Meu perfil" fora do menu).
 */
export function breadcrumbFor(path: string, title = ""): BreadcrumbItem[] {
  if (path === "/") return [{ label: "Home" }];

  const item = navItemForPath(path);
  const label = title || item?.label || "";
  const current =
    item?.group === "registrations" ? `Cadastros / ${label}` : label;

  return [{ label: "Home", to: "/" }, ...(current ? [{ label: current }] : [])];
}
