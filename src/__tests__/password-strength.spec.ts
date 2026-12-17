import { describe, expect, it } from "vitest";
import { passwordStrength, validatePassword } from "@/utils/password";

describe("utils/password", () => {
  it("senha vazia tem força 0 e a dica padrão", () => {
    expect(passwordStrength("")).toMatchObject({ score: 0, label: "" });
  });

  it("aponta o que falta para uma senha boa", () => {
    expect(passwordStrength("abc")).toMatchObject({
      score: 1,
      label: "Fraca",
      hint: "Falta 8+ caracteres, um número e uma letra maiúscula."
    });
    expect(passwordStrength("abcdefgh1")).toMatchObject({
      score: 2,
      label: "Média",
      hint: "Falta uma letra maiúscula."
    });
  });

  it("8+ caracteres com número e maiúscula é boa", () => {
    expect(passwordStrength("Clinica2026")).toMatchObject({
      score: 3,
      label: "Boa"
    });
  });

  it("valida o mínimo da API (6 caracteres)", () => {
    expect(validatePassword("")).toBe("Informe a senha");
    expect(validatePassword("12345")).toBe(
      "A senha precisa de pelo menos 6 caracteres"
    );
    expect(validatePassword("123456")).toBe(true);
  });
});
