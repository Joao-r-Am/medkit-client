<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="props.title"
      :subtitle="subtitle"
      size="lg"
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="state.isLoadingData" :fields="5" />
      <q-form
        v-else
        ref="formRef"
        class="mk-appointment-form mk-form-grid"
        @submit.prevent="handleSubmit"
      >
        <FormField label="Paciente" required for="ap-patient">
          <SelectField
            id="ap-patient"
            v-model="state.patient_id.value"
            :options="state.patients"
            resource="patients"
            option-label="name"
            option-value="id"
            placeholder="Buscar por nome ou CPF"
            show-clear
            :rules="[validateSelection]"
          />
        </FormField>
        <FormField label="Profissional" required for="ap-professional">
          <SelectField
            id="ap-professional"
            v-model="state.professional_id.value"
            :options="state.professionals"
            resource="professionals"
            option-label="name"
            option-value="id"
            placeholder="Selecione o profissional"
            show-clear
            :rules="[validateSelection]"
            @update:model-value="onProfessionalChange"
          />
        </FormField>
        <FormField label="Exame" optional for="ap-exam">
          <SelectField
            id="ap-exam"
            v-model="state.exam_id.value"
            :options="state.exams"
            resource="exams"
            :filter-params="{ professionalId: state.professional_id.value }"
            option-label="name"
            option-value="id"
            placeholder="Busque pelo nome ou código TUSS"
            show-clear
          />
        </FormField>
        <FormField label="Procedimento" optional for="ap-procedure">
          <SelectField
            id="ap-procedure"
            v-model="state.procedure_id.value"
            :options="state.procedures"
            resource="procedures"
            :filter-params="{ professionalId: state.professional_id.value }"
            option-label="name"
            option-value="id"
            placeholder="Selecione o procedimento"
            show-clear
          />
        </FormField>
        <FormField label="Data" required for="ap-date">
          <DateField
            id="ap-date"
            v-model="state.date.value"
            :options-fn="disablePastDates"
            @update:model-value="state.schedule_slot_id = null"
          />
        </FormField>
        <FormField label="Status" required for="ap-status">
          <SelectField
            id="ap-status"
            v-model="state.status.value"
            :options="STATUS_OPTIONS"
            option-label="label"
            option-value="value"
            placeholder="Selecione o status"
            :rules="[validateSelection]"
          />
        </FormField>

        <!-- Horários livres do profissional no dia escolhido -->
        <section
          class="mk-form-grid__full mk-slots"
          aria-labelledby="ap-slots-title"
          data-test="slot-grid"
        >
          <div class="mk-slots__head">
            <h3 id="ap-slots-title" class="mk-slots__title">
              {{ slotsTitle }}
            </h3>
            <span v-if="daySlots.length" class="mk-slots__legend">
              Riscado = ocupado
            </span>
          </div>
          <p v-if="!state.professional_id.value" class="mk-slots__empty">
            Escolha um profissional para ver os horários livres.
          </p>
          <p v-else-if="daySlots.length === 0" class="mk-slots__empty">
            Sem horários cadastrados neste dia. Informe a hora abaixo.
          </p>
          <div v-else class="mk-slots__grid">
            <button
              v-for="slot in daySlots"
              :key="slot.id"
              type="button"
              class="mk-slot mk-num"
              :class="{
                'mk-slot--taken': isTaken(slot),
                'mk-slot--selected': state.schedule_slot_id === slot.id
              }"
              :disabled="isTaken(slot)"
              :aria-pressed="state.schedule_slot_id === slot.id"
              :aria-label="slotLabel(slot)"
              data-test="slot"
              @click="selectSlot(slot)"
            >
              {{ formatTime(slot.startTime) }}
            </button>
          </div>
        </section>

        <FormField label="Hora de início" required for="ap-start">
          <TimeField
            id="ap-start"
            v-model="state.start_time.value"
            :rules="[validateTime]"
            @update:model-value="onManualTimeChange"
          />
        </FormField>
        <FormField label="Hora de fim" required for="ap-end">
          <TimeField
            id="ap-end"
            v-model="state.end_time.value"
            :rules="[validateEndTimeRule]"
            @update:model-value="onManualTimeChange"
          />
        </FormField>

        <FormField
          class="mk-form-grid__full"
          label="Observações"
          optional
          for="ap-notes"
        >
          <q-input
            id="ap-notes"
            v-model="state.notes.value"
            placeholder="Preparo, convênio, algo que a recepção precise saber"
            outlined
            type="textarea"
            autogrow
          />
        </FormField>

        <div class="mk-form-grid__full mk-appointment-form__notify">
          <q-checkbox
            :model-value="false"
            disable
            label="Avisar o paciente pelo WhatsApp"
          />
          <SoonBadge hint="O envio de mensagens ainda não está disponível." />
        </div>
      </q-form>

      <template #actions>
        <q-btn
          flat
          class="mk-btn-secondary"
          label="Cancelar"
          @click="onDialogCancel"
        />
        <q-btn
          color="primary"
          label="Salvar agendamento"
          :loading="state.isLoading"
          :disable="state.isLoadingData"
          data-test="save-appointment"
          @click="handleSubmit"
        />
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useDialogPluginComponent } from "quasar";
import type { QForm } from "quasar";
import DateField from "@/components/fields/DateField.vue";
import TimeField from "@/components/fields/TimeField.vue";
import SelectField from "@/components/fields/SelectField.vue";
import AppSkeletonForm from "@/components/feedback/AppSkeletonForm.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import SoonBadge from "@/components/ui/SoonBadge.vue";
import { useSession } from "@/composables/useSession";
import { useSheetDialog } from "@/composables/useSheetDialog";
import { loadProfessionalOptions, loadScheduleSlots } from "@/services/queries";
import { isSlotBlocked, isSlotTaken } from "@/utils/appointment-utils";
import { validateSelection, validateTime } from "@/utils/validators";
import { formatTime, toDateKey } from "@/utils/date";
import services from "@/services";
import type {
  AppointmentPayload,
  IExam,
  IPatient,
  IProcedure,
  IProfessional
} from "@/interfaces/models";
import toasty from "@/utils/toast";

