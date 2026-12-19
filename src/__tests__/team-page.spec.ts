import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyMock } from "@/__tests__/setup";
import InviteDialog from "@/components/team/InviteDialog.vue";
import { notify } from "@/services/clinic-lifecycle";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  members: vi.fn(),
  resend: vi.fn(),
  revoke: vi.fn(),
  roles: vi.fn(),
  create: vi.fn(),
  currentUser: { id: "u-me", name: "Joana" } as Record<string, unknown>
}));

// O setup global mocka o store; a página usa o store real (clinic_id via
// contexto persistido no localStorage).
vi.mock("@/stores/clinic", async importOriginal => ({
  ...(await importOriginal())
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({ state: { currentUser: mocks.currentUser } })
}));

vi.mock("@/services", () => ({
  default: {
    invitations: {
      list: mocks.list,
      resend: mocks.resend,
      revoke: mocks.revoke,
      create: mocks.create
    },
    clinics: { roles: mocks.roles, members: mocks.members }
  }
}));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: { template: "<div><slot /></div>", props: ["title"] }
}));

const stubs = {
  QBtn: {
    template:
      '<button v-bind="$attrs" @click="$emit(\'click\')">{{ label }}<slot /></button>',
    props: ["label", "icon", "loading", "color", "flat"],
    emits: ["click"]
  },
  QIcon: { template: "<span />", props: ["name", "size"] },
  QSkeleton: { template: "<div />", props: ["type", "width", "size"] },
  QMenu: { template: "<div><slot /></div>" },
  QList: { template: "<div><slot /></div>" },
  QItem: {
    props: { clickable: Boolean, disable: Boolean },
    emits: ["click"],
    template:
      '<div role="menuitem" :aria-disabled="disable ? \'true\' : undefined" @click="!disable && $emit(\'click\')"><slot /></div>'
  },
  QItemSection: { template: "<span><slot /></span>" },
  QInput: {
    props: ["modelValue"],
    emits: ["update:model-value"],
    template:
      '<input data-test="search" :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" />'
  },
  QDialog: { props: ["modelValue"], template: "<div><slot /></div>" },
  QForm: { template: "<form><slot /></form>" }
};

async function mountPage() {
  const { default: TeamPage } = await import("@/pages/team.vue");
  const wrapper = mount(TeamPage, {
    global: { stubs, directives: { ClosePopup: {} } }
  });
  await flushPromises();
  return wrapper;
}

const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString();

function invitation(overrides: Record<string, unknown> = {}) {
  return {
    id: "i1",
    clinic_id: "c1",
    email: "nova@medkit.com",
    status: "pending",
    expires_at: inDays(2),
    accepted_at: null,
    role: { id: "r-op", name: "operator" },
    invited_by: { id: "u-me", name: "Joana" },
    ...overrides
  };
}

function member(overrides: Record<string, unknown> = {}) {
  return {
    membership_id: "m1",
    status: "active",
    user: { id: "u-me", name: "Joana", lastname: "Lima", email: "joana@x.com" },
    roles: [{ id: "r-owner", name: "owner" }],
    ...overrides
  };
}

const TEAM = {
  members: [
    member(),
    member({
      membership_id: "m2",
      user: { id: "u2", name: "Bruno", lastname: "Reis", email: "bruno@x.com" },
      roles: [{ id: "r-prof", name: "professional" }]
    })
  ],
  invitations: [
    invitation(),
    invitation({
      id: "i2",
      email: "bruno@x.com",
      status: "accepted",
      accepted_at: "2026-11-19T12:00:00.000Z"
    }),
    invitation({ id: "i3", email: "saiu@x.com", status: "revoked" })
  ]
};

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

const rowKeys = (wrapper: Wrapper) =>
  wrapper
    .findAll("[data-test^='row-']")
    .filter(row => row.attributes("data-test") !== "row-status")
    .map(row => row.attributes("data-test"));

async function clickChip(wrapper: Wrapper, label: string) {
  await wrapper
    .findAll("button.mk-chip")
    .find(button => button.text() === label)!
    .trigger("click");
  await flushPromises();
}

