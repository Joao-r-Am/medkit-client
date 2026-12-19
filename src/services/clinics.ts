import httpClient from "./http";
import type { DataEnvelope } from "../interfaces/api";
import type {
  IClinic,
  ICreateClinic,
  IClinicDetail,
  IClinicMember,
  IClinicMembershipGrant,
  ICnpjLookup,
  IMyClinic,
  IPermission,
  IRole
} from "../interfaces/clinic";
import { stripDocumentFormatting } from "../utils/validators";
import { withSnakeKeys } from "../utils/api-shape";

export default {
  /** Clínicas/vínculos do usuário autenticado (rota de conta, sem clínica ativa). */
  async myClinics(): Promise<IMyClinic[]> {
    const response =
      await httpClient.get<DataEnvelope<IMyClinic[]>>("/me/clinics");
    const { data } = response.data;
    return data;
  },

  /**
   * Consulta o CNPJ na Receitaws (via API) para preencher o form de
   * criação da clínica. Erros normalizados: CNPJ_INVALID, CNPJ_NOT_FOUND,
   * CNPJ_LOOKUP_RATE_LIMITED, CNPJ_LOOKUP_FAILED.
   */
  async lookupCnpj(cnpjf: string): Promise<ICnpjLookup> {
    const response = await httpClient.get<ICnpjLookup>(
      `/clinics/cnpj/${stripDocumentFormatting(cnpjf)}`
    );
    return response.data;
  },

  /**
   * Busca a clínica no banco local pelo CNPJ (GET /clinics/by-cnpj/:cnpj).
   * 404 (CLINIC_NOT_FOUND) quando nenhuma clínica do Medkit usa o CNPJ.
   */
  async findClinicByCnpj(cnpjf: string): Promise<IClinic> {
    const response = await httpClient.get<unknown>(
      `/clinics/by-cnpj/${stripDocumentFormatting(cnpjf)}`
    );
    return withSnakeKeys<IClinic>(response.data);
  },

  /**
   * Vincula o usuário autenticado a uma clínica existente
   * (POST /clinics/:id/link — membership ativa + papel operator).
   */
  async linkToClinic(clinicId: string): Promise<IClinicMembershipGrant> {
    const response = await httpClient.post<IClinicMembershipGrant>(
      `/clinics/${clinicId}/link`
    );
    return response.data;
  },

  /** Cria a clínica do usuário autenticado (ele passa a ser owner). */
  async createClinic(payload: ICreateClinic): Promise<IClinicMembershipGrant> {
    const response = await httpClient.post<IClinicMembershipGrant>(
      "/clinics",
      payload
    );
    return response.data;
  },

  /** Detalhe de uma clínica (exige vínculo ativo — 403 sem ele). */
  async getClinic(id: string): Promise<IClinicDetail> {
    const response = await httpClient.get<unknown>(`/clinics/${id}`);
    return withSnakeKeys<IClinicDetail>(response.data);
  },

  async members(id: string): Promise<IClinicMember[]> {
    const response = await httpClient.get<DataEnvelope<IClinicMember[]>>(
      `/clinics/${id}/members`
    );
    const { data } = response.data;
    return data;
  },

  /** Papéis da clínica (sistema + customizados) com permissões. */
  async roles(id: string): Promise<IRole[]> {
    const response = await httpClient.get<DataEnvelope<IRole[]>>(
      `/clinics/${id}/roles`
    );
    const { data } = response.data;
    return data;
  },

  /** Catálogo de permissões definido pelo backend. */
  async permissions(): Promise<IPermission[]> {
    const response =
      await httpClient.get<DataEnvelope<IPermission[]>>("/permissions");
    const { data } = response.data;
    return data;
  }
};
