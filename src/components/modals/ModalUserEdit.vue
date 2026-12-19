<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="props.title"
      subtitle="Os campos com * são obrigatórios"
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="state.is_loading_data" :fields="4" />
      <q-form v-else ref="formRef" class="mk-form-grid" @submit.prevent>
        <FormField label="Nome completo" required for="patient-name">
          <q-input
            id="patient-name"
            v-model="state.name.value"
            placeholder="Nome e sobrenome"
            outlined
            :rules="[validateEmptyAndLength3]"
            data-test="patient-name"
          />
        </FormField>

        <FormField label="CPF" required for="patient-document">
          <q-input
            id="patient-document"
            :model-value="state.document.value"
            placeholder="000.000.000-00"
            inputmode="numeric"
            outlined
            class="mk-num"
            :rules="[validateDocument]"
            data-test="patient-document"
            @update:model-value="onDocumentInput"
          />
        </FormField>

        <FormField label="Data de nascimento" for="patient-birth">
          <DateField id="patient-birth" v-model="state.birth_date.value" />
        </FormField>

        <FormField label="Telefone / WhatsApp" for="patient-phone">
          <q-input
            id="patient-phone"
            v-model="state.phone.value"
            placeholder="(11) 99999-9999"
            inputmode="tel"
            outlined
            mask="(##) #####-####"
            unmasked-value
            class="mk-num"
          />
        </FormField>

        <FormField
          label="E-mail"
          required
          for="patient-email"
          class="mk-form-grid__full"
        >
          <q-input
            id="patient-email"
            v-model="state.email.value"
            type="email"
            placeholder="paciente@exemplo.com"
            outlined
            :rules="[validateEmptyAndEmail]"
          />
        </FormField>

        <FormField
          label="Observações"
          optional
          for="patient-observations"
          class="mk-form-grid__full"
        >
          <q-input
            id="patient-observations"
            v-model="state.observations.value"
            placeholder="Alergias, convênio, preferências de horário…"
            outlined
            type="textarea"
            autogrow
          />
        </FormField>
      </q-form>

      <template #footer-hint>O CPF evita cadastro duplicado</template>

      <template #actions>
        <q-btn
          flat
          class="mk-btn-secondary"
          label="Cancelar"
          @click="onDialogCancel"
        />
        <q-btn
          color="primary"
          label="Salvar paciente"
          :loading="state.is_loading"
          :disable="state.is_loading_data"
          data-test="save-patient"
          @click="handleSubmit"
        />
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { useDialogPluginComponent } from "quasar";
import type { QForm } from "quasar";
import DateField from "@/components/fields/DateField.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import { useSheetDialog } from "@/composables/useSheetDialog";
import AppSkeletonForm from "@/components/feedback/AppSkeletonForm.vue";
import {
  validateEmptyAndLength3,
  validateEmptyAndEmail,
  validateDocument,
  formatDocument
} from "@/utils/validators";
import services from "@/services";
import type { PatientPayload } from "@/interfaces/models";
import toasty from "@/utils/toast";

defineOptions({ name: "ModalUserEdit" });

const props = defineProps<{
  title: string;
  patient_id?: string;
}>();

const emit = defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { sheetProps } = useSheetDialog();

const formRef = ref<QForm | null>(null);

const state = reactive({
  is_loading: false,
  is_loading_data: false,
  name: { value: "" },
  document: { value: "" },
  birth_date: { value: undefined as Date | undefined },
  phone: { value: "" },
  email: { value: "" },
  observations: { value: "" }
});

onMounted(async () => {
  if (!props.patient_id) return;

  state.is_loading_data = true;

  try {
    const { data, error } = await services.patients.getById(props.patient_id);

    if (error || !data) {
      toasty.errorToasty(
        { title: "Erro ao carregar paciente", msg: "Erro" },
        error
      );
      return;
    }

    state.name.value = data.name;
    state.document.value = formatDocument(data.document ?? "");
    state.phone.value = data.phone ?? "";
    state.email.value = data.email ?? "";
    state.observations.value = data.observations ?? "";

    const rawDate = data.birth_date;
    if (rawDate) {
      state.birth_date.value = new Date(rawDate);
    }
  } catch (err) {
    toasty.errorToasty(
      { title: "Erro inesperado ao carregar paciente", msg: "Erro" },
      err
    );
  } finally {
    state.is_loading_data = false;
  }
});

function onDocumentInput(value: string | number | null) {
  const raw = String(value ?? "").replace(/\D/g, "");
  state.document.value = formatDocument(raw);
}

async function handleSubmit() {
  try {
    toasty.removeAll();

    const valid = await formRef.value?.validate();
    if (!valid) {
      toasty.warnToasty({
        title: "Verifique os campos do formulário",
        msg: "Atenção"
      });
      return;
    }

    state.is_loading = true;

    const payload: PatientPayload = {
      name: state.name.value,
      document: state.document.value.replace(/\D/g, ""),
      phone: state.phone.value || undefined,
      email: state.email.value || undefined,
      observations: state.observations.value || undefined
    };

    if (state.birth_date.value) {
      payload.birth_date = state.birth_date.value.toISOString();
    }

    const { error } = props.patient_id
      ? await services.patients.update(props.patient_id, payload)
      : await services.patients.create(payload);

    if (!error) {
      toasty.successToasty({
        title: `${
          props.patient_id
            ? "Paciente atualizado com sucesso!"
            : "Paciente cadastrado com sucesso!"
        }`,
        msg: "Sucesso"
      });

      onDialogOK();
      return;
    }

    toasty.errorToasty(
      { title: "Erro ao salvar paciente", msg: "Erro" },
      error
    );
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro inesperado ao salvar paciente", msg: "Erro" },
      error
    );
  } finally {
    state.is_loading = false;
  }
}
</script>
