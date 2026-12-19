<template>
  <div class="mk-booking">
    <!-- Cabeçalho do passo -->
    <header
      v-if="step !== 'done' && step !== 'cancelled'"
      class="mk-booking__head"
    >
      <div
        class="mk-booking__progress"
        role="progressbar"
        :aria-valuenow="Math.round(stepProgress * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="Progresso do agendamento"
      >
        <span :style="{ width: `${stepProgress * 100}%` }" />
      </div>
      <template v-if="step !== 'identify'">
        <h1 class="mk-step-title">{{ stepTitle }}</h1>
        <p class="mk-step-lead">{{ stepSubtitle }}</p>
      </template>
    </header>

    <!-- Passo: identificar -->
    <SchedulingIdentify
      v-if="step === 'identify'"
      :token="token"
      @identified="onIdentified"
    />

    <!-- Passo: profissional -->
    <div v-else-if="step === 'professional'" class="mk-booking__step">
      <p v-if="loadingProfessionals" class="mk-booking__hint">
        Carregando profissionais…
      </p>
      <div v-else class="mk-booking__options" role="radiogroup">
        <button
          v-for="professional in professionals"
          :key="professional.id"
          type="button"
          role="radio"
          class="mk-option"
          :class="{
            'mk-option--selected': professional.id === chosenProfessionalId
          }"
          :aria-checked="professional.id === chosenProfessionalId"
          data-test="professional-option"
          @click="pickProfessional(professional.id)"
        >
          <AvatarInitials :name="professional.name" :size="36" />
          <span class="mk-option__text">
            <strong>{{ professional.name }}</strong>
            <span v-if="professional.specialty">{{
              professional.specialty
            }}</span>
          </span>
        </button>
      </div>
      <q-btn
        v-if="professionals.length > 0"
        color="primary"
        class="full-width"
        icon-right="sym_o_arrow_forward"
        label="Continuar"
        :disable="!chosenProfessionalId"
        data-test="professional-continue"
        @click="advanceFromProfessional"
      />
    </div>

    <!-- Passo: serviço -->
    <div v-else-if="step === 'service'" class="mk-booking__step">
      <p v-if="loadingServices" class="mk-booking__hint">
        Carregando serviços…
      </p>
      <template v-else>
        <p
          v-if="services.procedures.length === 0 && services.exams.length === 0"
          class="mk-booking__hint"
        >
          Nenhum serviço disponível para este profissional no momento.
        </p>
        <template v-else>
          <section v-if="services.procedures.length" class="mk-booking__group">
            <h2 class="mk-eyebrow">Procedimentos</h2>
            <button
              v-for="procedure in services.procedures"
              :key="procedure.id"
              type="button"
              class="mk-option"
              :class="{
                'mk-option--selected': isServiceSelected(
                  'procedure',
                  procedure.id
                )
              }"
              :aria-pressed="isServiceSelected('procedure', procedure.id)"
              data-test="procedure-option"
              @click="pickService('procedure', procedure)"
            >
              <q-icon name="sym_o_medical_services" size="22px" />
              <span class="mk-option__text">
                <strong>{{ procedure.name }}</strong>
                <span v-if="procedure.description">{{
                  procedure.description
                }}</span>
              </span>
              <span v-if="procedure.duration_minutes" class="mk-option__aside">
                {{ procedure.duration_minutes }} min
              </span>
            </button>
          </section>

          <section v-if="services.exams.length" class="mk-booking__group">
            <h2 class="mk-eyebrow">Exames</h2>
            <button
              v-for="exam in services.exams"
              :key="exam.id"
              type="button"
              class="mk-option"
              :class="{
                'mk-option--selected': isServiceSelected('exam', exam.id)
              }"
              :aria-pressed="isServiceSelected('exam', exam.id)"
              data-test="exam-option"
              @click="pickService('exam', exam)"
            >
              <q-icon name="sym_o_biotech" size="22px" />
              <span class="mk-option__text">
                <strong>{{ exam.name }}</strong>
                <span v-if="exam.description">{{ exam.description }}</span>
              </span>
            </button>
          </section>

          <q-btn
            color="primary"
            class="full-width"
            icon-right="sym_o_arrow_forward"
            label="Continuar"
            :disable="!chosenService"
            data-test="service-continue"
            @click="advanceFromService"
          />
        </template>
      </template>
    </div>

    <!-- Passo: horário -->
    <div v-else-if="step === 'slot'" class="mk-booking__step">
      <p v-if="loadingSlots" class="mk-booking__hint">Carregando horários…</p>
      <template v-else-if="activeDay">
        <div class="mk-booking__days" role="group" aria-label="Dia">
          <button
            v-for="day in days"
            :key="day.date"
            type="button"
            class="mk-booking__day"
            :class="{ 'mk-booking__day--active': activeDay?.date === day.date }"
            :aria-pressed="activeDay?.date === day.date"
            data-test="day-option"
            @click="selectDay(day.date)"
          >
            <span>{{ dayLabel(day.date) }}</span>
            <strong class="mk-num">{{ dayNumber(day.date) }}</strong>
          </button>
        </div>

        <div class="mk-booking__slots" role="group" aria-label="Horário">
          <button
            v-for="slot in activeDay.slots"
            :key="slot.schedule_slot_id"
            type="button"
            class="mk-booking__slot mk-num"
            :class="{
              'mk-booking__slot--active':
                chosenSlot?.schedule_slot_id === slot.schedule_slot_id
            }"
            :aria-pressed="
              chosenSlot?.schedule_slot_id === slot.schedule_slot_id
            "
            data-test="slot-option"
            @click="chosenSlot = slot"
          >
            {{ formatTime(slot.start_time) }}
          </button>
        </div>

        <p v-if="bookError" class="mk-booking__error" role="alert">
          {{ bookError }}
        </p>
        <p class="mk-booking__hint">
          O horário fica reservado até o fim da confirmação.
        </p>
        <q-btn
          color="primary"
          class="full-width"
          icon-right="sym_o_arrow_forward"
          label="Continuar"
          :disable="!chosenSlot"
          data-test="slot-continue"
          @click="advanceFromSlot"
        />
      </template>
      <p v-else class="mk-booking__hint" data-test="no-slots">
        Nenhum horário disponível para este profissional nos próximos 30 dias.
      </p>
    </div>

    <!-- Passo: confirmação -->
    <div v-else-if="step === 'confirm'" class="mk-booking__step">
      <dl class="mk-booking__summary" data-test="booking-summary">
        <div>
          <dt><q-icon name="sym_o_stethoscope" size="20px" /></dt>
          <dd>{{ chosenProfessionalName }}</dd>
        </div>
        <div>
          <dt><q-icon name="sym_o_calendar_month" size="20px" /></dt>
          <dd>{{ timeLabel }}</dd>
        </div>
        <div v-if="chosenService">
          <dt><q-icon name="sym_o_medical_services" size="20px" /></dt>
          <dd>{{ chosenService.name }}</dd>
        </div>
      </dl>

      <p v-if="bookError" class="mk-booking__error" role="alert">
        {{ bookError }}
      </p>

      <q-btn
        color="primary"
        class="full-width"
        icon="sym_o_check"
        label="Confirmar agendamento"
        :loading="booking"
        data-test="book"
        @click="book"
      />
      <p class="mk-booking__hint">
        Ao confirmar, você recebe um comprovante e pode cancelar pelo link, se
        precisar.
      </p>
    </div>

    <!-- Passo: concluído -->
    <div
      v-else-if="step === 'done'"
      class="mk-booking__step mk-booking__result"
      data-test="booking-done"
    >
      <q-icon
        name="sym_o_check_circle"
        size="48px"
        class="mk-booking__result-icon"
      />
      <h1 class="mk-step-title">Horário confirmado!</h1>
      <p class="mk-step-lead mk-num">{{ timeLabel }}</p>

      <q-btn
        color="primary"
        class="full-width"
        icon="sym_o_picture_as_pdf"
        label="Baixar convite (PDF)"
        @click="downloadPdf"
      />
      <q-btn
        class="mk-btn-secondary full-width"
        icon="sym_o_event"
        label="Adicionar ao calendário (.ics)"
        @click="downloadIcs"
      />
      <q-btn
        flat
        color="negative"
        class="full-width"
        icon="sym_o_event_busy"
        label="Cancelar agendamento"
        :loading="canceling"
        @click="confirmCancel"
      />
      <p class="mk-booking__hint">
        Guarde este link para consultar ou cancelar seu horário: você pode
        reabri-lo a qualquer momento.
      </p>
      <p class="mk-booking__link">{{ tokenHint }}</p>
    </div>

    <!-- Passo: cancelado -->
    <div
      v-else-if="step === 'cancelled'"
      class="mk-booking__step mk-booking__result"
      data-test="booking-cancelled"
    >
      <q-icon name="sym_o_event_busy" size="48px" class="text-muted" />
      <h1 class="mk-step-title">Agendamento cancelado</h1>
      <p class="mk-step-lead">
        Seu horário foi liberado. Para um novo agendamento, entre em contato com
        a clínica.
      </p>
    </div>

    <button v-if="canGoBack" type="button" class="mk-link" @click="goBack">
      <q-icon name="sym_o_arrow_back" size="18px" /> Voltar
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Dialog } from "quasar";
import SchedulingIdentify from "@/components/scheduling/SchedulingIdentify.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import publicScheduling from "@/services/public-scheduling";

