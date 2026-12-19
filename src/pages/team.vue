<template>
  <AppLayout title="Equipe">
    <div class="mk-list-page">
      <PageHeader title="Equipe" :subtitle="subtitle">
        <template #actions>
          <q-btn
            v-if="canInvite"
            color="primary"
            icon="sym_o_person_add"
            label="Convidar pessoa"
            data-test="open-invite"
            @click="openInvite()"
          />
        </template>
      </PageHeader>

      <ListToolbar
        v-model:search="search"
        search-placeholder="Buscar por nome ou e-mail"
        :chips="FILTER_CHIPS"
        :chip="filter"
        chips-label="Status"
        :clearable="hasFilters"
        @update:chip="value => (filter = value as FilterValue)"
        @clear="clearFilters"
      />

      <div class="mk-team">
        <section class="mk-team__main" aria-label="Pessoas da equipe">
          <div v-if="loading" class="mk-team__list">
            <div
              v-for="n in 3"
              :key="n"
              class="mk-team__row"
              data-testid="skeleton"
            >
              <q-skeleton type="circle" size="40px" />
              <div class="mk-team__text">
                <q-skeleton type="text" width="180px" />
                <q-skeleton type="text" width="240px" />
              </div>
            </div>
          </div>

          <LoadError v-else-if="error" :message="error" @retry="loadTeam" />

          <div
            v-else-if="visibleRows.length === 0"
            class="mk-team__empty"
            data-test="team-empty"
          >
            <q-icon name="sym_o_group_add" size="40px" />
            <h2>{{ emptyTitle }}</h2>
            <p v-if="!hasFilters">
              Convide profissionais e a recepção por e-mail. O convite expira em
              7 dias e pode ser revogado antes do aceite.
            </p>
            <q-btn
              v-if="canInvite && !hasFilters"
              color="primary"
              icon="sym_o_person_add"
              label="Convidar pessoa"
              data-test="empty-invite"
              @click="openInvite()"
            />
          </div>

          <ul v-else class="mk-team__list" data-test="team-list">
            <li
              v-for="row in visibleRows"
              :key="row.key"
              class="mk-team__row"
              :data-test="`row-${row.key}`"
            >
              <AvatarInitials :name="row.name || row.email" :size="40" />
              <div class="mk-team__text">
                <strong class="mk-team__name">{{
                  row.name || row.email
                }}</strong>
                <span v-if="row.name" class="mk-team__email">{{
                  row.email
                }}</span>
                <span v-if="row.context" class="mk-team__context">{{
                  row.context
                }}</span>
              </div>
              <div class="mk-team__tags">
                <RoleTag v-if="row.role" :role="row.role" />
                <span
                  class="mk-pill"
                  :class="STATUS_PILL[row.status]"
                  data-test="row-status"
                  >{{ STATUS_LABELS[row.status] }}</span
                >
              </div>

              <q-btn
                v-if="hasMenu(row)"
                class="mk-icon-btn mk-team__menu"
                icon="sym_o_more_horiz"
                :aria-label="`Opções de ${row.email}`"
                :data-test="`menu-${row.key}`"
              >
                <q-menu anchor="bottom right" self="top right">
                  <q-list class="mk-team__menu-list">
                    <template
                      v-if="row.kind === 'invitation' && row.invitation"
                    >
                      <template
                        v-if="
                          canManage &&
                          (row.status === 'pending' || row.status === 'expired')
                        "
                      >
                        <q-item
                          v-close-popup
                          clickable
                          :data-test="`resend-${row.invitation.id}`"
                          @click="resend(row.invitation)"
                        >
                          <q-item-section avatar>
                            <q-icon name="sym_o_forward_to_inbox" />
                          </q-item-section>
                          <q-item-section>Reenviar convite</q-item-section>
                        </q-item>
                        <q-item
                          v-close-popup
                          clickable
                          class="text-negative"
                          :data-test="`revoke-${row.invitation.id}`"
                          @click="openRevoke(row.invitation)"
                        >
                          <q-item-section avatar>
                            <q-icon name="sym_o_block" />
                          </q-item-section>
                          <q-item-section>Revogar convite</q-item-section>
                        </q-item>
                      </template>
                      <q-item
                        v-if="canInvite && row.status === 'revoked'"
                        v-close-popup
                        clickable
                        :data-test="`reinvite-${row.invitation.id}`"
                        @click="openInvite(row.email)"
                      >
                        <q-item-section avatar>
                          <q-icon name="sym_o_person_add" />
                        </q-item-section>
                        <q-item-section>Convidar de novo</q-item-section>
                      </q-item>
                    </template>
                    <template v-else>
                      <q-item disable :data-test="`change-role-${row.key}`">
                        <q-item-section avatar>
                          <q-icon name="sym_o_badge" />
                        </q-item-section>
                        <q-item-section>Trocar papel</q-item-section>
                        <q-item-section side><SoonBadge /></q-item-section>
                      </q-item>
                      <q-item disable>
                        <q-item-section avatar>
                          <q-icon name="sym_o_person_remove" />
                        </q-item-section>
                        <q-item-section>Remover da clínica</q-item-section>
                        <q-item-section side><SoonBadge /></q-item-section>
                      </q-item>
                    </template>
                  </q-list>
                </q-menu>
              </q-btn>
              <span v-else class="mk-team__menu-spacer" aria-hidden="true" />
            </li>
          </ul>

          <p v-if="teamLimit" class="mk-team__limit" data-test="team-limit">
            Limite da clínica: {{ teamLimit }} usuários
          </p>
        </section>

        <aside class="mk-team__aside">
          <section
            v-if="nextPending"
            class="mk-team__card mk-team__card--amber"
            data-test="pending-notice"
          >
            <h2>
              {{
                pendingCount === 1
                  ? "1 convite aguardando"
                  : `${pendingCount} convites aguardando`
              }}
            </h2>
            <p>
              {{ nextPending.email }} ainda não aceitou. O link expira em
              {{ formatDate(nextPending.expires_at) }}.
            </p>
            <q-btn
              v-if="canManage"
              class="mk-btn-secondary"
              icon="sym_o_forward_to_inbox"
              label="Reenviar convite"
              :loading="resendingId === nextPending.id"
              data-test="pending-resend"
              @click="resend(nextPending)"
            />
          </section>

          <section class="mk-team__card" data-test="roles-card">
            <h2>O que cada papel faz</h2>
            <dl class="mk-team__roles">
              <div v-for="role in ROLE_ORDER" :key="role">
                <dt><RoleTag :role="role" /></dt>
                <dd>{{ ROLE_DESCRIPTIONS[role] }}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <InviteDialog
        v-model="inviteDialogOpen"
        :email="inviteEmail"
        @created="loadTeam"
      />

      <q-dialog v-model="revokeDialogOpen" v-bind="sheetProps">
        <AppDialogShell
          title="Revogar convite"
          :subtitle="`O link de ${revokeTarget?.email ?? ''} deixará de funcionar.`"
          size="sm"
          @close="closeRevoke"
        >
          <p class="mk-team__revoke-text">
            A pessoa não conseguirá mais entrar por esse convite. Você pode
            convidá-la de novo depois.
          </p>
          <template #actions>
            <q-btn
              flat
              class="mk-btn-secondary"
              label="Cancelar"
              @click="closeRevoke"
            />
            <q-btn
              color="negative"
              label="Revogar"
              :loading="revoking"
              data-test="confirm-revoke"
              @click="revoke"
            />
          </template>
        </AppDialogShell>
      </q-dialog>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useQuasar } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import InviteDialog from "@/components/team/InviteDialog.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import ListToolbar, { type ToolbarChip } from "@/components/ui/ListToolbar.vue";
