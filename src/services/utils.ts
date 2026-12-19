import type { AxiosResponse } from "axios";

export type ServiceError = {
  status: number;
  statusText: string;
} | null;

/** Padrão herdado do medkit-cli: alguns services devolvem `{ data, error }`. */
export type ServiceResult<T> = { data: T; error: ServiceError };

/**
 * Extrai o erro a partir de uma resposta resolvida (padrão do projeto original:
 * services retornam { data, error } em vez de lançar exceções).
 */
export function buildError(response: AxiosResponse<unknown>): ServiceError {
  const request = response?.request as
    | { status?: number; statusText?: string }
    | undefined;

  if (!response?.data || !request?.status) {
    return null;
  }

  // Resposta resolvida com corpo vazio indica falha não mapeada pela API.
  const isEmptyBody =
    response.data === null ||
    response.data === undefined ||
    (typeof response.data === "object" &&
      Object.keys(response.data).length === 0);

  if (!isEmptyBody) {
    return null;
  }

  return {
    status: request.status,
    statusText: request.statusText ?? ""
  };
}