import { formatDate, formatTime, toDateKey } from "@/utils/date";
import toasty from "@/utils/toast";
import type {
  SchedulingContext,
  SchedulingDay,
  SchedulingProfessional,
  SchedulingService,
  SchedulingSlot
} from "@/interfaces/public-scheduling";

defineOptions({ name: "SchedulingBooking" });

const props = defineProps<{ token: string; context: SchedulingContext }>();

type Step =
  | "identify"
  | "professional"
  | "service"
  | "slot"
  | "confirm"
  | "done"
  | "cancelled";

const step = ref<Step>("identify");

const professionals = ref<SchedulingProfessional[]>([]);
const loadingProfessionals = ref(false);
const chosenProfessionalId = ref<string | undefined>();

const services = ref<{
  procedures: SchedulingService[];
  exams: SchedulingService[];
}>({
  procedures: [],
  exams: []
});
const loadingServices = ref(false);
const chosenService = ref<{
  type: "procedure" | "exam";
  id: string;
  name: string;
}>();

const days = ref<SchedulingDay[]>([]);
const loadingSlots = ref(false);
const activeDayDate = ref<string | undefined>();
const chosenSlot = ref<SchedulingSlot | undefined>();

const booking = ref(false);
const bookError = ref("");
const canceling = ref(false);

