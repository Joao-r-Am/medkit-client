<template>
  <AppLayout title="Home">
    <div class="mk-home">
      <PageHeader :title="greeting" :subtitle="subtitle">
        <template #actions>
          <q-btn-toggle
            v-model="period"
            :options="PERIOD_OPTIONS"
            no-caps
            unelevated
            class="mk-segment mk-period-toggle"
            color="transparent"
            text-color="grey-9"
            toggle-color="white"
            toggle-text-color="dark"
            aria-label="Período do dashboard"
            data-test="home-period"
          />
          <q-btn
            v-if="can('scheduling_invites.write')"
            class="mk-btn-secondary"
            icon="sym_o_link"
            :label="compact ? 'Convite' : 'Enviar convite'"
            data-test="home-invite"
            @click="openInvite"
          />
          <q-btn
            v-if="can('appointments.write')"
            color="primary"
            icon="sym_o_add"
            :label="compact ? 'Agendar' : 'Novo agendamento'"
            data-test="home-new-appointment"
            @click="openAppointment()"
          />
        </template>
      </PageHeader>

      <p v-if="dashboard.truncated.value" class="mk-home__notice">
        Período com muitos agendamentos: os gráficos mostram só os 3.000 mais
        recentes.
      </p>

      <div v-if="showTiles" class="mk-home__tiles">
        <StatTile
          v-if="can('appointments.read')"
          label="Agendamentos"
          :value="formatNumber(kpis.total)"
          :hint="previousHint"
          :loading="dashboard.loading.appointments"
          data-test="home-tile-total"
        >
          <span
            v-if="kpis.change !== null"
            class="mk-home__change"
            :class="{ 'mk-home__change--down': kpis.change < 0 }"
          >
            <q-icon
              :name="
                kpis.change < 0 ? 'sym_o_trending_down' : 'sym_o_trending_up'
              "
              size="16px"
            />
            {{ kpis.change > 0 ? "+" : "" }}{{ kpis.change }}%
          </span>
        </StatTile>

        <StatTile
          v-if="can('schedule.read')"
          label="Ocupação da agenda"
          :value="
            kpis.occupancy.rate === null ? '—' : `${kpis.occupancy.rate}%`
          "
          :hint="occupancyHint"
          :loading="dashboard.loading.slots"
          data-test="home-tile-occupancy"
        >
          <q-linear-progress
            v-if="kpis.occupancy.rate !== null"
            :value="kpis.occupancy.rate / 100"
            rounded
            size="8px"
            color="primary"
            class="mk-home__progress"
          />
        </StatTile>

        <StatTile
          v-if="can('appointments.read')"
          label="Cancelamentos"
          :value="kpis.cancelRate === null ? '—' : `${kpis.cancelRate}%`"
          :hint="`${formatNumber(kpis.cancelled)} de ${formatNumber(kpis.total)} agendamentos`"
          :loading="dashboard.loading.appointments"
          data-test="home-tile-cancelled"
        />

        <StatTile
          v-if="can('patients.read')"
          label="Novos pacientes"
          :value="formatNumber(kpis.newPatients)"
          :hint="
            plural(kpis.patientsTotal, 'paciente na base', 'pacientes na base')
          "
          :loading="dashboard.loading.patients"
          data-test="home-tile-patients"
        />
      </div>

      <template v-if="can('appointments.read')">
        <div class="mk-home__charts">
          <DashboardTrendChart
            :buckets="dashboard.trend.value"
            :monthly="period === '12m'"
            :caption="rangeCaption"
            :loading="dashboard.loading.appointments"
          />
          <DashboardStatusDonut
            :slices="dashboard.statuses.value"
            :caption="rangeCaption"
            :loading="dashboard.loading.appointments"
          />
        </div>

        <div class="mk-home__insights">
          <DashboardRanking
            title="Por profissional"
            :items="dashboard.professionals.value"
            :loading="dashboard.loading.appointments"
            empty-text="Nenhum atendimento neste período."
            empty-icon="sym_o_stethoscope"
          />
          <DashboardRanking
            title="Mais agendados"
            :items="dashboard.services.value"
            :loading="dashboard.loading.appointments"
            empty-text="Nenhum procedimento ou exame neste período."
            empty-icon="sym_o_lab_profile"
          />
          <DashboardPeakHours
            :rows="dashboard.heatmap.value"
            :loading="dashboard.loading.appointments"
          />
        </div>
      </template>

      <div class="mk-home__grid">
        <HomeTodayAgenda
          v-if="can('appointments.read')"
          class="mk-home__agenda"
          :appointments="appointments"
          :loading="loadingAppointments"
          :can-create="can('appointments.write')"
          @open="openAppointment"
          @create="openAppointment()"
          @see-week="navigate('/appointments')"
        />

        <DashboardAttention
          :items="dashboard.attention.value"
          :loading="dashboard.loading.attention"
          :can-see-appointments="can('appointments.read')"
          @see-appointments="navigate('/appointments')"
        />
      </div>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useQuasar } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import DashboardAttention from "@/components/home/DashboardAttention.vue";