function setPermissions(permissions: string[]) {
  const context = JSON.parse(localStorage.getItem("clinic")!);
  localStorage.setItem("clinic", JSON.stringify({ ...context, permissions }));
}

describe("pages/team", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    notifyMock.mockReset();
    mocks.members.mockResolvedValue(TEAM.members);
    mocks.list.mockResolvedValue(TEAM.invitations);
    mocks.roles.mockResolvedValue([]);
    localStorage.clear();
    localStorage.setItem(
      "clinic",
      JSON.stringify({
        membership_id: "m1",
        clinic_id: "c1",
        clinic: { id: "c1", name: "Clínica X", max_users: 5 },
        permissions: ["team.read", "team.invite", "team.manage"]
      })
    );
  });

  it("mostra skeletons enquanto carrega", async () => {
    mocks.members.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountPage();

    expect(wrapper.find('[data-testid="skeleton"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("lista membros e convites numa lista só, você primeiro", async () => {
    const wrapper = await mountPage();

    expect(rowKeys(wrapper)).toEqual([
      "row-member:m1",
      "row-member:m2",
      "row-invitation:i1",
      "row-invitation:i3"
    ]);
    expect(wrapper.text()).toContain(
      "Quem tem acesso à Clínica X e com qual papel."
    );

    const me = wrapper.find('[data-test="row-member:m1"]');
    expect(me.text()).toContain("Joana Lima");
    expect(me.text()).toContain("Você");
    expect(me.text()).toContain("Proprietário");
    // sem menu na própria linha
    expect(me.find('[data-test^="menu-"]').exists()).toBe(false);

    const bruno = wrapper.find('[data-test="row-member:m2"]');
    expect(bruno.text()).toContain(
      "Convidado por Joana · aceito em 19/11/2026"
    );
    expect(bruno.find('[data-test="row-status"]').text()).toBe("Ativo");

    expect(
      wrapper
        .find('[data-test="row-invitation:i1"] [data-test="row-status"]')
        .text()
    ).toBe("Aguardando aceite");
    expect(
      wrapper
        .find('[data-test="row-invitation:i3"] [data-test="row-status"]')
        .text()
    ).toBe("Revogado");
    wrapper.unmount();
  });

  it("filtra por status e busca por nome ou e-mail", async () => {
    const wrapper = await mountPage();

    await clickChip(wrapper, "Pendentes");
    expect(rowKeys(wrapper)).toEqual(["row-invitation:i1"]);

    await clickChip(wrapper, "Todos");
    await wrapper.find('[data-test="search"]').setValue("bruno");
    await flushPromises();
    expect(rowKeys(wrapper)).toEqual(["row-member:m2"]);

    await wrapper.find('[data-test="search"]').setValue("ninguem");
    await flushPromises();
    expect(wrapper.find('[data-test="team-empty"]').text()).toContain(
      "Ninguém com esses filtros"
    );
    wrapper.unmount();
  });

  it("reenvia o convite pelo menu e recarrega", async () => {
    mocks.resend.mockResolvedValue({});
    const wrapper = await mountPage();

    await wrapper.find('[data-test="resend-i1"]').trigger("click");
    await flushPromises();

    expect(mocks.resend).toHaveBeenCalledWith("c1", "i1");
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Convite reenviado!" })
    );
    expect(mocks.list).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("revoga após confirmar e recarrega", async () => {
    mocks.revoke.mockResolvedValue({});
    const wrapper = await mountPage();

    await wrapper.find('[data-test="revoke-i1"]').trigger("click");
    expect(wrapper.text()).toContain(
      "O link de nova@medkit.com deixará de funcionar."
    );

    await wrapper.find('[data-test="confirm-revoke"]').trigger("click");
    await flushPromises();

    expect(mocks.revoke).toHaveBeenCalledWith("c1", "i1");
    expect(mocks.list).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("Convidar de novo abre o convite com o e-mail do revogado", async () => {
    const wrapper = await mountPage();

    await wrapper.find('[data-test="reinvite-i3"]').trigger("click");
    await flushPromises();

    const dialog = wrapper.findComponent(InviteDialog);
    expect(dialog.props()).toMatchObject({
      modelValue: true,
      email: "saiu@x.com"
    });
    wrapper.unmount();
  });

  it("membros: trocar papel e remover aparecem como Em breve", async () => {
    const wrapper = await mountPage();

    const item = wrapper.find('[data-test="change-role-member:m2"]');
    expect(item.attributes("aria-disabled")).toBe("true");
    expect(item.text()).toContain("Em breve");
    wrapper.unmount();
  });

  it("sem team.manage não oferece reenviar nem revogar", async () => {
    setPermissions(["team.read", "team.invite"]);
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="open-invite"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="resend-i1"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="revoke-i1"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="menu-invitation:i1"]').exists()).toBe(
      false
    );
    expect(wrapper.find('[data-test="pending-resend"]').exists()).toBe(false);
    // o revogado ainda pode ser convidado de novo
    expect(wrapper.find('[data-test="reinvite-i3"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("só leitura: sem Convidar e sem ações de convite", async () => {
    setPermissions(["team.read"]);
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="open-invite"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="reinvite-i3"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("aviso de convites aguardando com o que expira primeiro", async () => {
    mocks.list.mockResolvedValue([
      invitation({ id: "late", email: "depois@x.com", expires_at: inDays(6) }),
      invitation({ id: "soon", email: "antes@x.com", expires_at: inDays(1) }),
      invitation({ id: "old", email: "velho@x.com", expires_at: inDays(-1) })
    ]);
    mocks.resend.mockResolvedValue({});
    const wrapper = await mountPage();

    const notice = wrapper.find('[data-test="pending-notice"]');
    expect(notice.text()).toContain("2 convites aguardando");
    expect(notice.text()).toContain("antes@x.com ainda não aceitou");
    expect(
      wrapper
        .find('[data-test="row-invitation:old"] [data-test="row-status"]')
        .text()
    ).toBe("Expirado");

    await wrapper.find('[data-test="pending-resend"]').trigger("click");
    await flushPromises();
    expect(mocks.resend).toHaveBeenCalledWith("c1", "soon");
    wrapper.unmount();
  });

  it("explica os papéis com textos das permissões reais", async () => {
    const wrapper = await mountPage();

    const card = wrapper.find('[data-test="roles-card"]').text();
    expect(card).toContain("Proprietário");
    expect(card).toContain("Não vê a equipe");
    expect(card).not.toContain("só a própria agenda");
    wrapper.unmount();
  });

  it("mostra o limite de usuários da clínica", async () => {
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="team-limit"]').text()).toBe(
      "Limite da clínica: 5 usuários"
    );
    wrapper.unmount();
  });

  it("erro com Tentar de novo", async () => {
    mocks.members.mockRejectedValueOnce({ response: { status: 403 } });
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="load-error"]').text()).toContain(
      "Você não tem permissão para ver a equipe desta clínica."
    );

    await wrapper.find('[data-test="load-error-retry"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-test="load-error"]').exists()).toBe(false);
    expect(rowKeys(wrapper)).toHaveLength(4);
    wrapper.unmount();
  });

  it("troca de clínica limpa filtros, fecha o convite e recarrega", async () => {
    const wrapper = await mountPage();

    await clickChip(wrapper, "Revogados");
    await wrapper.find('[data-test="open-invite"]').trigger("click");
    await flushPromises();
    const dialog = wrapper.findComponent(InviteDialog);
    expect((dialog.props() as { modelValue: boolean }).modelValue).toBe(true);

    const before = mocks.members.mock.calls.length;
    notify();
    await flushPromises();

    expect((dialog.props() as { modelValue: boolean }).modelValue).toBe(false);
    expect(rowKeys(wrapper)).toHaveLength(4);
    expect(mocks.members.mock.calls.length).toBe(before + 1);
    wrapper.unmount();
  });
});