const rangeTo = ref(toDateKey(new Date(Date.now() + 30 * 86400000)));
const rangeFrom = ref(toDateKey(new Date()));

const stepTitles: Record<Step, string> = {
  identify: "Vamos agendar seu horário",
  professional: "Escolha o profissional",
  service: "O que você precisa?",
  slot: "Escolha o melhor horário",
  confirm: "Confirme seu agendamento",
  done: "",
  cancelled: ""
};

const stepSubtitles: Record<Step, string> = {
  identify: "Em poucos passos, seu horário está garantido.",
  professional: "Selecione quem irá atender você.",
  service: "Selecione o procedimento ou exame desejado.",
  slot: "Os horários disponíveis aparecem conforme o dia.",
  confirm: "Revise as informações antes de confirmar.",
  done: "",
  cancelled: ""
};

const stepProgress = computed(() => {
  const order: Step[] = [
    "identify",
    "professional",
    "service",
    "slot",
    "confirm",
    "done"
  ];
  const index = order.indexOf(step.value);
  if (index < 0) return 1;
  return index / (order.length - 1);
});

const stepTitle = computed(() => stepTitles[step.value]);
const stepSubtitle = computed(() => stepSubtitles[step.value]);

const canGoBack = computed(() =>
  ["professional", "service", "slot", "confirm"].includes(step.value)
);

const chosenProfessionalName = computed(
  () =>
    professionals.value.find(p => p.id === chosenProfessionalId.value)?.name ??
    "Profissional selecionado"
);

const timeLabel = computed(() => {
  if (!chosenSlot.value) return "";
  return `${formatDate(chosenSlot.value.start_time)} às ${formatTime(chosenSlot.value.start_time)}`;
});

const activeDay = computed(
  () =>
    days.value.find(day => day.date === activeDayDate.value) ?? days.value[0]
);

const tokenHint = computed(
  () =>
    `${window.location.origin}${window.location.pathname}#/to-schedule/${props.token}`
);

function onIdentified(_patientId: string) {
  step.value = props.context.allowed_professionals ? "service" : "professional";
  void loadProfessionals();
}

async function loadProfessionals() {
  loadingProfessionals.value = true;
  try {
    professionals.value = await publicScheduling.professionals(props.token);

    if (props.context.allowed_professionals?.length) {
      chosenProfessionalId.value = props.context.allowed_professionals[0];
    }

    if (professionals.value.length === 1) {
      const single = professionals.value[0];
      if (single) {
        chosenProfessionalId.value = single.id;
        advanceFromProfessional();
      }
    }
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível carregar os profissionais", msg: "Erro" },
      err
    );
  } finally {
    loadingProfessionals.value = false;
  }
}

