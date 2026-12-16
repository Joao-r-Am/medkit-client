import { computed } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { useUserStore } from "@/stores/user";
import { useClinicStore } from "@/stores/clinic";
import { roleLabel } from "@/utils/roles";

/**
 * Dados do usuário/clínica ativa mostrados no layout (menu lateral, cabeçalho,
 * barra inferior) e o logout, num lugar só.
 */
export function useSession() {
  const router = useRouter();
  const $q = useQuasar();
  const userStore = useUserStore();
  const clinicStore = useClinicStore();

  const userName = computed(
    () => String(userStore.state.currentUser.name ?? "").trim() || "..."
  );

  const activeClinicName = computed(() => {
    const clinic = clinicStore.state.activeContext?.clinic;
    return clinic?.clinic_name || clinic?.name || "Nenhuma clínica ativa";
  });

  const hasActiveClinic = computed(() => !!clinicStore.state.activeContext);

  /** Papel na clínica ativa (o primeiro, que é o de maior peso no backend). */
  const roleName = computed(() => {
    const role = clinicStore.state.activeContext?.roles?.[0]?.name;
    return role ? roleLabel(role) : "";
  });

  function can(code: string): boolean {
    return clinicStore.can(code);
  }

  function logout() {
    userStore.cleanCurrentUser();
    clinicStore.$reset();
    $q.notify({
      type: "info",
      message: "Sessão encerrada",
      timeout: 2000
    });
    void router.push("/auth");
  }

  return {
    userName,
    activeClinicName,
    hasActiveClinic,
    roleName,
    can,
    logout
  };
}