import LoadError from "@/components/ui/LoadError.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import RoleTag from "@/components/ui/RoleTag.vue";
import SoonBadge from "@/components/ui/SoonBadge.vue";
import { useSession } from "@/composables/useSession";
import { useSheetDialog } from "@/composables/useSheetDialog";
import type { IClinicMember } from "@/interfaces/clinic";
import type { ITeamInvitation } from "@/interfaces/invitation";
import services from "@/services";
import { subscribe } from "@/services/clinic-lifecycle";
import { invalidate } from "@/services/queries";
import { useClinicStore } from "@/stores/clinic";
import { useUserStore } from "@/stores/user";
import { errorCodeOf, errorStatusOf } from "@/utils/api-error";
import { formatDate } from "@/utils/date";
import {
  ROLE_DESCRIPTIONS,
  ROLE_ORDER,
  STATUS_LABELS,
  buildTeamRows,
  isExpired,
  type TeamFilter,
  type TeamRow,
  type TeamRowStatus
} from "@/utils/team";
import { matchesSearch } from "@/utils/text";

defineOptions({ name: "TeamPage" });

type FilterValue = "" | TeamFilter;

const FILTER_CHIPS: ToolbarChip[] = [
  { label: "Todos", value: "" },
  { label: "Ativos", value: "active" },
  { label: "Pendentes", value: "pending" },
  { label: "Revogados", value: "revoked" }
];

