import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentRouteMock, notifyMock, pushMock } from "@/__tests__/setup";

const {
  cleanCurrentUserMock,
  resetClinicStoreMock,
  navigateMock,
  fetchMyClinicsMock,
  selectMembershipMock,
  clinicState,
  permissions,
  todayCountMock
} = vi.hoisted(() => ({
  cleanCurrentUserMock: vi.fn(),
  resetClinicStoreMock: vi.fn(),
  navigateMock: vi.fn(),
  fetchMyClinicsMock: vi.fn(),
  selectMembershipMock: vi.fn(),
  clinicState: {
    activeContext: null as null | {
      membership_id: string;
      clinic: { name: string; clinic_name?: string };
      roles: { id: string; name: string }[];
    },
    loading: false
  },
  permissions: { value: [] as string[] },
  todayCountMock: vi.fn()
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    state: { currentUser: { name: "Ana Souza" } },
    cleanCurrentUser: cleanCurrentUserMock
  })
}));

const memberships = [
  {
    membership_id: "m-1",
    status: "active",
    clinic: { id: "c-1", name: "Clínica Alpha" },
    roles: [{ id: "r1", name: "owner" }],
    permissions: []
  },
  {
    membership_id: "m-2",
    status: "active",
    clinic: { id: "c-2", name: "Clínica Beta" },
    roles: [{ id: "r2", name: "operator" }],
    permissions: []
  }
];

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: clinicState,
    can: (code: string) => permissions.value.includes(code),
    fetchMyClinics: fetchMyClinicsMock,
    activeMemberships: () => memberships,
    selectMembership: selectMembershipMock,
    $reset: resetClinicStoreMock
  })
}));

vi.mock("@/utils/navigate", () => ({
  useNavigate: () => ({ navigate: navigateMock })
}));

vi.mock("@/services/queries", () => ({
  loadTodayAppointmentsCount: todayCountMock,
  isStaleError: () => false,
  invalidate: vi.fn(),
  clinicScope: () => "test"
}));

vi.mock("@/components/layout/PatientSearch.vue", () => ({
  default: {
    name: "PatientSearch",
    template: '<div data-test="patient-search" />'
  }
}));

const stubs = {
  QIcon: { template: "<span />", props: ["name", "size", "color"] },
  QBtn: {
    template:
      '<button type="button" :aria-label="ariaLabel" @click="$emit(\'click\')"><slot /></button>',
    props: ["flat", "ariaLabel"],
    emits: ["click"]
  },
  QMenu: {
    template: "<div class='q-menu-stub'><slot /></div>",
    emits: ["before-show"],
    mounted(this: { $emit: (event: string) => void }) {
      this.$emit("before-show");
    }
  },
  QDialog: { template: "<div class='q-dialog-stub'><slot /></div>" },
  QCard: { template: "<div><slot /></div>" },
  QList: { template: "<div><slot /></div>" },
  QItem: {
    template:
      "<button type='button' @click=\"$emit('click')\"><slot /></button>",
    props: ["active", "clickable", "disable"],
    emits: ["click"]
  },
  QItemSection: { template: "<span><slot /></span>" },
  QItemLabel: { template: "<span><slot /></span>" },
  QSeparator: { template: "<hr />" },
  QSkeleton: { template: "<span />" },
  QSpinner: { template: "<span />" }
};

