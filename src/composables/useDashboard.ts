import { computed, reactive, ref, watch, type Ref } from "vue";
import { useSession } from "@/composables/useSession";
import type {
  IAppointment,
  IPatient,
  IScheduleSlot
} from "@/interfaces/models";
import type { SchedulingInviteListItem } from "@/interfaces/scheduling-invite";
import {
  countAppointments,
  isStaleError,
  loadAllScheduleSlots,
  loadAppointmentsRange,
  loadDayAppointments,
  loadPatientsSince,
  loadSchedulingInvites
} from "@/services/queries";
import { errorStatusOf } from "@/utils/api-error";
import {
  busiestUpcomingDay,
  countCreatedIn,
  invitesExpiringToday,
  occupancy,
  peakHours,
  percentChange,
  periodRange,
  previousRange,
  rankByProfessional,
  rankByService,
  statusBreakdown,
  trendBuckets,
  type DashboardPeriod
} from "@/utils/dashboard";
import { plural } from "@/utils/format";
import toasty from "@/utils/toast";

export type AttentionItem = {
  key: string;
  text: string;
  tone: "warning" | "muted";
};

/** Erros de troca de clínica e de permissão não viram aviso na tela. */
function reportError(title: string, error: unknown) {
  if (isStaleError(error) || errorStatusOf(error) === 403) return;
  toasty.errorToasty({ title }, error);
}

const weekdayLong = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });

function dayName(date: Date, now: Date): string {
  const days = Math.round(
    (date.getTime() - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000
  );
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  const name = weekdayLong.format(date);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Dados do dashboard da Home para o período escolhido. Cada bloco só é buscado
 * se o usuário tem a permissão do dado por trás dele; trocar o período refaz
 * apenas o que depende dele.
 */
export function useDashboard(period: Ref<DashboardPeriod>) {
  const { can } = useSession();

  const range = computed(() => periodRange(period.value));

  const appointments = ref<IAppointment[]>([]);
  const truncated = ref(false);
  const previousTotal = ref<number | null>(null);
  const patientsCreated = ref<IPatient[]>([]);
  const patientsTotal = ref(0);
  const slots = ref<IScheduleSlot[]>([]);
  const tomorrow = ref<IAppointment[]>([]);
  const invites = ref<SchedulingInviteListItem[]>([]);

  const loading = reactive({
    appointments: true,
    patients: true,
    slots: true,
    attention: true
  });

  // Troca rápida de período: só a resposta da última escolha é aplicada.
  let periodRequest = 0;

  async function loadPeriod() {
    const request = ++periodRequest;
    const current = range.value;
    const isCurrent = () => request === periodRequest;

    const jobs: Promise<void>[] = [];

    if (can("appointments.read")) {
      loading.appointments = true;
      jobs.push(
        Promise.all([
          loadAppointmentsRange(current),
          countAppointments(previousRange(period.value, current))
        ])
          .then(([all, previous]) => {
            if (!isCurrent()) return;
            appointments.value = all.items;
            truncated.value = all.truncated;
            previousTotal.value = previous;
          })
          .catch(error => {
            if (isCurrent()) reportError("Erro ao carregar o dashboard", error);
          })
          .finally(() => {
            if (isCurrent()) loading.appointments = false;
          })
      );
    }

    if (can("patients.read")) {
      loading.patients = true;
      jobs.push(
        loadPatientsSince(current.from)
          .then(({ created, total }) => {
            if (!isCurrent()) return;
            patientsCreated.value = created;
            patientsTotal.value = total;
          })
          .catch(error => {
            if (isCurrent())
              reportError("Erro ao carregar os pacientes", error);
          })
          .finally(() => {
            if (isCurrent()) loading.patients = false;
          })
      );
    }

    await Promise.all(jobs);
  }

  async function loadSlots() {
    if (!can("schedule.read")) return;
    loading.slots = true;
    try {
      slots.value = (await loadAllScheduleSlots()).items;
    } catch (error) {
      reportError("Erro ao carregar a ocupação da agenda", error);
    } finally {
      loading.slots = false;
    }
  }

  async function loadAttention() {
    loading.attention = true;
    const next = new Date();
    next.setDate(next.getDate() + 1);
    try {
      const [day, list] = await Promise.all([
        can("appointments.read") ? loadDayAppointments(next) : [],
        can("scheduling_invites.read") ? loadSchedulingInvites() : []
      ]);
      tomorrow.value = day;
      invites.value = list;
    } catch (error) {
      reportError("Erro ao carregar os avisos", error);
    } finally {
      loading.attention = false;
    }
  }

  function reset() {
    appointments.value = [];
    truncated.value = false;
    previousTotal.value = null;
    patientsCreated.value = [];
    patientsTotal.value = 0;
    slots.value = [];
    tomorrow.value = [];
    invites.value = [];
  }

  function reload() {
    void loadPeriod();
    void loadSlots();
    void loadAttention();
  }

  watch(period, () => void loadPeriod());

  // ---------- números derivados ----------

  const total = computed(() => appointments.value.length);
  const cancelled = computed(
    () => appointments.value.filter(item => item.status === "CANCELLED").length
  );

  const kpis = computed(() => ({
    total: total.value,
    previousTotal: previousTotal.value,
    change: percentChange(total.value, previousTotal.value),
    cancelled: cancelled.value,
    cancelRate: total.value
      ? Math.round((cancelled.value / total.value) * 100)
      : null,
    occupancy: occupancy(slots.value, range.value),
    newPatients: countCreatedIn(patientsCreated.value, range.value),
    patientsTotal: patientsTotal.value
  }));

  const trend = computed(() =>
    trendBuckets(period.value, range.value, appointments.value)
  );
  const statuses = computed(() => statusBreakdown(appointments.value));
  const professionals = computed(() => rankByProfessional(appointments.value));
  const services = computed(() => rankByService(appointments.value));
  const heatmap = computed(() => peakHours(appointments.value));

  const attention = computed<AttentionItem[]>(() => {
    const now = new Date();
    const items: AttentionItem[] = [];

    const pending = tomorrow.value.filter(
      item => item.status === "SCHEDULED"
    ).length;
    if (pending) {
      items.push({
        key: "tomorrow",
        tone: "warning",
        text: `${plural(pending, "agendamento", "agendamentos")} de amanhã ainda sem confirmação`
      });
    }

    const busy = busiestUpcomingDay(slots.value, now);
    if (busy) {
      items.push({
        key: "busy",
        tone: "warning",
        text: `${dayName(busy.date, now)} está com ${busy.rate}% da agenda ocupada`
      });
    }

    const expiring = invitesExpiringToday(invites.value, now);
    if (expiring) {
      items.push({
        key: "invites",
        tone: "muted",
        text:
          expiring === 1
            ? "1 convite de agendamento vence hoje"
            : `${expiring} convites de agendamento vencem hoje`
      });
    }

    return items;
  });

  return {
    range,
    loading,
    truncated,
    kpis,
    trend,
    statuses,
    professionals,
    services,
    heatmap,
    attention,
    reload,
    reset
  };
}