function downloadPdf() {
  window.open(
    publicScheduling.pdfUrl(props.token, lastAppointmentId.value),
    "_blank",
    "noopener"
  );
}

function pickProfessional(id: string) {
  chosenProfessionalId.value = id;
}

function advanceFromProfessional() {
  if (!chosenProfessionalId.value) return;
  chosenService.value = undefined;
  step.value = "service";
  void loadServices();
}

async function loadServices() {
  if (!chosenProfessionalId.value) return;
  loadingServices.value = true;
  try {
    const result = await publicScheduling.procedures(
      props.token,
      chosenProfessionalId.value
    );
    services.value = result;

    const total = result.procedures.length + result.exams.length;
    if (total === 1) {
      const single = result.procedures[0] ?? result.exams[0];
      if (single) {
        pickService(result.procedures.length ? "procedure" : "exam", single);
        advanceFromService();
      }
    }
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível carregar os serviços", msg: "Erro" },
      err
    );
  } finally {
    loadingServices.value = false;
  }
}

function isServiceSelected(type: "procedure" | "exam", id: string) {
  return chosenService.value?.type === type && chosenService.value.id === id;
}

function pickService(type: "procedure" | "exam", service: SchedulingService) {
  chosenService.value = { type, id: service.id, name: service.name };
}

function advanceFromService() {
  if (!chosenService.value) return;
  chosenSlot.value = undefined;
  activeDayDate.value = undefined;
  step.value = "slot";
  void loadSlots();
}

async function loadSlots() {
  if (!chosenProfessionalId.value) return;
  loadingSlots.value = true;
  try {
    const params: {
      professional_id: string;
      procedure_id?: string;
      exam_id?: string;
      from: string;
      to: string;
    } = {
      professional_id: chosenProfessionalId.value,
      from: rangeFrom.value,
      to: rangeTo.value
    };
    if (chosenService.value?.type === "procedure")
      params.procedure_id = chosenService.value.id;
    if (chosenService.value?.type === "exam")
      params.exam_id = chosenService.value.id;

    days.value = await publicScheduling.availability(props.token, params);
    activeDayDate.value = days.value[0]?.date;
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível carregar os horários", msg: "Erro" },
      err
    );
  } finally {
    loadingSlots.value = false;
  }
}

function selectDay(date: string) {
  activeDayDate.value = date;
  chosenSlot.value = undefined;
}

function dayLabel(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    month: "short"
  }).format(parsed);
}

function dayNumber(date: string) {
  return String(new Date(`${date}T12:00:00`).getDate()).padStart(2, "0");
}

function advanceFromSlot() {
  if (!chosenSlot.value) return;
  bookError.value = "";
  step.value = "confirm";
}

async function book() {
  if (!chosenProfessionalId.value || !chosenSlot.value) return;
  booking.value = true;
  bookError.value = "";
  try {
    const payload = {
      professional_id: chosenProfessionalId.value,
      schedule_slot_id: chosenSlot.value.schedule_slot_id,
      start_time: chosenSlot.value.start_time,
      end_time: chosenSlot.value.end_time
    } as {
      professional_id: string;
      schedule_slot_id: string;
      start_time: string;
      end_time: string;
      procedure_id?: string;
      exam_id?: string;
    };

    if (chosenService.value?.type === "procedure")
      payload.procedure_id = chosenService.value.id;
    if (chosenService.value?.type === "exam")
      payload.exam_id = chosenService.value.id;

    const key = crypto.randomUUID();
    const result = await publicScheduling.createAppointment(
      props.token,
      key,
      payload
    );
    lastBookingUrl.value = result.ics_url;
    lastAppointmentId.value = result.appointment.id;
    step.value = "done";
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    const code = (err as { response?: { data?: { code?: string } } }).response
      ?.data?.code;

    if (code === "SLOT_TAKEN" || status === 409) {
      bookError.value = "Esse horário acabou de ser ocupado. Escolha outro.";
      step.value = "slot";
      chosenSlot.value = undefined;
      void loadSlots();
    } else {
      bookError.value =
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message ??
        "Não foi possível concluir o agendamento. Tente novamente.";
    }
  } finally {
    booking.value = false;
  }
}

const lastBookingUrl = ref<string>("");
const lastAppointmentId = ref<string>("");

