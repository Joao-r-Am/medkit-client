import { onMounted, onUnmounted, ref, type Ref } from "vue";
import { subscribe } from "@/services/clinic-lifecycle";
import { invalidate, isStaleError, type AllPages } from "@/services/queries";
import { confirmDelete } from "@/utils/confirm";
import toasty from "@/utils/toast";

/**
 * Estado de uma lista de cadastro carregada inteira (pacientes, profissionais,
 * procedimentos): busca no mount, recarrega na troca de clínica e ignora
 * respostas atrasadas de uma carga anterior.
 */
export function useRegistryList<T>(
  load: () => Promise<AllPages<T>>,
  /** Dado de apoio da página, recarregado junto (mount e troca de clínica). */
  loadExtra?: () => Promise<void>
) {
  // `ref<T[]>` desembrulharia T; a lista guarda os registros como vieram.
  const items = ref([]) as Ref<T[]>;
  const truncated = ref(false);
  const loading = ref(true);
  const hasError = ref(false);
  let requestSeq = 0;

  async function fetch() {
    const seq = ++requestSeq;
    loading.value = true;
    hasError.value = false;
    try {
      const result = await load();
      if (seq !== requestSeq) return;
      items.value = result.items;
      truncated.value = result.truncated;
    } catch (error) {
      if (seq !== requestSeq || isStaleError(error)) return;
      hasError.value = true;
    } finally {
      if (seq === requestSeq) loading.value = false;
    }
  }

  let unsubscribe: (() => void) | null = null;

  onMounted(() => {
    unsubscribe = subscribe(() => {
      items.value = [];
      truncated.value = false;
      void fetch();
      void loadExtra?.();
    });
    void fetch();
    void loadExtra?.();
  });

  onUnmounted(() => {
    unsubscribe?.();
  });

  return { items, truncated, loading, hasError, fetch };
}

/** Confirma, exclui, avisa e invalida o cache. Devolve true se excluiu. */
export async function removeRegistry(options: {
  question: string;
  destroy: () => Promise<unknown>;
  success: string;
  failure: string;
  cacheKey: string;
}): Promise<boolean> {
  const confirmed = await confirmDelete(options.question);
  if (!confirmed) return false;

  try {
    await options.destroy();
    invalidate(options.cacheKey);
    toasty.successToasty({ title: options.success, msg: "Sucesso" });
    return true;
  } catch (error) {
    toasty.errorToasty({ title: options.failure, msg: "Erro" }, error);
    return false;
  }
}

/** "1 cadastrado" / "12 cadastrados" (número com separador de milhar). */
export function countLabel(count: number, singular: string, plural: string) {
  return `${count.toLocaleString("pt-BR")} ${count === 1 ? singular : plural}`;
}
