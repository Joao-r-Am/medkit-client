<template>
  <div class="mk-manage">
    <template v-if="cancelled">
      <div class="mk-manage__result" data-test="manage-cancelled">
        <q-icon name="sym_o_event_busy" size="48px" class="text-muted" />
        <h1 class="mk-step-title">Agendamento cancelado</h1>
        <p class="mk-step-lead">
          Seu horário foi liberado. Caso precise de um novo agendamento, entre
          em contato {{ phoneContact }}.
        </p>
      </div>
    </template>

    <template v-else>
      <h1 class="mk-step-title">Você tem um horário marcado</h1>
      <p class="mk-step-lead">
        Este link já foi usado para agendar. Gerencie seu horário abaixo.
      </p>

      <div class="mk-manage__summary" data-test="manage-summary">
        <div class="mk-manage__date" aria-hidden="true">
          <strong class="mk-num">{{ dayLabel }}</strong>
          <span>{{ monthLabel }}</span>
        </div>
        <div class="mk-manage__info">
          <strong class="mk-num">{{ timeLabel }}</strong>
          <span>{{ clinic.name }}</span>
          <StatusChip
            v-if="appointment.status"
            :status="appointment.status"
            class="mk-manage__status"
          />
        </div>
      </div>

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
        data-test="manage-cancel"
        @click="confirmCancel"
      />
      <p class="mk-manage__hint">
        O PDF reúne os dados do horário e um QR Code para reabrir esta tela.
        Para adicionar ao calendário do celular, baixe o arquivo .ics e abra no
        seu app de calendário.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Dialog } from "quasar";
import StatusChip from "@/components/ui/StatusChip.vue";
import publicScheduling from "@/services/public-scheduling";
import { formatDate, formatTime } from "@/utils/date";
import toasty from "@/utils/toast";
import type {
  SchedulingClinic,
  SchedulingContextAppointment
} from "@/interfaces/public-scheduling";

defineOptions({ name: "SchedulingManage" });

const props = defineProps<{
  token: string;
  appointment: SchedulingContextAppointment;
  clinic: SchedulingClinic;
}>();

const cancelled = ref(false);
const canceling = ref(false);

const start = computed(() => props.appointment.start_time);

const dayLabel = computed(() => {
  if (!start.value) return "-";
  return String(new Date(start.value).getDate()).padStart(2, "0");
});

const monthLabel = computed(() => {
  if (!start.value) return "";
  return new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(
    new Date(start.value)
  );
});

const timeLabel = computed(
  () => `${formatDate(start.value)} às ${formatTime(start.value)}`
);

const phoneContact = computed(() =>
  props.clinic.phone ? `pelo ${props.clinic.phone}` : "com a clínica"
);

function downloadIcs() {
  window.open(
    publicScheduling.icsUrl(props.token, props.appointment.id),
    "_blank",
    "noopener"
  );
}

function downloadPdf() {
  window.open(
    publicScheduling.pdfUrl(props.token, props.appointment.id),
    "_blank",
    "noopener"
  );
}

function confirmCancel() {
  const dateLabel = formatDate(start.value);
  Dialog.create({
    title: "Cancelar agendamento",
    message: `Tem certeza que deseja cancelar o horário de ${dateLabel}? Esta ação não pode ser desfeita.`,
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
    await publicScheduling.cancel(props.token, props.appointment.id);
    cancelled.value = true;
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível cancelar o agendamento", msg: "Erro" },
      err
    );
  } finally {
    canceling.value = false;
  }
}
</script>

<style scoped lang="scss">
.mk-manage {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mk-manage__result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.mk-manage__summary {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--mk-sand);
  border-radius: 14px;
}

.mk-manage__date {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  background: #fff;
  border-radius: 10px;

  strong {
    font-size: 20px;
    line-height: 1;
    color: var(--mk-ink);
  }

  span {
    margin-top: 2px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--mk-muted);
  }
}

.mk-manage__info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;

  strong {
    color: var(--mk-ink);
  }

  span {
    font-size: 14px;
    color: var(--mk-graphite);
  }
}

.mk-manage__hint {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}
</style>
