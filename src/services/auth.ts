import type { AxiosResponse } from "axios";
import httpClient from "./http";
import { buildError, type ServiceResult } from "./utils";
import { withSnakeKeys } from "../utils/api-shape";
import type { IClinicSelection } from "../interfaces/clinic";
import type { IAuthSession, IFindUserResult } from "../interfaces/users";

type RegisterPayload = {
  name: string;
  lastname: string;
  especialty_area: string;
  email: string;
  password: string;
  phone: string;
  cnpjf: string;
};

type LoginPayload = {
  identificator: string;
  password: string;
};

type SelectClinicPayload = {
  membership_id: string;
};

/**
 * Os métodos de auth devolvem a resposta do axios em `data` (formato herdado
 * do medkit-cli: quem chama lê `data.data`). O usuário já vem com as chaves
 * em snake_case.
 */
type AuthResult<T> = ServiceResult<AxiosResponse<T>>;

function withUser(response: AxiosResponse<unknown>): AuthResult<IAuthSession> {
  return {
    data: { ...response, data: withSnakeKeys<IAuthSession>(response.data) },
    error: buildError(response)
  };
}

// TODO: tratar para quando o token expirar
export default {
  async register(payload: RegisterPayload): Promise<AuthResult<IAuthSession>> {
    const { name, lastname, especialty_area, email, password, phone, cnpjf } =
      payload;
    const response = await httpClient.post<unknown>("/auth/register", {
      name,
      lastname,
      especialty_area,
      email,
      password,
      phone,
      cnpjf
    });
    return withUser(response);
  },

  async login({
    identificator,
    password
  }: LoginPayload): Promise<AuthResult<IAuthSession>> {
    const response = await httpClient.post<unknown>("/auth/login", {
      identificator,
      password
    });
    return withUser(response);
  },

  async findByCnpjfOrUsername(
    payload: string
  ): Promise<AuthResult<IFindUserResult>> {
    const response = await httpClient.post<IFindUserResult>(
      "/auth/find-by-cnjpf-username",
      { payload }
    );
    return { data: response, error: buildError(response) };
  },

  /** Emite um novo token já com o contexto da clínica escolhida. */
  async selectClinic({
    membership_id
  }: SelectClinicPayload): Promise<AuthResult<IClinicSelection>> {
    const response = await httpClient.post<IClinicSelection>(
      "/auth/select-clinic",
      { membership_id }
    );
    return { data: response, error: buildError(response) };
  }
};