let wrapper: VueWrapper | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  fetchMyClinicsMock.mockResolvedValue(undefined);
  selectMembershipMock.mockResolvedValue(undefined);
  todayCountMock.mockResolvedValue(0);
  currentRouteMock.value = { path: "/" };
  clinicState.activeContext = {
    membership_id: "m-1",
    clinic: { name: "Clínica Alpha", clinic_name: "Clínica Alpha" },
    roles: [{ id: "r1", name: "owner" }]
  };
  permissions.value = [
    "appointments.read",
    "patients.read",
    "professionals.read",
    "procedures.read",
    "exams.read",
    "team.read",
    "clinic.read"
  ];
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("AppLayout", () => {
  const drawerStub = {
    name: "QDrawer",
    props: ["modelValue", "overlay", "behavior"],
    emits: ["update:modelValue"],
    template:
      '<aside :data-open="String(modelValue)" :data-overlay="String(overlay)"><slot /></aside>'
  };

  async function mountLayout(width: number) {
    const quasar = await import("quasar");
    vi.spyOn(quasar, "useQuasar").mockReturnValue({
      notify: notifyMock,
      screen: { width }
    } as unknown as ReturnType<typeof quasar.useQuasar>);
    const { default: AppLayout } =
      await import("@/components/layout/AppLayout.vue");
    wrapper = mount(AppLayout, {
      slots: { default: "<p>conteúdo</p>" },
      global: { stubs: { ...stubs, QDrawer: drawerStub } }
    });
    await flushPromises();
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function drawer() {
    return wrapper!.find('[data-test="layout-drawer"]');
  }

  it("no desktop o menu fica fixo e aberto", async () => {
    await mountLayout(1200);

    expect(drawer().attributes("data-open")).toBe("true");
    expect(drawer().attributes("data-overlay")).toBe("false");
    expect(wrapper!.find('[data-test="topbar-menu"]').exists()).toBe(false);
  });

  it("no celular o menu abre por cima pelo botão e fecha ao navegar", async () => {
    await mountLayout(390);

    expect(drawer().attributes("data-open")).toBe("false");
    expect(drawer().attributes("data-overlay")).toBe("true");
    expect(wrapper!.find(".mk-bottom-nav").exists()).toBe(false);

    await wrapper!.find('[data-test="topbar-menu"]').trigger("click");
    expect(drawer().attributes("data-open")).toBe("true");

    await wrapper!.find('[data-test="nav-/patients"]').trigger("click");
    expect(navigateMock).toHaveBeenCalledWith("/patients");
    expect(drawer().attributes("data-open")).toBe("false");
  });
});

describe("AppSidebar", () => {
  async function mountSidebar() {
    const { default: AppSidebar } =
      await import("@/components/layout/AppSidebar.vue");
    wrapper = mount(AppSidebar, { global: { stubs } });
    await flushPromises();
  }

  it("mostra grupos, usuário e papel na clínica ativa", async () => {
    await mountSidebar();

    const text = wrapper!.text();
    expect(text).toContain("Cadastros");
    expect(text).toContain("Clínica");
    expect(text).toContain("Ana Souza");
    expect(text).toContain("Proprietário");
  });

  it("marca o item da rota atual, inclusive em sub-rotas", async () => {
    currentRouteMock.value = { path: "/registrations/exams" };
    await mountSidebar();

    expect(wrapper!.find('[aria-current="page"]').text()).toContain("Exames");
  });

  it("mostra o contador de agendamentos de hoje", async () => {
    todayCountMock.mockResolvedValue(4);
    await mountSidebar();

    const item = wrapper!.find('[data-test="nav-/appointments"]');
    expect(item.find(".mk-sidebar__count").text()).toBe("4");
  });

  it("não busca o contador sem permissão de agenda", async () => {
    permissions.value = ["patients.read"];
    await mountSidebar();

    expect(todayCountMock).not.toHaveBeenCalled();
    expect(wrapper!.text()).not.toContain("Agendamentos");
  });

  it("navega para o perfil e sai da sessão", async () => {
    await mountSidebar();

    await wrapper!.find('[data-test="sidebar-profile"]').trigger("click");
    expect(navigateMock).toHaveBeenCalledWith("/profile");

    await wrapper!.find('[data-test="sidebar-logout"]').trigger("click");
    expect(cleanCurrentUserMock).toHaveBeenCalled();
    expect(resetClinicStoreMock).toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith("/auth");
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "info", message: "Sessão encerrada" })
    );
  });
});

describe("AppTopbar", () => {
  async function mountTopbar(props: Record<string, unknown> = {}) {
    const { default: AppTopbar } =
      await import("@/components/layout/AppTopbar.vue");
    wrapper = mount(AppTopbar, { props, global: { stubs } });
    await flushPromises();
  }

  it("mostra breadcrumb, busca de paciente e clínica ativa", async () => {
    currentRouteMock.value = { path: "/registrations/professionals" };
    await mountTopbar({ title: "Profissionais" });

    const crumbs = wrapper!
      .find("nav")
      .findAll("a, span")
      .map(node => node.text().trim());
    expect(crumbs).toEqual(["Home", "/", "Cadastros / Profissionais"]);
    expect(wrapper!.find('[data-test="patient-search"]').exists()).toBe(true);
    expect(wrapper!.text()).toContain("Clínica Alpha");
  });

  it("sem clínica ativa avisa e esconde a busca", async () => {
    clinicState.activeContext = null;
    await mountTopbar();

    expect(wrapper!.text()).toContain("Nenhuma clínica ativa");
    expect(wrapper!.find('[data-test="patient-search"]').exists()).toBe(false);
  });

  it("no celular mostra menu, marca e clínica (à direita), sem breadcrumb", async () => {
    await mountTopbar({ compact: true });

    expect(wrapper!.find("nav").exists()).toBe(false);
    expect(wrapper!.find('[data-test="patient-search"]').exists()).toBe(false);
    const children = wrapper!.element.children;
    expect(children[children.length - 1]?.getAttribute("data-test")).toBe(
      "clinic-switcher"
    );

    await wrapper!.find('[data-test="topbar-menu"]').trigger("click");
    expect(wrapper!.emitted("toggle-menu")).toHaveLength(1);
  });
});

describe("ClinicSwitcher", () => {
  async function mountSwitcher() {
    const { default: ClinicSwitcher } =
      await import("@/components/layout/ClinicSwitcher.vue");
    wrapper = mount(ClinicSwitcher, { global: { stubs } });
    await flushPromises();
  }

  it("carrega as clínicas e troca para a escolhida", async () => {
    await mountSwitcher();
    expect(fetchMyClinicsMock).toHaveBeenCalled();

    await wrapper!.find('[data-test="clinic-option-m-2"]').trigger("click");
    await flushPromises();

    expect(selectMembershipMock).toHaveBeenCalledWith("m-2");
    expect(pushMock).toHaveBeenCalledWith("/");
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "positive" })
    );
  });

  it("escolher a clínica atual não faz nada", async () => {
    await mountSwitcher();

    await wrapper!.find('[data-test="clinic-option-m-1"]').trigger("click");
    await flushPromises();

    expect(selectMembershipMock).not.toHaveBeenCalled();
  });

  it("avisa quando a troca falha", async () => {
    selectMembershipMock.mockRejectedValueOnce(new Error("x"));
    await mountSwitcher();

    await wrapper!.find('[data-test="clinic-option-m-2"]').trigger("click");
    await flushPromises();

    expect(pushMock).not.toHaveBeenCalled();
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "negative" })
    );
  });
});