function downloadIcs() {
  window.open(lastBookingUrl.value, "_blank", "noopener");
}

function confirmCancel() {
  Dialog.create({
    title: "Cancelar agendamento",
    message: `Tem certeza que deseja cancelar o horário de ${timeLabel.value}? Esta ação não pode ser desfeita.`,
    ok: {
      label: "Cancelar horário",
      color: "negative",
      unelevated: true,
      noCaps: true
    },
    cancel: { label: "Voltar", flat: true, noCaps: true },
    persistent: true
  })
    .onOk(() => void doCancel())
    .onCancel(() => undefined)
    .onDismiss(() => undefined);
}

async function doCancel() {
  canceling.value = true;
  try {
    await publicScheduling.cancel(props.token, lastAppointmentId.value);
    step.value = "cancelled";
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível cancelar o agendamento", msg: "Erro" },
      err
    );
  } finally {
    canceling.value = false;
  }
}

function goBack() {
  bookError.value = "";
  if (step.value === "confirm") {
    step.value = "slot";
  } else if (step.value === "slot") {
    chosenSlot.value = undefined;
    step.value = "service";
  } else if (step.value === "service") {
    chosenService.value = undefined;
    step.value = props.context.allowed_professionals
      ? "identify"
      : "professional";
  } else if (step.value === "professional") {
    chosenProfessionalId.value = undefined;
    step.value = "identify";
  }
}
</script>

<style scoped lang="scss">
.mk-booking,
.mk-booking__step,
.mk-booking__options,
.mk-booking__group {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mk-booking__options,
.mk-booking__group {
  gap: 8px;
}

.mk-booking__head {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mk-booking__progress {
  height: 6px;
  overflow: hidden;
  background: var(--mk-sand);
  border-radius: 999px;

  span {
    display: block;
    height: 100%;
    background: var(--mk-sage);
    border-radius: inherit;
    transition: width 0.2s ease;
  }
}

.mk-booking__hint {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-booking__error {
  margin: 0;
  padding: 10px 12px;
  font-size: 14px;
  color: var(--mk-tile-text);
  background: #fbf1ee;
  border-radius: 10px;
}

.mk-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 10px 14px;
  font: inherit;
  text-align: left;
  color: var(--mk-graphite);
  cursor: pointer;
  background: #fff;
  border: 1px solid var(--mk-line);
  border-radius: 10px;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    border-color: var(--mk-field);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 1px;
  }

  &--selected {
    background: var(--mk-sage-soft);
    border-color: var(--mk-sage);
  }
}

.mk-option__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    font-weight: 600;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

.mk-option__aside {
  flex: none;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-booking__days {
  display: flex;
  gap: 8px;
  padding-bottom: 4px;
  overflow-x: auto;
}

.mk-booking__day {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  min-height: 60px;
  padding: 6px 10px;
  font: inherit;
  color: var(--mk-graphite);
  cursor: pointer;
  background: #fff;
  border: 1px solid var(--mk-line);
  border-radius: 10px;

  span {
    font-size: 12px;
    text-transform: capitalize;
  }

  strong {
    font-size: 18px;
    color: var(--mk-ink);
  }

  &--active {
    color: #fff;
    background: var(--mk-sage);
    border-color: var(--mk-sage);

    strong {
      color: #fff;
    }
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 1px;
  }
}

.mk-booking__slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 8px;
}

.mk-booking__slot {
  min-height: 44px;
  font: inherit;
  font-weight: 600;
  color: var(--mk-sage);
  cursor: pointer;
  background: #fff;
  border: 1px solid var(--mk-field);
  border-radius: 10px;

  &:hover {
    background: var(--mk-sage-soft);
  }

  &--active {
    color: #fff;
    background: var(--mk-sage);
    border-color: var(--mk-sage);

    &:hover {
      background: var(--mk-sage);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 1px;
  }
}

.mk-booking__summary {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 16px;
  background: var(--mk-sand);
  border-radius: 14px;

  div {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  dt {
    display: flex;
    color: var(--mk-sage);
  }

  dd {
    margin: 0;
    color: var(--mk-ink);
  }
}

.mk-booking__result {
  align-items: center;
  text-align: center;
}

.mk-booking__result-icon {
  color: var(--mk-sage);
}

.mk-booking__link {
  margin: 0;
  font-size: 12px;
  color: var(--mk-muted);
  word-break: break-all;
}
</style>