import DashboardPeakHours from "@/components/home/DashboardPeakHours.vue";
import DashboardRanking from "@/components/home/DashboardRanking.vue";
import DashboardStatusDonut from "@/components/home/DashboardStatusDonut.vue";
import DashboardTrendChart from "@/components/home/DashboardTrendChart.vue";
import HomeTodayAgenda from "@/components/home/HomeTodayAgenda.vue";
import ModalAppointmentEdit from "@/components/modals/ModalAppointmentEdit.vue";
import ModalInviteCreate from "@/components/modals/ModalInviteCreate.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import StatTile from "@/components/ui/StatTile.vue";
import { useCompact } from "@/composables/useCompact";
import { useDashboard } from "@/composables/useDashboard";
import { useSession } from "@/composables/useSession";
import type { IAppointment } from "@/interfaces/models";
import { subscribe } from "@/services/clinic-lifecycle";
import {
  invalidate,
  isStaleError,
  loadDayAppointments
} from "@/services/queries";
import { useUserStore } from "@/stores/user";
import { errorStatusOf } from "@/utils/api-error";
import {
  formatNumber,
  PERIOD_OPTIONS,
  type DashboardPeriod
} from "@/utils/dashboard";
import { firstName, formatLongDate, plural } from "@/utils/format";
import { useNavigate } from "@/utils/navigate";
import toasty from "@/utils/toast";

defineOptions({ name: "HomePage" });

const $q = useQuasar();
const compact = useCompact();
const { navigate } = useNavigate();
const { can } = useSession();
const userStore = useUserStore();

const period = ref<DashboardPeriod>("30d");
const dashboard = useDashboard(period);
const kpis = computed(() => dashboard.kpis.value);

const appointments = ref<IAppointment[]>([]);
const loadingAppointments = ref(true);

const greeting = computed(() => {
  const hour = new Date().getHours();
  const salute = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const name = firstName(userStore.state.currentUser.name);
  return name ? `${salute}, ${name}` : salute;
});

const todayActive = computed(
  () => appointments.value.filter(item => item.status !== "CANCELLED").length
);

const subtitle = computed(() => {
  const date = formatLongDate(new Date());
  if (!can("appointments.read") || loadingAppointments.value) return date;
  return `${date} · ${plural(todayActive.value, "atendimento hoje", "atendimentos hoje")}`;
});

const showTiles = computed(
  () => can("appointments.read") || can("schedule.read") || can("patients.read")
);

const PREVIOUS_LABEL: Record<DashboardPeriod, string> = {
  "7d": "7 dias anteriores",
  "30d": "30 dias anteriores",
  "12m": "mesmo período do ano passado"
};