defineOptions({ name: "ModalAppointmentEdit" });

const props = defineProps<{
  title: string;
  appointment_id?: string;
  prefill?: {
    date?: string;
    start_time?: string;
    end_time?: string;
    professional_id?: string;
    schedule_slot_id?: string;
  };
}>();

const emit = defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const formRef = ref<QForm | null>(null);
const { sheetProps } = useSheetDialog();
const { activeClinicName, hasActiveClinic } = useSession();

type Slot = {
  id: string;
  professionalId?: string;
  startTime?: string | Date;
  endTime?: string | Date;
  status?: string;
  appointments?: {
    id?: string;
    status?: string | null;
    deletedAt?: string | null;
  }[];
};

const STATUS_OPTIONS = [
  { label: "Agendado", value: "SCHEDULED" },
  { label: "Confirmado", value: "CONFIRMED" },
  { label: "Concluído", value: "COMPLETED" },
  { label: "Cancelado", value: "CANCELLED" },
  { label: "Não compareceu", value: "NO_SHOW" }
];

function disablePastDates(dateKey: string) {
  return dateKey >= toDateKey(new Date());
}

function validateEndTimeRule() {
  if (!state.end_time.value) return "Informe o horário de fim";
  if (
    state.start_time.value &&
    state.end_time.value.getTime() <= state.start_time.value.getTime()
  ) {
    return "O horário de fim deve ser após o início";
  }
  return true;
}