const STATUS_PILL: Record<TeamRowStatus, string> = {
  active: "mk-pill--sage",
  accepted: "mk-pill--sage",
  suspended: "mk-pill--amber",
  pending: "mk-pill--amber",
  expired: "",
  revoked: "mk-pill--tile"
};

const $q = useQuasar();
const clinicStore = useClinicStore();
const userStore = useUserStore();
const { activeClinicName, hasActiveClinic } = useSession();
const { sheetProps } = useSheetDialog();

const members = ref<IClinicMember[]>([]);
const invitations = ref<ITeamInvitation[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const search = ref("");
const filter = ref<FilterValue>("");
const inviteDialogOpen = ref(false);
const inviteEmail = ref<string | undefined>(undefined);
const resendingId = ref<string | null>(null);
const revokeTarget = ref<ITeamInvitation | null>(null);
const revokeDialogOpen = ref(false);
const revoking = ref(false);

const canInvite = computed(
  () => clinicStore.can("team.invite") || clinicStore.can("team.manage")
);
/** Reenviar e revogar exigem `team.manage` na API. */
const canManage = computed(() => clinicStore.can("team.manage"));

const teamLimit = computed(
  () => clinicStore.state.activeContext?.clinic?.max_users ?? null
);

const subtitle = computed(() => {
  const clinic = hasActiveClinic.value ? activeClinicName.value : "clínica";
  return `Quem tem acesso à ${clinic} e com qual papel. O convite expira em 7 dias.`;
});

const rows = computed(() =>
  buildTeamRows(
    members.value,
    invitations.value,
    String(userStore.state.currentUser?.id ?? "")
  )
);

const hasFilters = computed(() => search.value !== "" || filter.value !== "");

const visibleRows = computed(() =>
  rows.value.filter(
    row =>
      (!filter.value || row.filter === filter.value) &&
      matchesSearch(search.value, [row.name, row.email])
  )
);

const emptyTitle = computed(() =>
  hasFilters.value ? "Ninguém com esses filtros" : "Só você por aqui"
);

/** Convites ainda válidos, do que expira primeiro ao último. */
const openInvitations = computed(() =>
  invitations.value
    .filter(item => item.status === "pending" && !isExpired(item))
    .sort(
      (a, b) =>
        new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime()
    )
);
const pendingCount = computed(() => openInvitations.value.length);
const nextPending = computed(() => openInvitations.value[0] ?? null);

function hasMenu(row: TeamRow): boolean {
  if (row.isSelf) return false;
  if (row.kind === "member") return true;
  if (row.status === "pending" || row.status === "expired") {
    return canManage.value;
  }
  if (row.status === "revoked") return canInvite.value;
  return false;
}

function clearFilters() {
  search.value = "";
  filter.value = "";
}

function openInvite(email?: string) {
  inviteEmail.value = email;
  inviteDialogOpen.value = true;
}

/** Troca de clínica: nada da clínica anterior pode continuar visível. */
function resetLocalState() {
  clearFilters();
  inviteDialogOpen.value = false;
  revokeDialogOpen.value = false;
  revokeTarget.value = null;
  resendingId.value = null;
  revoking.value = false;
  members.value = [];
  invitations.value = [];
  error.value = null;
  void loadTeam();
}

let unsubscribe: (() => void) | null = null;
let requestSeq = 0;

onMounted(() => {
  unsubscribe = subscribe(resetLocalState);
  void loadTeam();
});

onUnmounted(() => {
  unsubscribe?.();
});

async function loadTeam(): Promise<void> {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  if (!clinicId) {
    loading.value = false;
    error.value = "Selecione uma clínica para ver a equipe.";
    return;
  }

  const seq = ++requestSeq;
  loading.value = true;
  error.value = null;
  // Recarregar aqui sempre segue uma mudança: o resumo da Home fica velho.
  invalidate("team");
  try {
    const [memberList, invitationList] = await Promise.all([
      services.clinics.members(clinicId),
      services.invitations.list(clinicId)
    ]);
    if (seq !== requestSeq) return;
    members.value = memberList;
    invitations.value = invitationList;
  } catch (err) {
    if (seq !== requestSeq) return;
    members.value = [];
    invitations.value = [];
    error.value =
      errorStatusOf(err) === 403
        ? "Você não tem permissão para ver a equipe desta clínica."
        : "Não foi possível carregar a equipe.";
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

async function resend(invitation: ITeamInvitation): Promise<void> {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  if (!clinicId) return;

  resendingId.value = invitation.id;
  try {
    await services.invitations.resend(clinicId, invitation.id);
    $q.notify({
      type: "positive",
      message: "Convite reenviado!",
      caption: "O convite foi renovado por mais 7 dias.",
      timeout: 3000
    });
    await loadTeam();
  } catch (err) {
    $q.notify({
      type: "negative",
      message:
        errorCodeOf(err) === "INVITATION_NOT_PENDING"
          ? "Este convite não está mais pendente."
          : "Não foi possível reenviar o convite.",
      timeout: 3000
    });
  } finally {
    resendingId.value = null;
  }
}

function openRevoke(invitation: ITeamInvitation): void {
  revokeTarget.value = invitation;
  revokeDialogOpen.value = true;
}

function closeRevoke(): void {
  revokeDialogOpen.value = false;
  revokeTarget.value = null;
}

async function revoke(): Promise<void> {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  const target = revokeTarget.value;
  if (!clinicId || !target) return;

  revoking.value = true;
  try {
    await services.invitations.revoke(clinicId, target.id);
    closeRevoke();
    $q.notify({
      type: "info",
      message: "Convite revogado.",
      timeout: 2500
    });
    await loadTeam();
  } catch (err) {
    $q.notify({
      type: "negative",
      message:
        errorCodeOf(err) === "INVITATION_ALREADY_ACCEPTED"
          ? "Este convite já foi aceito e não pode ser revogado."
          : "Não foi possível revogar o convite.",
      timeout: 3000
    });
  } finally {
    revoking.value = false;
  }
}
</script>

<style scoped lang="scss">
.mk-team {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 20px;
  align-items: start;
}

.mk-team__main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.mk-team__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  background: #fff;
  border: 1px solid var(--mk-line);
  border-radius: 14px;
}

.mk-team__row {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 72px;
  padding: 14px 18px;

  & + & {
    border-top: 1px solid var(--mk-line);
  }
}

.mk-team__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mk-team__name {
  overflow: hidden;
  font-weight: 600;
  color: var(--mk-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-team__email,
.mk-team__context {
  overflow: hidden;
  font-size: 13px;
  color: var(--mk-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-team__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.mk-team__menu,
.mk-team__menu-spacer {
  flex: none;
  width: 40px;
}

.mk-team__menu-list {
  min-width: 240px;
}

.mk-team__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 16px;
  text-align: center;
  color: var(--mk-muted);
  background: #fff;
  border: 1px solid var(--mk-line);
  border-radius: 14px;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: var(--mk-ink);
  }

  p {
    max-width: 420px;
    margin: 0;
    color: var(--mk-graphite);
  }
}

.mk-team__limit {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-team__aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-team__card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  background: #fff;
  border: 1px solid var(--mk-line);
  border-radius: 14px;

  h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--mk-ink);
  }

  p {
    margin: 0;
    font-size: 14px;
    color: var(--mk-graphite);
  }

  &--amber {
    background: #f8edd6;
    border-color: #ecd9ae;

    h2 {
      color: #6e500f;
    }
  }
}

.mk-team__roles {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;

  dt {
    margin-bottom: 4px;
  }

  dd {
    margin: 0;
    font-size: 13px;
    color: var(--mk-graphite);
  }
}

.mk-team__revoke-text {
  margin: 0;
  color: var(--mk-graphite);
}

@media (max-width: 899.98px) {
  .mk-team {
    grid-template-columns: minmax(0, 1fr);
  }

  .mk-team__row {
    flex-wrap: wrap;
    padding: 14px;
  }

  .mk-team__tags {
    order: 3;
    justify-content: flex-start;
    width: 100%;
    padding-left: 54px;
  }
}
</style>
