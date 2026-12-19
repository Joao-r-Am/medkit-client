import httpClient from "./http";
import { buildError, type ServiceResult } from "./utils";
import type { MessageResponse, PageParams, Paginated } from "../interfaces/api";

/**
 * CRUD comum dos cadastros da clínica (pacientes, profissionais,
 * procedimentos, exames). `convert` leva o registro da API (camelCase) para a
 * interface do front; `T` é o registro e `P` o payload de criação/edição.
 */
export function registryService<T, P extends object>(
  path: string,
  convert: (record: unknown) => T
) {
  return {
    /** Página da listagem com o `meta` do paginador (total, última página). */
    async getList({ page = 1, limit = 100 }: PageParams = {}): Promise<
      Paginated<T>
    > {
      const response = await httpClient.get<Paginated<unknown>>(path, {
        params: { page, limit }
      });
      return {
        data: (response.data.data ?? []).map(convert),
        meta: response.data.meta
      };
    },

    async getById(id: string): Promise<ServiceResult<T>> {
      const response = await httpClient.get<unknown>(`${path}/${id}`);
      return { data: convert(response.data), error: buildError(response) };
    },

    async create(payload: P): Promise<ServiceResult<T>> {
      const response = await httpClient.post<unknown>(path, payload);
      return { data: convert(response.data), error: buildError(response) };
    },

    async update(id: string, payload: P): Promise<ServiceResult<T>> {
      const response = await httpClient.put<unknown>(`${path}/${id}`, payload);
      return { data: convert(response.data), error: buildError(response) };
    },

    async destroy(id: string): Promise<ServiceResult<MessageResponse>> {
      const response = await httpClient.delete<MessageResponse>(
        `${path}/${id}`
      );
      return { data: response.data, error: buildError(response) };
    }
  };
}
