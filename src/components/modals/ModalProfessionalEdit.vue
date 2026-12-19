<template>
  <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
    <AppDialogShell
      :title="props.title"
      subtitle="Quem aparece na agenda e nos links de convite"
      @close="onDialogCancel"
    >
      <AppSkeletonForm v-if="state.is_loading_data" :fields="4" />
      <q-form v-else ref="formRef" class="mk-form-grid" @submit.prevent>
        <FormField label="Nome" required for="professional-name">
          <q-input
            id="professional-name"
            v-model="state.name.value"
            placeholder="Dra. Helena Vasconcelos"
            outlined
            :rules="[validateEmptyAndLength3]"
            data-test="professional-name"
          />
        </FormField>

        <FormField label="CPF" required for="professional-document">
          <q-input
            id="professional-document"
            :model-value="state.document.value"
            placeholder="000.000.000-00"
            inputmode="numeric"
            outlined
            class="mk-num"
            :rules="[validateDocument]"
            data-test="professional-document"
            @update:model-value="onDocumentInput"
          />
        </FormField>

        <FormField label="Especialidade" for="professional-specialty">
          <q-select
            id="professional-specialty"
            :model-value="state.specialty.value || null"
            :options="specialtyOptions"
            placeholder="Clínica Geral"
            outlined
            use-input
            hide-selected
            fill-input
            input-debounce="0"
            data-test="professional-specialty"
            @filter="filterSpecialties"
            @input-value="value => (state.specialty.value = value)"
            @update:model-value="
              value => (state.specialty.value = String(value ?? ''))
            "
          />
        </FormField>

        <FormField
          label="Nº de registro (CRM, CRO…)"
          for="professional-registration"
        >
          <q-input
            id="professional-registration"
            v-model="state.registration_number.value"
            placeholder="CRM 123456"
            outlined
          />
        </FormField>

        <FormField label="Telefone" for="professional-phone">
          <q-input
            id="professional-phone"
            v-model="state.phone.value"
            placeholder="(11) 99999-9999"
            inputmode="tel"
            outlined
            mask="(##) #####-####"
            unmasked-value
            class="mk-num"
          />
        </FormField>

        <FormField label="E-mail" for="professional-email">
          <q-input
            id="professional-email"
            v-model="state.email.value"
            type="email"
            placeholder="profissional@clinica.com"
            outlined
            :rules="[validateOptionalEmail]"
          />
        </FormField>

        <FormField label="Data de nascimento" for="professional-birth">
          <DateField id="professional-birth" v-model="state.birth_date.value" />
        </FormField>

        <SoonFeature
          v-if="!props.professional_id"
          block
          class="mk-form-grid__full"
        >
          <q-checkbox
            :model-value="false"
            label="Criar agenda própria para este profissional com os horários da clínica."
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
          label="Salvar profissional"
          :loading="state.is_loading"
          :disable="state.is_loading_data"
          data-test="save-professional"
          @click="handleSubmit"
        />
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import type { Ref } from "vue";
import { useDialogPluginComponent } from "quasar";
import type { QForm } from "quasar";
import DateField from "@/components/fields/DateField.vue";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import { useSheetDialog } from "@/composables/useSheetDialog";
import { loadProfessionals } from "@/services/queries";
import AppSkeletonForm from "@/components/feedback/AppSkeletonForm.vue";
import {
  validateEmptyAndLength3,
  validateOptionalEmail,
  validateDocument,
  formatDocument
} from "@/utils/validators";
import services from "@/services";
import type { ProfessionalPayload } from "@/interfaces/models";
import toasty from "@/utils/toast";

defineOptions({ name: "ModalProfessionalEdit" });

const props = defineProps<{
  title: string;
  professional_id?: string;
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
  specialty: { value: "" },
  registration_number: { value: "" },
  phone: { value: "" },
  email: { value: "" }
});

/** Especialidades já usadas na clínica, sugeridas no campo (aceita texto livre). */
const knownSpecialties = ref<string[]>([]);
const specialtyOptions = ref<string[]>([]);

function filterSpecialties(value: string, update: (fn: () => void) => void) {
  update(() => {
    const term = value.trim().toLocaleLowerCase("pt-BR");
    specialtyOptions.value = knownSpecialties.value.filter(item =>
      item.toLocaleLowerCase("pt-BR").includes(term)
    );
  });
}

async function loadKnownSpecialties(target: Ref<string[]>) {
  try {
    const { items } = await loadProfessionals();
    target.value = [
      ...new Set(
        items.map(item => String(item.specialty ?? "").trim()).filter(Boolean)
      )
    ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  } catch {
    target.value = [];
  }
}

onMounted(async () => {
  void loadKnownSpecialties(knownSpecialties);
  if (!props.professional_id) return;

  state.is_loading_data = true;

  try {
    const { data, error } = await services.professionals.getById(
      props.professional_id
    );

    if (error || !data) {
      toasty.errorToasty(
        { title: "Erro ao carregar profissional", msg: "Erro" },
        error
      );
      return;
    }

    state.name.value = data.name;
    state.document.value = formatDocument(data.document ?? "");
    state.specialty.value = data.specialty ?? "";
    state.registration_number.value = data.registration_number ?? "";
    state.phone.value = data.phone ?? "";
    state.email.value = data.email ?? "";

    const rawDate = data.birth_date;
    if (rawDate) {
      state.birth_date.value = new Date(rawDate);
    }
  } catch (err) {
    toasty.errorToasty(
      { title: "Erro inesperado ao carregar profissional", msg: "Erro" },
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

    const payload: ProfessionalPayload = {
      name: state.name.value,
      document: state.document.value.replace(/\D/g, ""),
      specialty: state.specialty.value || undefined,
      registration_number: state.registration_number.value || undefined,
      phone: state.phone.value || undefined,
      email: state.email.value || undefined
    };

    if (state.birth_date.value) {
      payload.birth_date = state.birth_date.value.toISOString();
    }

    const { error } = props.professional_id
      ? await services.professionals.update(props.professional_id, payload)
      : await services.professionals.create(payload);

    if (!error) {
      toasty.successToasty({
        title: `${
          props.professional_id
            ? "Profissional atualizado com sucesso!"
            : "Profissional cadastrado com sucesso!"
        }`,
        msg: "Sucesso"
      });

      onDialogOK();
      return;
    }

    toasty.errorToasty(
      { title: "Erro ao salvar profissional", msg: "Erro" },
      error
    );
  } catch (error) {
    toasty.errorToasty(
      { title: "Erro inesperado ao salvar profissional", msg: "Erro" },
      error
    );
  } finally {
    state.is_loading = false;
  }
}
</script>