const state = reactive({
  isLoading: false,
  isLoadingData: false,
  // Os selects buscam no servidor (`resource`); a lista local fica vazia.
  patients: [] as IPatient[],
  professionals: [] as IProfessional[],
  exams: [] as IExam[],
  procedures: [] as IProcedure[],
  slots: [] as Slot[],
  professional_names: new Map<string, string>(),
  schedule_slot_id: null as string | null,
  patient_id: { value: "" },
  professional_id: { value: "" },
  exam_id: { value: "" },
  procedure_id: { value: "" },
  date: { value: undefined as Date | undefined },
  start_time: { value: undefined as Date | undefined },
  end_time: { value: undefined as Date | undefined },
  status: { value: "" },
  notes: { value: "" }
});

const selectedDateKey = computed(() =>
  state.date.value ? toDateKey(state.date.value) : null
);

/*
 * Horários do profissional no dia, pela regra da API (availability-service):
 * bloqueados não aparecem; os com agendamento ativo aparecem riscados.
 */
const daySlots = computed(() => {
  const professional = state.professional_id.value;
  if (!professional || !selectedDateKey.value) return [];
  return state.slots
    .filter(
      slot =>
        slot.professionalId === professional &&
        !!slot.startTime &&
        !isSlotBlocked(slot) &&
        toDateKey(slot.startTime) === selectedDateKey.value
    )
    .sort(
      (a, b) =>
        new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime()
    );
});

const weekdayDate = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
});

/** "Clínica Bem Estar · segunda-feira, 14/12/2026" */
const subtitle = computed(() =>
  [
    hasActiveClinic.value ? activeClinicName.value : "",
    state.date.value ? weekdayDate.format(state.date.value) : ""
  ]
    .filter(Boolean)
    .join(" · ")
);

const slotsTitle = computed(() => {
  const name = state.professional_names.get(state.professional_id.value);
  return name ? `Horários livres de ${name}` : "Horários livres";
});

/** Ocupado por OUTRO agendamento: o que está sendo editado não conta. */
function isTaken(slot: Slot): boolean {
  return isSlotTaken({
    appointments: (slot.appointments ?? []).filter(
      appointment =>
        !props.appointment_id || appointment.id !== props.appointment_id
    )
  });
}

function slotLabel(slot: Slot): string {
  const range = `${formatTime(slot.startTime)} às ${formatTime(slot.endTime)}`;
  return isTaken(slot) ? `${range}, ocupado` : range;
}

function selectSlot(slot: Slot) {
  if (!slot.startTime || !slot.endTime) return;
  state.schedule_slot_id = slot.id;
  state.date.value = new Date(slot.startTime);
  state.start_time.value = new Date(slot.startTime);
  state.end_time.value = new Date(slot.endTime);
}

function onProfessionalChange() {
  state.schedule_slot_id = null;
  state.exam_id.value = "";
  state.procedure_id.value = "";
}

function onManualTimeChange() {
  state.schedule_slot_id = null;
}

function combineDateTime(date?: Date, time?: Date): string | undefined {
  if (!date || !time) return undefined;
  const combined = new Date(date);
  combined.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return combined.toISOString();
}

function applyPrefill() {
  if (!props.prefill) return;
  if (props.prefill.professional_id) {
    state.professional_id.value = props.prefill.professional_id;
  }
  if (props.prefill.date) {
    state.date.value = new Date(props.prefill.date);
  }
  if (props.prefill.start_time) {
    state.start_time.value = new Date(props.prefill.start_time);
  }
  if (props.prefill.end_time) {
    state.end_time.value = new Date(props.prefill.end_time);
  }
  if (props.prefill.schedule_slot_id) {
    state.schedule_slot_id = props.prefill.schedule_slot_id;
  }
}

