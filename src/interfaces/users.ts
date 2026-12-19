export enum AccessType {
  ROOT = 0,
  ADMIN = 1,
  BASIC = 2,
  USER = 3
}

export enum EspecialtyArea {
  PSYCHOLOGIST = "psychologist",
  SPEECH_THERAPIST = "speech_therapist",
  NUTRITIONIST = "nutritionist",
  PHYSIOTHERAPIST = "physiotherapist",
  DENTIST = "dentist",
  PHARMACIST = "pharmacist",
  NURSE = "nurse",
  OCCUPATIONAL_THERAPIST = "occupational_therapist",
  CLINIC = "clinic"
}

export const AccessTypeList = [
  { name: "Root", value: AccessType.ROOT },
  { name: "Admin", value: AccessType.ADMIN },
  { name: "Básico", value: AccessType.BASIC },
  { name: "Usuário", value: AccessType.USER }
];

export const EspecialtyAreaList = [
  { name: "Psicólogo", value: EspecialtyArea.PSYCHOLOGIST },
  { name: "Fonoaudiólogo", value: EspecialtyArea.SPEECH_THERAPIST },
  { name: "Nutricionista", value: EspecialtyArea.NUTRITIONIST },
  { name: "Fisioterapeuta", value: EspecialtyArea.PHYSIOTHERAPIST },
  { name: "Dentista", value: EspecialtyArea.DENTIST },
  { name: "Farmacêutico", value: EspecialtyArea.PHARMACIST },
  { name: "Enfermeiro", value: EspecialtyArea.NURSE },
  {
    name: "Terapeuta Ocupacional",
    value: EspecialtyArea.OCCUPATIONAL_THERAPIST
  },
  { name: "Clínica", value: EspecialtyArea.CLINIC }
];

/**
 * Usuário autenticado, como o login/cadastro devolvem (`user.serialize()` da
 * API, camelCase) depois do `withSnakeKeys`. Sem a senha.
 */
export interface IAuthUser {
  id: string;
  name: string;
  lastname?: string | null;
  username?: string | null;
  cnpjf?: string | null;
  email?: string | null;
  phone?: string | null;
  site_page?: string | null;
  birthday?: string | null;
  access_type?: AccessType | null;
  especialty_area?: EspecialtyArea | string | null;
  roles?: string[] | null;
  logo?: string | null;
  max_users?: number | null;
  sub_expires_at?: string | null;
  active?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Resposta do login e do cadastro: o usuário e o token da conta. */
export interface IAuthSession extends IAuthUser {
  token: string;
}

/** Resposta de POST /auth/find-by-cnjpf-username. */
export interface IFindUserResult {
  msg: string;
  /** O identificador enviado (e-mail ou CPF/CNPJ). */
  payload: string;
}