const previousHint = computed(() => {
  const previous = kpis.value.previousTotal;
  const label = PREVIOUS_LABEL[period.value];
  return previous === null
    ? `Sem dados de ${label}`
    : `vs. ${label} (${formatNumber(previous)})`;
});

const occupancyHint = computed(() => {
  const { total, taken } = kpis.value.occupancy;
  return total
    ? `${formatNumber(taken)} de ${formatNumber(total)} horários preenchidos`
    : "Nenhum horário livre cadastrado no período";
});

const dayFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long"
});
const monthFormat = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric"
});

const rangeCaption = computed(() => {
  const { from, to } = dashboard.range.value;
  const format = period.value === "12m" ? monthFormat : dayFormat;
  return `${format.format(from)} a ${format.format(to)}`;
});

/** Erros de troca de clínica e de permissão não viram aviso na tela. */
function reportError(title: string, error: unknown) {
  if (isStaleError(error) || errorStatusOf(error) === 403) return;
  toasty.errorToasty({ title }, error);
}

async function loadAppointments() {
  if (!can("appointments.read")) return;
  loadingAppointments.value = true;
  try {
    appointments.value = await loadDayAppointments();
  } catch (error) {
    reportError("Erro ao carregar a agenda de hoje", error);
  } finally {
    loadingAppointments.value = false;
  }
}

function loadAll() {
  void loadAppointments();
  dashboard.reload();
}

function openAppointment(appointment?: IAppointment) {
  $q.dialog({
    component: ModalAppointmentEdit,
    componentProps: appointment
      ? { title: "Editar Agendamento", appointment_id: String(appointment.id) }
      : { title: "Novo Agendamento" }
  }).onOk(() => {
    invalidate("appointments");
    invalidate("scheduleSlots");
    loadAll();
  });
}

function openInvite() {
  $q.dialog({
    component: ModalInviteCreate,
    componentProps: { title: "Convite de agendamento" }
  }).onOk(() => {
    invalidate("schedulingInvites");
  });
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  loadAll();
  // Troca de clínica com a Home aberta: o cache já foi limpo, recarrega tudo.
  unsubscribe = subscribe(() => {
    appointments.value = [];
    dashboard.reset();
    loadAll();
  });
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.mk-home {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.mk-home__notice {
  margin: 0;
  font-size: 13px;
  color: var(--mk-amber);
}

.mk-home__tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 16px;
}

.mk-home__change {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--mk-sage-soft);
  color: #2e4f38;
  font-size: 12px;
  font-weight: 700;

  &--down {
    background: var(--mk-sand);
    color: var(--mk-graphite);
  }
}

.mk-home__progress {
  :deep(.q-linear-progress__track) {
    background: #f1e9da;
    opacity: 1;
  }
}

.mk-home__charts {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(320px, 1fr);
  gap: 20px;
}

.mk-home__insights {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  gap: 20px;
}

.mk-home__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(300px, 1fr);
  gap: 20px;
  align-items: start;
}

// Itens de grid encolhem abaixo do conteúdo: sem isso um gráfico desenhado
// numa largura maior (ex.: depois de girar a tela) segura a coluna larga e a
// página rola para os lados.
.mk-home__tiles,
.mk-home__charts,
.mk-home__insights,
.mk-home__grid {
  > * {
    min-width: 0;
  }
}

// Sem a agenda (sem permissão), o cartão de avisos ocupa a largura toda
.mk-home__grid > :only-child {
  grid-column: 1 / -1;
}

@media (max-width: 1100px) {
  .mk-home__charts {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 899px) {
  .mk-home__tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .mk-home__grid {
    grid-template-columns: 1fr;
  }

  .mk-period-toggle {
    width: 100%;

    :deep(.q-btn) {
      flex: 1 1 0;
    }
  }

  :deep(.mk-page-header__actions) {
    width: 100%;

    > .q-btn {
      flex: 1 1 0;
    }
  }
}
</style>
