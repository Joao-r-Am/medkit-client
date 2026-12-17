import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import LandingTopbar from "@/components/landing/LandingTopbar.vue";
import LandingFeatureSection from "@/components/landing/LandingFeatureSection.vue";
import {
  LANDING_NAV,
  LANDING_SECTIONS,
  type LandingSection
} from "@/components/landing/landing-content";

const stubs = {
  QIcon: { template: "<i />" },
  QBtn: { props: ["label"], template: "<button>{{ label }}</button>" }
};

function mountSection(section: LandingSection) {
  return mount(LandingFeatureSection, {
    props: { section },
    global: { stubs }
  });
}

describe("components/landing", () => {
  it("marca com selo só os recursos que ainda não existem", () => {
    const wrapper = mountSection({
      id: "teste",
      eyebrow: "Teste",
      title: "Seção",
      lead: "Apoio",
      tone: "ivory",
      features: [
        { icon: "sym_o_check", title: "Pronto", description: "Já existe" },
        {
          icon: "sym_o_schedule",
          title: "Futuro",
          description: "Ainda não",
          soon: true
        }
      ]
    });

    const cards = wrapper.findAll('[data-test="landing-feature"]');
    expect(cards).toHaveLength(2);
    expect(cards[0]!.text()).not.toContain("Em desenvolvimento");
    expect(cards[1]!.text()).toContain("Em desenvolvimento");
  });

  it("usa o id da seção como âncora do menu", () => {
    const section = LANDING_SECTIONS[0]!;
    const wrapper = mountSection(section);

    expect(wrapper.find("section").attributes("id")).toBe(section.id);
    expect(wrapper.find("h2").attributes("id")).toBe(`${section.id}-title`);
  });

  it("toda âncora do menu aponta para uma seção existente", () => {
    const ids = LANDING_SECTIONS.map(section => section.id);
    for (const item of LANDING_NAV) expect(ids).toContain(item.id);
  });

  it("financeiro inteiro aparece como em desenvolvimento (sem API)", () => {
    const finance = LANDING_SECTIONS.find(
      section => section.id === "financeiro"
    )!;
    expect(finance.features.every(feature => feature.soon)).toBe(true);
  });

  describe("navegação entre seções", () => {
    afterEach(() => {
      document.body.innerHTML = "";
    });

    it("rola até a seção sem trocar a rota (router em modo hash)", async () => {
      const section = document.createElement("section");
      section.id = "pacientes";
      const scrollIntoView = vi.fn();
      section.scrollIntoView = scrollIntoView;
      document.body.appendChild(section);

      const wrapper = mount(LandingTopbar, {
        global: { stubs: { ...stubs, BrandMark: true } }
      });
      const link = wrapper.find('[data-test="landing-nav-pacientes"]');
      const click = new MouseEvent("click", { cancelable: true });
      link.element.dispatchEvent(click);

      // o href "#pacientes" viraria a rota /pacientes: o clique é cancelado
      expect(click.defaultPrevented).toBe(true);
      expect(scrollIntoView).toHaveBeenCalledWith(
        expect.objectContaining({ block: "start" })
      );
      expect(document.activeElement).toBe(section);
      wrapper.unmount();
    });
  });
});
