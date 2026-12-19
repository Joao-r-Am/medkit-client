/*
 * Os specs de `queries.ts` mockam os services com o corpo cru da API
 * (camelCase). Este wrapper aplica a mesma conversão que os services fazem,
 * para o loader receber exatamente o que receberia no app.
 */
type Page = { data: unknown[]; meta?: unknown };

export function convertPage(
  fetchPage: (...args: unknown[]) => Promise<Page>,
  convert: (record: unknown) => unknown
) {
  return (...args: unknown[]) =>
    fetchPage(...args).then(result => ({
      ...result,
      data: result.data.map(convert)
    }));
}

export function convertList(
  fetchList: (...args: unknown[]) => Promise<unknown[]>,
  convert: (record: unknown) => unknown
) {
  return (...args: unknown[]) =>
    fetchList(...args).then(items => items.map(convert));
}
