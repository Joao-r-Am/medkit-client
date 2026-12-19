import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppSidebar from "@/components/layout/AppSidebar.vue";
import PatientsPage from "@/pages/patients.vue";
import ExamsPage from "@/pages/registrations/exams.vue";
import ProfessionalsPage from "@/pages/registrations/professionals.vue";
import ProceduresPage from "@/pages/registrations/procedures.vue";

const { canMock, currentUser } = vi.hoisted(() => ({
  canMock: vi.fn(),
  currentUser: {} as Record<string, unknown>
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({ state: { currentUser }, $reset: vi.fn() })
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    can: canMock,
    state: { activeContext: { clinic: { clinic_name: "Clínica X" } } },
    $reset: vi.fn()
  })
}));

vi.mock("@/components/modals/ModalUserEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalExamEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalProcedureEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalProfessionalEdit.vue", () => ({
  default: { template: "<div />" }
}));

vi.mock("@/services/queries", () => ({
  prefetchRoute: vi.fn().mockResolvedValue(undefined),
  invalidate: vi.fn(),
  isStaleError: vi.fn().mockReturnValue(false),
  loadPatients: vi.fn().mockResolvedValue({ items: [], truncated: false }),
  loadExamsPage: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  defaultExamsQuery: () => ({ page: 1, limit: 10, search: "" }),
  EXAM_SEARCH_LIMIT: 100,
  loadProcedures: vi.fn().mockResolvedValue({ items: [], truncated: false }),
  loadProfessionals: vi.fn().mockResolvedValue({ items: [], truncated: false }),
  loadAllScheduleSlots: vi
    .fn()
    .mockResolvedValue({ items: [], truncated: false }),
  loadTodayAppointmentsCount: vi.fn().mockResolvedValue(0)
}));

const AppLayoutStub = { template: "<div><slot /></div>", props: ["title"] };

const AppTableStub = {
  template: `<div><slot name="cell-actions" :row="{ id: 'r1', name: 'Item' }" /></div>`,
  props: ["rows", "columns", "loading"]
};

const pageStubs = {
  AppLayout: AppLayoutStub,
  AppTable: AppTableStub
};

async function mountPages() {
  const pages = [
    mount(PatientsPage, { global: { stubs: pageStubs } }),
    mount(ExamsPage, { global: { stubs: pageStubs } }),
    mount(ProceduresPage, { global: { stubs: pageStubs } }),
    mount(ProfessionalsPage, { global: { stubs: pageStubs } })
  ] as const;
  await flushPromises();
  return pages;
}

describe("permissões na UI", () => {
  beforeEach(() => {
    canMock.mockReset();
    for (const key of Object.keys(currentUser)) delete currentUser[key];
  });

  it("Mostra no menu apenas os cadastros permitidos", () => {
    canMock.mockImplementation(code =>
      ["appointments.read", "patients.read", "procedures.read"].includes(code)
    );

    const wrapper = mount(AppSidebar);

    expect(wrapper.text()).toContain("Agendamentos");
    expect(wrapper.text()).toContain("Pacientes");
    expect(wrapper.text()).toContain("Procedimentos");
    expect(wrapper.text()).not.toContain("Exames");
    expect(wrapper.text()).not.toContain("Equipe");
    wrapper.unmount();
  });

  it("Esconde as seções do menu sem permissão de leitura", () => {
    canMock.mockReturnValue(false);

    const wrapper = mount(AppSidebar);

    expect(wrapper.text()).not.toContain("Agendamentos");
    expect(wrapper.text()).not.toContain("Pacientes");
    expect(wrapper.text()).not.toContain("Cadastros");
    expect(wrapper.text()).not.toContain("Equipe");
    expect(wrapper.text()).toContain("Home");
    wrapper.unmount();
  });

  it("Mostra criar/editar quando a permissão de escrita existe", async () => {
    canMock.mockImplementation(code => code.endsWith(".write"));
    currentUser.accessType = 0;

    const pages = await mountPages();
    const [patients, exams, procedures, professionals] = pages;

    expect(patients.find('[data-test="create-patient"]').exists()).toBe(true);
    expect(patients.find('[data-test="edit-patient"]').exists()).toBe(true);
    expect(exams.find('[data-test="create-exam"]').exists()).toBe(true);
    expect(exams.find('[data-test="edit-exam"]').exists()).toBe(true);
    expect(procedures.find('[data-test="create-procedure"]').exists()).toBe(
      true
    );
    expect(procedures.find('[data-test="edit-procedure"]').exists()).toBe(true);
    expect(
      professionals.find('[data-test="create-professional"]').exists()
    ).toBe(true);
    expect(professionals.find('[data-test="edit-professional"]').exists()).toBe(
      true
    );

    pages.forEach(page => page.unmount());
  });

  it("Esconde criar/editar sem a permissão de escrita", async () => {
    canMock.mockReturnValue(false);

    const pages = await mountPages();
    const [patients, exams, procedures, professionals] = pages;

    expect(patients.find('[data-test="create-patient"]').exists()).toBe(false);
    expect(patients.find('[data-test="edit-patient"]').exists()).toBe(false);
    expect(exams.find('[data-test="create-exam"]').exists()).toBe(false);
    expect(exams.find('[data-test="edit-exam"]').exists()).toBe(false);
    expect(exams.find('[data-test="view-exam"]').exists()).toBe(true);
    expect(procedures.find('[data-test="create-procedure"]').exists()).toBe(
      false
    );
    expect(procedures.find('[data-test="edit-procedure"]').exists()).toBe(
      false
    );
    expect(
      professionals.find('[data-test="create-professional"]').exists()
    ).toBe(false);
    expect(professionals.find('[data-test="edit-professional"]').exists()).toBe(
      false
    );

    pages.forEach(page => page.unmount());
  });

  it("Exames: só o usuário root da plataforma altera o catálogo", async () => {
    canMock.mockReturnValue(true);
    currentUser.accessType = 1;

    const wrapper = mount(ExamsPage, { global: { stubs: pageStubs } });
    await flushPromises();

    expect(wrapper.find('[data-test="create-exam"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="edit-exam"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="exams-readonly"]').exists()).toBe(true);
    wrapper.unmount();
  });
});
