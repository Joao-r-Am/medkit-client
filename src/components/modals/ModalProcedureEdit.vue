<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="props.title"
      subtitle="Os campos com * são obrigatórios"
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="state.is_loading_data" :fields="3" />
      <q-form v-else ref="formRef" class="mk-form-grid" @submit.prevent>
        <FormField label="Nome" required for="procedure-name">
          <q-input
            id="procedure-name"
            v-model="state.name.value"
            placeholder="Consulta ortopédica"
            outlined
            :rules="[validateEmptyAndLength3]"
            data-test="procedure-name"
          />
        </FormField>

        <FormField label="Duração (minutos)" for="procedure-duration">
          <q-input
            id="procedure-duration"
            v-model.number="state.duration_minutes.value"
            type="number"
            min="1"
            placeholder="30"
            outlined
            class="mk-num"
            :rules="[validateDurationMinutesRule]"
            data-test="procedure-duration"
          />
        </FormField>

        <FormField
          label="Descrição"
          optional
          for="procedure-description"
          class="mk-form-grid__full"
        >
          <q-input
            id="procedure-description"
            v-model="state.description.value"
            placeholder="Avaliação musculoesquelética e ortopédica."
            outlined
            type="textarea"
            autogrow
          />
        </FormField>

        <SoonFeature block class="mk-form-grid__full">
          <q-checkbox
            :model-value="false"
            label="Deixar disponível no link de autoagendamento."
          />
        </SoonFeature>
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
          label="Salvar procedimento"
          :loading="state.is_loading"
          :disable="state.is_loading_data"
          data-test="save-procedure"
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
import AppSkeletonForm from "@/components/feedback/AppSkeletonForm.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import { useSheetDialog } from "@/composables/useSheetDialog";
import { validateEmptyAndLength3 } from "@/utils/validators";
import services from "@/services";
import type { ProcedurePayload } from "@/interfaces/models";
import toasty from "@/utils/toast";

defineOptions({ name: "ModalProcedureEdit" });

const props = defineProps<{
  title: string;
  procedure_id?: string;
}>();

const emit = defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { sheetProps } = useSheetDialog();

const formRef = ref<QForm | null>(null);

function validateDurationMinutesRule(value: string | number | null) {
  if (!value) return true;
  const duration = Number(value);
  if (isNaN(duration) || duration <= 0) {
    return "Informe um número maior que zero";
  }
  return true;
}

const state = reactive({
  is_loading: false,
  is_loading_data: false,
  name: { value: "" },
  description: { value: "" },
  duration_minutes: { value: "" as string | number }
});

onMounted(async () => {
  if (!props.procedure_id) return;

  state.is_loading_data = true;

  try {
    const { data, error } = await services.procedures.getById(
      props.procedure_id
    );

    if (error || !data) {
      toasty.errorToasty(
        { title: "Erro ao carregar procedimento", msg: "Erro" },
        error
      );
      return;
    }

    state.name.value = data.name;
    state.description.value = data.description ?? "";

    const rawDuration = data.duration_minutes;
    state.duration_minutes.value = rawDuration ? String(rawDuration) : "";
  } catch (err) {
    toasty.errorToasty(
      { title: "Erro inesperado ao carregar procedimento", msg: "Erro" },
      err
    );
  } finally {
    state.is_loading_data = false;
  }
});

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

    const payload: ProcedurePayload = {
      name: state.name.value,
      description: state.description.value || undefined
    };

    if (state.duration_minutes.value) {
      payload.duration_minutes = Number(state.duration_minutes.value);
    }

    const { error } = props.procedure_id
      ? await services.procedures.update(props.procedure_id, payload)
      : await services.procedures.create(payload);

    if (!error) {
      toasty.successToasty({
        title: `${
          props.procedure_id
            ? "Procedimento atualizado com sucesso!"
            : "Procedimento cadastrado com sucesso!"
        }`,
        msg: "Sucesso"
      });

      onDialogOK();
      return;
    }

    toasty.errorToasty(
      { title: "Erro ao salvar procedimento", msg: "Erro" },
      error
    );
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro inesperado ao salvar procedimento", msg: "Erro" },
      error
    );
  } finally {
    state.is_loading = false;
  }
}
</script>
