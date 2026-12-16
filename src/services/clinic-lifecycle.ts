import { clearCache } from "./queries";

type Cleanup = () => void;

const cleanups = new Set<Cleanup>();
let contextReset: Cleanup | null = null;

/**
 * Registra a limpeza local de quem vive montado na troca de clínica
 * (filtros, seleção, paginação e cache de componente). Devolve a função de
 * desinscrição, chamada no `onUnmounted` de cada componente.
 */
export function subscribe(cleanup: Cleanup): () => void {
  cleanups.add(cleanup);
  return () => {
    cleanups.delete(cleanup);
  };
}

/**
 * A store de clínica registra aqui como limpar o contexto em memória. Assim o
 * boot do axios pode encerrar a sessão sem importar a store (que exigiria
 * Pinia ativo) e sem ciclo de import entre boot, store e serviços.
 */
export function registerContextReset(cleanup: Cleanup): () => void {
  contextReset = cleanup;
  return () => {
    if (contextReset === cleanup) contextReset = null;
  };
}

/**
 * Troca de clínica, logout ou 401: descarta o cache de consultas, avisa os
 * componentes inscritos e, quando pedido, limpa o contexto ativo da store.
 */
export function notify(options: { clearContext?: boolean } = {}): void {
  clearCache();
  for (const cleanup of cleanups) cleanup();
  if (options.clearContext) contextReset?.();
}
