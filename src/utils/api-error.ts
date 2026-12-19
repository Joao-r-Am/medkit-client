/** Código de erro normalizado devolvido pela API (response.data.code). */
export function errorCodeOf(error: unknown): string {
  return (
    (error as { response?: { data?: { code?: string } } }).response?.data
      ?.code ?? ""
  );
}

/** Mensagem do corpo da resposta de erro (`response.data.message`). */
export function errorMessageOf(error: unknown): string {
  return (
    (error as { response?: { data?: { message?: string } } }).response?.data
      ?.message ?? ""
  );
}

/** Status HTTP da resposta de erro (0 quando não há resposta). */
export function errorStatusOf(error: unknown): number {
  return (error as { response?: { status?: number } }).response?.status ?? 0;
}
