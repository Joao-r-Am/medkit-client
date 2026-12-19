/*
 * Formatos comuns das respostas da API (Adonis 6 + Lucid).
 *
 * O Lucid serializa em camelCase, inclusive o `meta` do paginador. Os
 * services convertem os registros para as interfaces do front (snake_case,
 * em `models.ts`) antes de devolver, então nada sai de `src/services` sem tipo.
 */

/** `meta` do paginador do Lucid (`query.paginate(page, limit)`). */
export interface PaginationMeta {
  total: number;
  perPage: number;
  currentPage: number;
  lastPage: number;
  firstPage?: number;
}

/** Página de uma listagem: `{ data, meta }`. */
export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

/** Resposta de lista sem paginação: `{ data }`. */
export interface DataEnvelope<T> {
  data: T;
}

/** Resposta de exclusão: `{ message }`. */
export interface MessageResponse {
  message: string;
}

/** Parâmetros de página aceitos pelas listagens. */
export interface PageParams {
  page?: number;
  limit?: number;
}
