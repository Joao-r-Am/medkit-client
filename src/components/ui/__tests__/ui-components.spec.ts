import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import ListToolbar from "@/components/ui/ListToolbar.vue";
import RoleTag from "@/components/ui/RoleTag.vue";
import RowActions from "@/components/ui/RowActions.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import StatusChip from "@/components/ui/StatusChip.vue";
import { statusTone } from "@/utils/appointment-utils";

describe("StatusChip", () => {
  it("mostra o rótulo pt-BR e as cores do status", () => {
    const wrapper = mount(StatusChip, { props: { status: "CONFIRMED" } });

    expect(wrapper.text()).toBe("Confirmado");
    expect(wrapper.attributes("style")).toContain("background: #E4EDE4");
  });

  it("status desconhecido cai no tom neutro e mostra o valor cru", () => {
    const wrapper = mount(StatusChip, { props: { status: "WHATEVER" } });

    expect(wrapper.text()).toBe("WHATEVER");
    expect(statusTone("WHATEVER")).toEqual(statusTone("OUTRO"));
  });

  it("aceita rótulo alternativo", () => {
    const wrapper = mount(StatusChip, {
      props: { status: "SCHEDULED", label: "Agend." }
    });
    expect(wrapper.text()).toBe("Agend.");
  });
});

describe("AvatarInitials", () => {
  it.each([
    ["Larissa Cardoso Pinto", 2, "LP"],
    ["Dra. Patrícia Machado", 2, "PM"],
    ["Cleitinho", 2, "CL"],
    ["Joanesburgo", 1, "J"],
    ["noseca6712@forims.com", 2, "NC"],
    ["", 2, "?"]
  ] as const)("%s → %s", (name, letters, expected) => {
    const wrapper = mount(AvatarInitials, { props: { name, letters } });
    expect(wrapper.text()).toBe(expected);
  });
});

describe("RoleTag", () => {
  it("traduz papéis de sistema e mantém os personalizados", () => {
    expect(mount(RoleTag, { props: { role: "owner" } }).text()).toBe(
      "Proprietário"
    );
    expect(mount(RoleTag, { props: { role: "Recepção" } }).text()).toBe(
      "Recepção"
    );
  });
});

describe("SoonFeature", () => {
  it("deixa o conteúdo inerte e mostra o selo", () => {
    const wrapper = mount(SoonFeature, {
      slots: { default: "<button>Exportar</button>" }
    });

    const content = wrapper.find(".mk-soon-feature__content");
    expect(content.attributes()).toHaveProperty("inert");
    expect(content.attributes("aria-disabled")).toBe("true");
    expect(wrapper.text()).toContain("Em breve");
  });
});

describe("ListToolbar", () => {
  const chips = [
    { label: "Todos", value: "" },
    { label: "Pendentes", value: "pending" }
  ];

  it("marca o chip ativo e emite a troca", async () => {
    const wrapper = mount(ListToolbar, {
      props: { chips, chip: "", searchable: false }
    });

    const buttons = wrapper.findAll("button.mk-chip");
    expect(buttons[0]!.attributes("aria-pressed")).toBe("true");
    expect(buttons[1]!.attributes("aria-pressed")).toBe("false");

    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("update:chip")).toEqual([["pending"]]);
  });

  it("só oferece limpar filtros quando a página pede", () => {
    const without = mount(ListToolbar, { props: { searchable: false } });
    expect(without.text()).not.toContain("Limpar filtros");

    const withClear = mount(ListToolbar, {
      props: { searchable: false, clearable: true }
    });
    expect(withClear.find(".mk-list-toolbar__clear").exists()).toBe(true);
  });
});

describe("RowActions", () => {
  // No teste o `q-btn` não é resolvido pelo plugin do Quasar
  const global = {
    stubs: {
      QBtn: {
        template:
          "<button type='button' @click=\"$emit('click')\"><slot /></button>",
        emits: ["click"]
      }
    }
  };

  it("emite editar e excluir com rótulos acessíveis", async () => {
    const wrapper = mount(RowActions, {
      props: { itemName: "Ana Ferreira", editTest: "edit-x" },
      global
    });

    const [edit, remove] = wrapper.findAll("button");
    expect(edit!.attributes("aria-label")).toBe("Editar Ana Ferreira");
    expect(edit!.attributes("data-test")).toBe("edit-x");
    expect(remove!.attributes("aria-label")).toBe("Excluir Ana Ferreira");

    await edit!.trigger("click");
    await remove!.trigger("click");
    expect(wrapper.emitted("edit")).toHaveLength(1);
    expect(wrapper.emitted("remove")).toHaveLength(1);
  });

  it("esconde editar sem permissão", () => {
    const wrapper = mount(RowActions, { props: { canEdit: false }, global });
    const buttons = wrapper.findAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.attributes("aria-label")).toBe("Excluir");
  });
});
