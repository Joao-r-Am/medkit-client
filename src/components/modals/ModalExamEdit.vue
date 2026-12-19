<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="props.title"
      :subtitle="
        props.readonly
          ? 'Catálogo TUSS mantido pela plataforma'
          : 'Os campos com * são obrigatórios'
      "
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="state.is_loading_data" :fields="5" />
      <q-form v-else ref="formRef" class="mk-form-grid" @submit.prevent>
        <FormField label="Código" for="exam-code">
          <q-input
            id="exam-code"
            v-model="state.code.value"
            placeholder="40901220"
            outlined
            class="mk-num"
            :readonly="props.readonly"
            data-test="exam-code"
          />
        </FormField>

        <FormField label="Nome" :required="!props.readonly" for="exam-name">
          <q-input
            id="exam-name"
            v-model="state.name.value"
            placeholder="Nome do exame"
            outlined
            :readonly="props.readonly"
            :rules="[validateEmptyAndLength3]"
            data-test="exam-name"
          />
        </FormField>

        <FormField label="Tipo" for="exam-type">
          <q-input
            id="exam-type"
            v-model="state.type.value"
            placeholder="Imagem, Laboratorial, TUSS 22…"
            outlined
            :readonly="props.readonly"
          />
        </FormField>

        <FormField label="Especialidade" for="exam-specialty">
          <q-input
            id="exam-specialty"
            v-model="state.specialty.value"
            placeholder="Cardiologia"
            outlined
            :readonly="props.readonly"
          />
        </FormField>

        <FormField label="Duração (min)" for="exam-duration">
          <q-input
            id="exam-duration"
            v-model.number="state.duration_minutes.value"
            type="number"
            min="1"
            placeholder="30"
            outlined
            class="mk-num"
            :readonly="props.readonly"
            :rules="[validateDurationMinutesRule]"
          />
        </FormField>

        <FormField
          label="Tags"
          for="exam-tags"
          :hint="props.readonly ? '' : 'Digite e pressione Enter'"
        >
          <q-select
            id="exam-tags"
            v-model="state.tags.value"
            :options="tagOptions"
            multiple
            use-input
            use-chips
            hide-dropdown-icon
            new-value-mode="add-unique"
            placeholder="jejum, invasivo…"
            outlined
            :readonly="props.readonly"
            data-test="exam-tags-input"
          />
        </FormField>

        <FormField
          label="Instruções de preparo"
          optional
          for="exam-preparation"
          class="mk-form-grid__full"
        >
          <q-input
            id="exam-preparation"
            v-model="state.preparation_instructions.value"
            placeholder="Jejum de 8 horas. Trazer exames anteriores."
            outlined
            type="textarea"
            autogrow
            :readonly="props.readonly"
          />
        </FormField>

        <FormField
          label="Descrição"
          optional
          for="exam-description"
          class="mk-form-grid__full"
        >
          <q-input
            id="exam-description"
            v-model="state.description.value"
            placeholder="Descrição do exame"
            outlined
            type="textarea"
            autogrow
            :readonly="props.readonly"
          />
        </FormField>
      </q-form>

      <template #actions>
        <q-btn
          v-if="props.readonly"
          color="primary"
          label="Fechar"
          data-test="close-exam"
          @click="onDialogCancel"
        />
        <template v-else>
          <q-btn
            flat
            class="mk-btn-secondary"
            label="Cancelar"
            @click="onDialogCancel"
          />
          <q-btn
            color="primary"
            label="Salvar exame"
            :loading="state.is_loading"
            :disable="state.is_loading_data"
            data-test="save-exam"
            @click="handleSubmit"
          />
        </template>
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
import { useSheetDialog } from "@/composables/useSheetDialog";
import { validateEmptyAndLength3 } from "@/utils/validators";
import services from "@/services";
import toasty from "@/utils/toast";

defineOptions({ name: "ModalExamEdit" });

const props = defineProps<{
  title: string;
  exam_id?: string;
  /** Só leitura: o catálogo de exames só é editável pelo usuário root. */
  readonly?: boolean;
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

const tagOptions: string[] = [];

const state = reactive({
  is_loading: false,
  is_loading_data: false,
  code: { value: "" },
  name: { value: "" },
  type: { value: "" },
  specialty: { value: "" },
  description: { value: "" },
  preparation_instructions: { value: "" },
  duration_minutes: { value: "" as string | number },
  tags: { value: [] as string[] }
});

onMounted(async () => {
  if (!props.exam_id) return;

  state.is_loading_data = true;

  try {
    const { data, error } = await services.exams.getById(props.exam_id);

    if (error || !data) {
      toasty.errorToasty(
        { title: "Erro ao carregar exame", msg: "Erro" },
        error
      );
      return;
    }

    state.code.value = data.code ?? "";
    state.name.value = data.name;
    state.type.value = data.type ?? "";
    state.specialty.value = data.specialty ?? "";
    state.description.value = data.description ?? "";
    state.preparation_instructions.value =
      data.preparationInstructions ?? data.preparation_instructions ?? "";

    const rawDuration = data.duration_minutes ?? data.durationMinutes;
    state.duration_minutes.value = rawDuration ? String(rawDuration) : "";

    state.tags.value = Array.isArray(data.tags) ? [...data.tags] : [];
  } catch (err) {
    toasty.errorToasty(
      { title: "Erro inesperado ao carregar exame", msg: "Erro" },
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

    const payload: Record<string, unknown> = {
      code: state.code.value || undefined,
      name: state.name.value,
      type: state.type.value || undefined,
      specialty: state.specialty.value || undefined,
      description: state.description.value || undefined,
      preparation_instructions:
        state.preparation_instructions.value || undefined
    };

    if (state.duration_minutes.value) {
      payload.duration_minutes = Number(state.duration_minutes.value);
    }

    if (Array.isArray(state.tags.value) && state.tags.value.length > 0) {
      payload.tags = state.tags.value;
    }

    const { error } = props.exam_id
      ? await services.exams.update(props.exam_id, payload)
      : await services.exams.create(payload);

    if (!error) {
      toasty.successToasty({
        title: `${
          props.exam_id
            ? "Exame atualizado com sucesso!"
            : "Exame cadastrado com sucesso!"
        }`,
        msg: "Sucesso"
      });

      onDialogOK();
      return;
    }

    toasty.errorToasty({ title: "Erro ao salvar exame", msg: "Erro" }, error);
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro inesperado ao salvar exame", msg: "Erro" },
      error
    );
  } finally {
    state.is_loading = false;
  }
}
</script>
