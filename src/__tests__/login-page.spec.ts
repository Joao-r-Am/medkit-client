import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";

type Query = Record<string, string>;

const { holder, replaceMock } = vi.hoisted(() => ({
  holder: { route: { path: "/login", query: {} as Query } },
  replaceMock: vi.fn()
}));

// A aba vive na URL: o teste controla a query e observa o router.replace.
vi.mock("vue-router", () => ({
  useRoute: () => holder.route,
  useRouter: () => ({ replace: replaceMock, push: vi.fn() })
}));

const stubs = {
  AuthShell: {
    props: ["headline", "lead"],
    template:
      '<div><h2 data-test="headline">{{ headline }}</h2><slot name="aside" /><slot /></div>'
  },
  AuthBenefits: { template: '<ul data-test="benefits" />' },
  AuthSteps: { template: '<ol data-test="steps" />' },
  LoginForm: {
    emits: ["change_auth", "create-account"],
    template:
      '<div data-test="login-form"><button data-test="not-found" @click="$emit(\'change_auth\', \'123.456.789-00\')" /></div>'
  },
  CreateAccountForm: {
    props: ["cnpjf"],
    template: '<div data-test="create-form">{{ cnpjf }}</div>'
  }
};

async function mountPage() {
  const { default: LoginPage } = await import("@/pages/login.vue");
  return mount(LoginPage, { global: { stubs } });
}

describe("pages/login", () => {
  beforeEach(() => {
    holder.route = reactive({ path: "/login", query: {} as Query });
    replaceMock.mockReset();
    replaceMock.mockImplementation((to: { query: Query }) => {
      holder.route.query = to.query;
    });
  });

  it("abre na aba Entrar com os benefícios no painel", async () => {
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="login-form"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="benefits"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="headline"]').text()).toBe(
      "Bom te ver de volta"
    );
    expect(
      wrapper.find('[data-test="tab-login"]').attributes("aria-selected")
    ).toBe("true");
  });

  it("?tab=create abre direto o cadastro (link da landing)", async () => {
    holder.route.query = { tab: "create" };
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="create-form"]').exists()).toBe(true);
    expect(
      wrapper.find('[data-test="tab-create"]').attributes("aria-selected")
    ).toBe("true");
  });

  it("trocar para Criar conta grava ?tab=create na URL", async () => {
    const wrapper = await mountPage();
    await wrapper.find('[data-test="tab-create"]').trigger("click");
    await nextTick();

    expect(replaceMock).toHaveBeenCalledWith({
      path: "/login",
      query: { tab: "create" }
    });
    expect(wrapper.find('[data-test="create-form"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="steps"]').exists()).toBe(true);
  });

  it("identificador não encontrado abre o cadastro já preenchido", async () => {
    const wrapper = await mountPage();
    await wrapper.find('[data-test="not-found"]').trigger("click");
    await nextTick();

    expect(wrapper.find('[data-test="create-form"]').text()).toBe(
      "123.456.789-00"
    );
  });

  it("clicar na aba já ativa não mexe na URL", async () => {
    const wrapper = await mountPage();
    await wrapper.find('[data-test="tab-login"]').trigger("click");

    expect(replaceMock).not.toHaveBeenCalled();
  });
});
