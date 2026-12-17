import { defineStore } from "pinia";
import { reactive } from "vue";
import services from "../services";
import { notify, registerContextReset } from "../services/clinic-lifecycle";
import type {
  ICreateClinic,
  IClinic,
  IMyClinic,
  IRoleSummary
} from "../interfaces/clinic";
import { MembershipStatus } from "../interfaces/clinic";
import { clearPendingInviteToken } from "../utils/pending-invite";

const ACTIVE_CLINIC_KEY = "clinic";

/** Contexto de clínica ativa persistido entre reloads. */
export interface IActiveClinicContext {
  membership_id: string;
  clinic_id: string;
  clinic: IClinic | null;
  permissions: string[];
  roles: IRoleSummary[];
}

function readStoredContext(): IActiveClinicContext | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_CLINIC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IActiveClinicContext>;
    if (!parsed?.membership_id || !parsed.clinic_id) return null;
    return {
      membership_id: parsed.membership_id,
      clinic_id: parsed.clinic_id,
      clinic: parsed.clinic ?? null,
      permissions: parsed.permissions ?? [],
      roles: parsed.roles ?? []
    };
  } catch {
    return null;
  }
}

export const useClinicStore = defineStore("clinic", () => {
  const state = reactive<{
    memberships: IMyClinic[];
    loading: boolean;
    loaded: boolean;
    error: string | null;
    /** Clínica ativa da sessão (token com contexto já em uso). */
    activeContext: IActiveClinicContext | null;
    /** Indica que há seleção pendente (mais de um vínculo). */
    selecting: boolean;
  }>({
    memberships: [],
    loading: false,
    loaded: false,
    error: null,
    activeContext: readStoredContext(),
    selecting: false
  });

  // O interceptor de 401 precisa limpar o contexto em memória sem importar a
  // store: o boot roda antes do Pinia (e em testes que não o instalam).
  registerContextReset(() => {
    state.activeContext = null;
  });

  /** Busca os vínculos do usuário. `force` ignora o cache em memória. */
  async function fetchMyClinics(force = false): Promise<void> {
    if (state.loaded && !force) return;

    state.loading = true;
    state.error = null;

    try {
      state.memberships = await services.clinics.myClinics();
      state.loaded = true;
    } catch {
      state.memberships = [];
      state.error = "Não foi possível carregar suas clínicas.";
    } finally {
      state.loading = false;
    }
  }

  /** Vínculos ativos (o único estado considerado "clínica disponível"). */
  function activeMemberships(): IMyClinic[] {
    return state.memberships.filter(
      membership => membership.status === MembershipStatus.ACTIVE
    );
  }

  /** Persiste/baixa o contexto atual (troca de sessão/logout ou troca manual). */
  function clearSelection(): void {
    state.activeContext = null;
    window.localStorage.removeItem(ACTIVE_CLINIC_KEY);
  }

  /**
   * Troca o token da conta pelo token com contexto de clínica (POST
   * /auth/select-clinic) e persiste o contexto ativo.
   */
  async function selectMembership(membershipId: string): Promise<IMyClinic> {
    const membership = state.memberships.find(
      candidate => candidate.membership_id === membershipId
    );
    if (!membership) {
      throw new Error("Vínculo não encontrado.");
    }

    const { data, error } = await services.auth.selectClinic({
      membership_id: membershipId
    });
    if (error || !data?.data) {
      throw new Error("Não foi possível selecionar a clínica.");
    }

    const selection = data.data;

    state.activeContext = {
      membership_id: membershipId,
      clinic_id: selection.clinic_id,
      clinic: selection.clinic,
      permissions: selection.permissions ?? membership.permissions ?? [],
      roles: selection.roles ?? membership.roles
    };
    window.localStorage.setItem(
      ACTIVE_CLINIC_KEY,
      JSON.stringify(state.activeContext)
    );
    window.localStorage.setItem("token", selection.token);
    state.selecting = false;

    // Depois de trocar token/contexto: cache e estado local das telas montadas
    // passam a pertencer à clínica nova.
    notify();
    return membership;
  }

  /**
   * Fluxo pós-autenticação (0/1/n vínculos): busca os vínculos atualizados e
   * resolve a rota de destino. Com 1 vínculo ativo já entra direto na clínica;
   * com 0 vai ao perfil (aba de clínicas para criar/aguardar convite) e com
   * n vai à lista para escolher qual entrar.
   */
  async function resolveClinicRoute(): Promise<string> {
    await fetchMyClinics(true);

    const actives = activeMemberships();

    if (state.activeContext) {
      const stillActive = actives.some(
        candidate =>
          candidate.membership_id === state.activeContext!.membership_id
      );
      if (stillActive) return "/";
      clearSelection();
    }

    if (actives.length === 1) {
      try {
        await selectMembership(actives[0]!.membership_id);
        return "/";
      } catch {
        return "/clinics";
      }
    }

    state.selecting = actives.length > 1;
    // Sem vínculo ativo ou com vários: a lista de clínicas (criar ou escolher).
    return "/clinics";
  }

  /** Cria a clínica do usuário (owner) e já entra nela. */
  async function createClinic(payload: ICreateClinic): Promise<void> {
    const created = await services.clinics.createClinic(payload);
    clearSelection();
    await fetchMyClinics(true);
    await selectMembership(created.membership.id);
  }

  /** Vincula o usuário a uma clínica local existente e já entra nela. */
  async function linkToClinic(clinicId: string): Promise<void> {
    const linked = await services.clinics.linkToClinic(clinicId);
    clearSelection();
    await fetchMyClinics(true);
    await selectMembership(linked.membership.id);
  }

  /**
   * Aceita um convite de equipe e entra na clínica concedida.
   * Devolve a rota de destino ("/" quando consegue selecionar o vínculo).
   */
  async function acceptInvitation(token: string): Promise<string> {
    const accepted = await services.invitations.accept(token);
    clearPendingInviteToken();
    clearSelection();
    await fetchMyClinics(true);
    try {
      await selectMembership(accepted.membership.id);
      return "/";
    } catch {
      return "/clinics";
    }
  }

  /** Limpa o contexto de clínica (troca de sessão/logout). */
  function $reset(): void {
    notify({ clearContext: true });
    state.memberships = [];
    state.loading = false;
    state.loaded = false;
    state.error = null;
    state.activeContext = readStoredContext();
    state.selecting = false;
  }

  /**
   * Permissão da clínica ativa (os códigos vêm de /me/clinics). Usada apenas
   * para esconder ações na UI: não é controle de segurança — a API continua
   * autorizando cada operação e responde 403 quando o código não é concedido.
   */
  function can(code: string): boolean {
    return state.activeContext?.permissions.includes(code) ?? false;
  }

  return {
    state,
    can,
    fetchMyClinics,
    activeMemberships,
    selectMembership,
    clearSelection,
    resolveClinicRoute,
    createClinic,
    linkToClinic,
    acceptInvitation,
    $reset
  };
});