async function loadAppointment(id: string) {
  const { data, error } = await services.appointments.getById(id);

  if (error || !data) {
    toasty.errorToasty(
      { title: "Erro ao carregar agendamento", msg: "Erro" },
      error
    );
    return;
  }

  state.patient_id.value = data.patient_id ?? "";
  state.professional_id.value = data.professional_id ?? "";
  state.exam_id.value = data.exam_id ?? "";
  state.procedure_id.value = data.procedure_id ?? "";
  state.status.value = data.status ?? "";
  state.notes.value = data.notes ?? "";
  state.schedule_slot_id = data.schedule_slot_id ?? null;
  if (data.start_time) {
    state.date.value = new Date(data.start_time);
    state.start_time.value = new Date(data.start_time);
  }
  if (data.end_time) {
    state.end_time.value = new Date(data.end_time);
  }
}

async function handleSubmit() {
  try {
    toasty.removeAll();

    const valid = await formRef.value?.validate();
    console.log(formRef.value);
    if (
      !valid ||
      !state.date.value ||
      !state.start_time.value ||
      !state.end_time.value
    ) {
      toasty.warnToasty({
        title: "Verifique os campos do formulário",
        msg: "Atenção"
      });
      return;
    }

    state.isLoading = true;

    const start = combineDateTime(state.date.value, state.start_time.value);
    const end = combineDateTime(state.date.value, state.end_time.value);

    if (!start || !end) {
      toasty.warnToasty({
        title: "Preencha a data e os horários",
        msg: "Atenção"
      });
      return;
    }

    const payload: AppointmentPayload = {
      patient_id: state.patient_id.value,
      professional_id: state.professional_id.value,
      exam_id: state.exam_id.value || undefined,
      procedure_id: state.procedure_id.value || undefined,
      schedule_slot_id: state.schedule_slot_id || undefined,
      start_time: start,
      end_time: end,
      status: state.status.value,
      notes: state.notes.value || undefined
    };

    if (props.appointment_id) {
      await services.appointments.update(props.appointment_id, payload);
      toasty.successToasty({
        title: "Agendamento atualizado com sucesso!",
        msg: "Sucesso"
      });
    } else {
      await services.appointments.create(payload);
      toasty.successToasty({
        title: "Agendamento cadastrado com sucesso!",
        msg: "Sucesso"
      });
    }

    onDialogOK();
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro ao salvar agendamento", msg: "Erro" },
      error
    );
  } finally {
    state.isLoading = false;
  }
}

onMounted(async () => {
  state.isLoadingData = true;

  try {
    // Todas as páginas (a API corta em 100); cache compartilhado com a agenda.
    const [slots, professionals] = await Promise.all([
      loadScheduleSlots(),
      loadProfessionalOptions().catch(() => [])
    ]);
    state.slots = slots as Slot[];
    state.professional_names = new Map(
      professionals.map(item => [item.id, item.name ?? ""])
    );

    if (props.appointment_id) {
      await loadAppointment(props.appointment_id);
    } else {
      state.status.value = "SCHEDULED";
      state.date.value = new Date();
      applyPrefill();
    }
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro ao carregar dados do agendamento", msg: "Erro" },
      error
    );
  } finally {
    state.isLoadingData = false;
  }
});
</script>

<style scoped lang="scss">
.mk-appointment-form__notify {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--mk-graphite);
}

.mk-slots {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--mk-ivory);
  border: 1px solid var(--mk-line);
  border-radius: 14px;
}

.mk-slots__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.mk-slots__title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-slots__legend {
  font-size: 12px;
  color: var(--mk-muted);
}

.mk-slots__empty {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-slots__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 6px;
}

.mk-slot {
  min-height: 40px;
  padding: 0 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--mk-sage);
  cursor: pointer;
  background: #fff;
  border: 1px solid var(--mk-field);
  border-radius: 10px;
  transition:
    background-color 0.15s,
    color 0.15s;

  &:hover:not(:disabled) {
    background: var(--mk-sage-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }

  &--selected,
  &--selected:hover:not(:disabled) {
    color: #fff;
    background: var(--mk-sage);
    border-color: var(--mk-sage);
  }

  &--taken {
    color: var(--mk-muted);
    text-decoration: line-through;
    cursor: not-allowed;
    background: var(--mk-sand);
    border-color: transparent;
  }
}
</style>
