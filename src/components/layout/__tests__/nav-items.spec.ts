import { describe, expect, it } from "vitest";
import {
  breadcrumbFor,
  groupedNavItems,
  navItemForPath
} from "@/components/layout/nav-items";

const allow =
  (...codes: string[]) =>
  (code: string) =>
    codes.includes(code);

describe("nav-items", () => {
  it("agrupa os itens visíveis e some com grupos vazios", () => {
    const sections = groupedNavItems(
      allow("patients.read", "exams.read", "clinic.read")
    );

    expect(sections.map(section => section.label)).toEqual([
      "",
      "Cadastros",
      "Clínica"
    ]);
    expect(sections[0]!.items.map(item => item.label)).toEqual([
      "Home",
      "Pacientes"
    ]);
    expect(sections[1]!.items.map(item => item.label)).toEqual(["Exames"]);
    // Configurações exige `clinic.read` (todos os papéis do sistema têm)
    expect(sections[2]!.items.map(item => item.label)).toEqual([
      "Configurações"
    ]);
    expect(sections[2]!.items[0]!.to).toBe("/settings");
  });

  it("sem permissão nenhuma sobra só a Home", () => {
    const labels = groupedNavItems(() => false).flatMap(section =>
      section.items.map(item => item.label)
    );
    expect(labels).toEqual(["Home"]);
  });

  it("acha o item pela rota (sub-rota conta, '/' só exato)", () => {
    expect(navItemForPath("/")?.label).toBe("Home");
    expect(navItemForPath("/patients")?.label).toBe("Pacientes");
    expect(navItemForPath("/registrations/exams/123")?.label).toBe("Exames");
    expect(navItemForPath("/profile")).toBeUndefined();
  });

  it("monta o breadcrumb", () => {
    expect(breadcrumbFor("/")).toEqual([{ label: "Home" }]);
    expect(breadcrumbFor("/registrations/procedures")).toEqual([
      { label: "Home", to: "/" },
      { label: "Cadastros / Procedimentos" }
    ]);
    expect(breadcrumbFor("/profile", "Meu perfil")).toEqual([
      { label: "Home", to: "/" },
      { label: "Meu perfil" }
    ]);
  });
});
