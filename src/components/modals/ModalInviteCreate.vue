<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="title"
      :subtitle="
        invite
          ? 'Envie o link: o paciente escolhe o horário sozinho, sem precisar de conta.'
          : 'Escolha o que o link libera. Depois é só enviar ao paciente.'
      "
      size="md"
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="loadingOptions" :fields="3" />

      <!-- Link gerado -->
      <div v-else-if="invite" class="mk-invite" data-test="invite-generated">
        <p class="mk-eyebrow">Link gerado</p>
        <div class="mk-invite__link" data-test="invite-url">
          {{ invite.url }}
        </div>
        <p class="mk-invite__meta mk-num">
          Válido até {{ expiresLabel }} · vale para 1 agendamento
        </p>

        <div class="mk-invite__actions">
          <q-btn
            color="primary"
            icon="sym_o_content_copy"
            label="Copiar link"
            data-test="invite-copy"
            @click="copyLink"
          />
          <q-btn
            class="mk-btn-secondary"
            icon="sym_o_chat"
            label="Enviar no WhatsApp"
            :href="whatsappUrl"
            target="_blank"
            rel="noopener"
            data-test="invite-whatsapp"
          />
        </div>

        <dl class="mk-invite__summary">
          <div>
            <dt>Profissional</dt>
            <dd>{{ professionalSummary }}</dd>
          </div>
          <div>
            <dt>Serviços liberados</dt>
            <dd>{{ servicesSummary }}</dd>
          </div>
        </dl>
      </div>

      <!-- Link desativado -->
      <div
        v-else-if="revoked"
        class="mk-invite__revoked"
        data-test="invite-revoked"
      >
        <q-icon name="sym_o_link_off" size="28px" />
        <p><strong>Link desativado.</strong> Ele não pode mais ser usado.</p>
      </div>

      <!-- Opções do link -->
      <div v-else class="mk-invite__options" data-test="invite-options">
        <FormField label="Profissional" for="invite-professional">
          <q-select
            id="invite-professional"
            v-model="options.professional_id"
            :options="professionalOptions"
            outlined
            emit-value
            map-options
            option-value="value"
            option-label="label"
            data-test="invite-professional"
          />
        </FormField>

        <FormField label="Validade do link">
          <div
            class="mk-invite__chips"
            role="group"
            aria-label="Validade do link"
          >
            <button
              v-for="choice in VALIDITY_OPTIONS"
              :key="choice.days"
              type="button"
              class="mk-chip"
              :class="{
                'mk-chip--active': options.expires_in_days === choice.days
              }"
              :aria-pressed="options.expires_in_days === choice.days"
              data-test="invite-validity"
              @click="options.expires_in_days = choice.days"
            >
              {{ choice.label }}
            </button>
          </div>
        </FormField>

        <FormField
          label="Serviços liberados"
          optional
          hint="Sem nenhum escolhido, o paciente escolhe entre todos."
        >
          <q-select
            v-model="selectedServices"
            :options="filteredServices"
            multiple
            use-chips
            use-input
            input-debounce="150"
            outlined
            emit-value
            map-options
            option-value="key"
            option-label="label"
            :placeholder="
              selectedServices.length
                ? undefined
                : 'Buscar procedimento ou exame'
            "
            aria-label="Serviços liberados"
            data-test="invite-services"
            @filter="filterServices"
          >
            <template #option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section>
                  <q-item-label>{{ scope.opt.label }}</q-item-label>
                  <q-item-label caption>
                    {{
                      scope.opt.kind === "procedure" ? "Procedimento" : "Exame"
                    }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </template>
            <template #no-option>
              <q-item>
                <q-item-section class="text-muted">
                  Nenhum serviço encontrado
                </q-item-section>
              </q-item>
            </template>
          </q-select>
        </FormField>
      </div>

      <template v-if="!loadingOptions" #footer-hint>
        <template v-if="invite"
          >Precisa mudar algo? Desative e gere outro.</template
        >
      </template>

      <template v-if="!loadingOptions" #actions>
        <template v-if="invite">
          <q-btn
            flat
            class="mk-btn-secondary text-negative"
            icon="sym_o_link_off"
            label="Desativar link"
            :loading="revoking"
            data-test="invite-revoke"
            @click="confirmRevoke"
          />
          <q-btn color="primary" label="Concluir" @click="onDialogOK()" />
        </template>
        <template v-else>
          <q-btn
            flat
            class="mk-btn-secondary"
            label="Cancelar"
            @click="onDialogCancel"
          />
          <q-btn
            color="primary"
            icon="sym_o_link"
            :label="revoked ? 'Gerar novo link' : 'Gerar link'"
            :loading="generating"
            data-test="invite-generate"
            @click="generate"
          />
        </template>
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { copyToClipboard, useDialogPluginComponent, Dialog } from "quasar";
import AppSkeletonForm from "@/components/feedback/AppSkeletonForm.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import { useSession } from "@/composables/useSession";
import { useSheetDialog } from "@/composables/useSheetDialog";
import services from "@/services";
import { loadProcedures, loadProfessionalOptions } from "@/services/queries";
import toasty from "@/utils/toast";
import { formatDate } from "@/utils/date";
import type {
  SchedulingInviteCreated,
  SchedulingInvitePayload
} from "@/interfaces/scheduling-invite";

defineOptions({ name: "ModalInviteCreate" });

withDefaults(defineProps<{ title?: string }>(), {
  title: "Convite de agendamento"
});

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { sheetProps } = useSheetDialog();
const { activeClinicName, hasActiveClinic } = useSession();

type Option = { label: string; value: string };
type ServiceOption = {
  key: string;
  kind: "procedure" | "exam";
  id: string;
  label: string;
};

/** A API aceita dias inteiros (1–365): 48 horas = 2 dias. */
const VALIDITY_OPTIONS = [
  { label: "48 horas", days: 2 },
  { label: "7 dias", days: 7 },
  { label: "30 dias", days: 30 }
];

const invite = ref<SchedulingInviteCreated | null>(null);
const revoked = ref(false);
const loadingOptions = ref(true);
const generating = ref(false);
const revoking = ref(false);

const options = reactive<{ professional_id: string; expires_in_days: number }>({
  professional_id: "",
  expires_in_days: 7
});

/** Serviços escolhidos, como chaves `procedure:<id>` / `exam:<id>`. */
const selectedServices = ref<string[]>([]);
const serviceNeedle = ref("");

const professionals = ref<Option[]>([]);
const serviceOptions = ref<ServiceOption[]>([]);

const professionalOptions = computed<Option[]>(() => [
  { label: "Qualquer profissional", value: "" },
  ...professionals.value
]);

const expiresLabel = computed(() =>
  invite.value?.expires_at ? formatDate(invite.value.expires_at) : "-"
);

const professionalSummary = computed(
  () =>
    professionals.value.find(item => item.value === options.professional_id)
      ?.label ?? "Qualquer profissional"
);

const servicesSummary = computed(() => {
  const chosen = serviceOptions.value.filter(item =>
    selectedServices.value.includes(item.key)
  );
  return chosen.length ? chosen.map(item => item.label).join(", ") : "Todos";
});

const filteredServices = computed(() => {
  const term = serviceNeedle.value.trim().toLowerCase();
  return term
    ? serviceOptions.value.filter(item =>
        item.label.toLowerCase().includes(term)
      )
    : serviceOptions.value;
});

function filterServices(value: string, update: (callback: () => void) => void) {
  update(() => {
    serviceNeedle.value = value;
  });
}

function idsOf(kind: ServiceOption["kind"]): string[] {
  return selectedServices.value
    .filter(key => key.startsWith(`${kind}:`))
    .map(key => key.slice(kind.length + 1));
}

/** Mensagem pronta para o WhatsApp (abre o app; não há envio pelo sistema). */
const whatsappUrl = computed(() => {
  if (!invite.value) return undefined;
  const clinic = hasActiveClinic.value ? ` na ${activeClinicName.value}` : "";
  const text = `Olá! Use este link para escolher o melhor horário do seu atendimento${clinic}: ${invite.value.url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
});

onMounted(async () => {
  await loadOptions();
  loadingOptions.value = false;
});

async function loadOptions() {
  type OptionItem = { id: string; name?: string };
  const toOption = (item: OptionItem): Option => ({
    label: item.name ?? item.id,
    value: item.id
  });
  const none: OptionItem[] = [];

  // Procedimentos da clínica vêm inteiros; exames são o catálogo global, então
  // a lista mostra a primeira página (100), como antes.
  const [professionalList, procedures, exams] = await Promise.all([
    loadProfessionalOptions().catch(() => none),
    loadProcedures()
      .then(result => result.items)
      .catch(() => none),
    services.exams
      .getList({ page: 1, limit: 100 })
      .then(result => result.data)
      .catch(() => none)
  ]);

  professionals.value = professionalList.map(toOption);
  serviceOptions.value = [
    ...procedures.map(item => ({
      key: `procedure:${item.id}`,
      kind: "procedure" as const,
      id: item.id,
      label: item.name ?? item.id
    })),
    ...exams.map(item => ({
      key: `exam:${item.id}`,
      kind: "exam" as const,
      id: item.id,
      label: item.name ?? item.id
    }))
  ];
}

function buildPayload(): SchedulingInvitePayload {
  const payload: SchedulingInvitePayload = {
    expires_in_days: options.expires_in_days
  };
  if (options.professional_id)
    payload.professional_id = options.professional_id;
  const procedureIds = idsOf("procedure");
  const examIds = idsOf("exam");
  if (procedureIds.length) payload.procedure_ids = procedureIds;
  if (examIds.length) payload.exam_ids = examIds;
  return payload;
}

async function generate() {
  generating.value = true;
  try {
    invite.value = await services.schedulingInvites.create(buildPayload());
    revoked.value = false;
  } catch (err) {
    console.error("Erro ao gerar link de agendamento", err);
    toasty.errorToasty(
      { title: "Não foi possível gerar o link", msg: "Tente novamente" },
      err
    );
  } finally {
    generating.value = false;
  }
}

function copyLink() {
  if (!invite.value) return;
  void copyToClipboard(invite.value.url).then(() => {
    toasty.successToasty({
      title: "Link copiado!",
      msg: "Cole no WhatsApp ou no e-mail"
    });
  });
}

function confirmRevoke() {
  Dialog.create({
    title: "Desativar link",
    message: "O link deixará de funcionar imediatamente. Deseja continuar?",
    ok: {
      label: "Desativar",
      color: "negative",
      unelevated: true,
      noCaps: true
    },
    cancel: { label: "Voltar", flat: true, noCaps: true },
    persistent: true
  }).onOk(() => void revoke());
}

async function revoke() {
  if (!invite.value) return;
  revoking.value = true;
  try {
    await services.schedulingInvites.revoke(invite.value.id);
    invite.value = null;
    revoked.value = true;
    toasty.successToasty({
      title: "Link desativado",
      msg: "Não pode mais ser usado para agendar"
    });
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível desativar o link", msg: "Erro" },
      err
    );
  } finally {
    revoking.value = false;
  }
}
</script>

<style scoped lang="scss">
.mk-invite,
.mk-invite__options {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-invite .mk-eyebrow {
  margin: 0;
}

.mk-invite__link {
  padding: 14px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--mk-ink);
  word-break: break-all;
  background: var(--mk-ivory);
  border: 1px dashed var(--mk-field);
  border-radius: 14px;
}

.mk-invite__meta {
  margin: -8px 0 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-invite__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  > .q-btn {
    flex: 1 1 200px;
  }
}

.mk-invite__summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
  margin: 0;
  padding: 14px 16px;
  background: var(--mk-sand);
  border-radius: 14px;

  dt {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--mk-muted);
  }

  dd {
    margin: 4px 0 0;
    font-size: 14px;
    color: var(--mk-ink);
  }
}

.mk-invite__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mk-invite__empty {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-invite__revoked {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  color: var(--mk-tile);
  background: #fbf1ee;
  border-radius: 14px;

  p {
    margin: 0;
    color: var(--mk-graphite);
  }
}
</style>
