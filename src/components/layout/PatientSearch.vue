<template>
  <!--
    Busca global de paciente (cabeçalho). Usa o select remoto de /selects
    (busca por nome/CPF); escolher um resultado abre a ficha do paciente.
  -->
  <SelectField
    v-model="selected"
    :options="[]"
    resource="patients"
    placeholder="Buscar paciente"
    class="mk-patient-search"
    aria-label="Buscar paciente por nome ou CPF"
    hide-dropdown-icon
    hide-bottom-space
    :limit="8"
    @update:model-value="openPatient"
  />
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";
import { useQuasar } from "quasar";
import SelectField from "@/components/fields/SelectField.vue";
import ModalUserEdit from "@/components/modals/ModalUserEdit.vue";
import { invalidate } from "@/services/queries";

defineOptions({ name: "PatientSearch" });

const $q = useQuasar();
const selected = ref<unknown>(undefined);

function openPatient(value: unknown) {
  if (typeof value !== "string" || !value) return;

  $q.dialog({
    component: ModalUserEdit,
    componentProps: { title: "Paciente", patient_id: value }
  }).onOk(() => {
    invalidate("patients");
    invalidate("dashboard");
  });

  // A busca volta a ficar vazia para a próxima consulta.
  void nextTick(() => {
    selected.value = undefined;
  });
}
</script>

<style scoped lang="scss">
.mk-patient-search {
  width: 280px;
  max-width: 100%;

  :deep(.q-field__control) {
    height: 44px;
    min-height: 44px;
    background: var(--mk-ivory);
  }

  :deep(.q-field__control:before) {
    border-color: var(--mk-line);
  }

  :deep(.q-field__native),
  :deep(.q-field__marginal) {
    min-height: 44px;
    height: 44px;
    padding-top: 0;
    padding-bottom: 0;
  }
}
</style>
