/**
 * Força da senha para o medidor do cadastro. É só orientação: a regra que
 * bloqueia o envio é o mínimo da API (6 caracteres).
 */
export const PASSWORD_MIN_LENGTH = 6;

export type PasswordStrength = {
  /** 0 (vazia) a 3 (8+ caracteres, número e letra maiúscula). */
  score: 0 | 1 | 2 | 3;
  label: string;
  hint: string;
};

export function passwordStrength(password: string): PasswordStrength {
  if (!password) {
    return {
      score: 0,
      label: "",
      hint: "Use 8+ caracteres com número e letra maiúscula."
    };
  }

  const missing: string[] = [];
  if (password.length < 8) missing.push("8+ caracteres");
  if (!/\d/.test(password)) missing.push("um número");
  if (!/[A-Z]/.test(password)) missing.push("uma letra maiúscula");

  const score = Math.max(1, 3 - missing.length) as 1 | 2 | 3;

  if (missing.length === 0) {
    return { score: 3, label: "Boa", hint: "Boa senha." };
  }

  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;

  return {
    score,
    label: score === 1 ? "Fraca" : "Média",
    hint: `Falta ${list}.`
  };
}

export function validatePassword(value: unknown): true | string {
  const password = typeof value === "string" ? value : "";
  if (!password) return "Informe a senha";
  return password.length >= PASSWORD_MIN_LENGTH
    ? true
    : `A senha precisa de pelo menos ${PASSWORD_MIN_LENGTH} caracteres`;
}
