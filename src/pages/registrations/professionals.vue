<template>
  <AppLayout title="Profissionais">
    <div class="mk-list-page">
      <PageHeader title="Médicos e profissionais" :subtitle="subtitle">
        <template #actions>
          <SoonFeature>
            <q-btn
              class="mk-btn-secondary"
              icon="sym_o_download"
              label="Exportar"
            />
          </SoonFeature>
          <q-btn
            v-if="canWrite"
            color="primary"
            icon="sym_o_add"
            label="Novo profissional"
            data-test="create-professional"
            @click="createProfessional"
          />
        </template>
      </PageHeader>

      <ListToolbar
        v-model:search="search"
        search-placeholder="Nome, documento ou e-mail"
        :chips="AGENDA_CHIPS"
        :chip="agenda"
        chips-label="Agenda"
        :clearable="hasFilters"
        @update:chip="value => (agenda = value as AgendaFilter)"
        @clear="clearFilters"
      >
        <q-select
          v-model="specialty"
          :options="specialtyOptions"
          outlined
          dense
          clearable
          emit-value
          map-options
          class="mk-professionals__specialty"
          aria-label="Especialidade"
          :display-value="specialty ?? 'Todas as especialidades'"
          data-test="specialty-filter"
        />
      </ListToolbar>

      <p v-if="truncated" class="mk-notice" data-test="list-truncated">
        Muitos profissionais: só os 3.000 mais recentes aparecem.
      </p>

      <LoadError
        v-if="hasError"
        message="Não foi possível carregar os profissionais."
        @retry="reload"
      />

      <AppTable
        v-else
        class="app-table-frame"
        :loading="loading"
        :rows="visible"
        :columns="columns"
        :no-data-label="
          hasFilters
            ? 'Nenhum profissional com esses filtros.'
            : 'Nenhum profissional ainda.'
        "
      >
        <template #cell-name="cellProps">
          <IdentityCell
            :name="String(cellProps.row.name ?? '')"
            :detail="String(cellProps.row.email ?? '')"
            :color="professionalColor(String(cellProps.row.id))"
          />
        </template>

        <template #cell-registration_number="cellProps">
          <span class="mk-num">{{
            cellProps.row.registration_number || "—"
          }}</span>
        </template>

        <template #cell-phone="cellProps">
          <span class="mk-num">{{
            formatPhone(cellProps.row.phone) || "—"
          }}</span>
        </template>

        <template #cell-agenda="cellProps">
          <span
            v-if="withAgenda.has(String(cellProps.row.id))"
            class="mk-pill mk-pill--sage"
            data-test="agenda-active"
            >Agenda ativa</span
          >
          <span v-else class="mk-pill" data-test="agenda-none">Sem agenda</span>
        </template>

        <template #cell-actions="cellProps">
          <RowActions
            v-if="canWrite"
            :item-name="String(cellProps.row.name ?? '')"
            edit-test="edit-professional"
            @edit="editProfessional(cellProps.row)"
            @remove="deleteProfessional(cellProps.row)"
          />
        </template>
      </AppTable>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useQuasar } from "quasar";
import type { QTableColumn } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import AppTable from "@/components/tables/AppTable.vue";
import ModalProfessionalEdit from "@/components/modals/ModalProfessionalEdit.vue";
import IdentityCell from "@/components/ui/IdentityCell.vue";
import ListToolbar, { type ToolbarChip } from "@/components/ui/ListToolbar.vue";
import LoadError from "@/components/ui/LoadError.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import RowActions from "@/components/ui/RowActions.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import {
  countLabel,
  removeRegistry,
  useRegistryList
} from "@/composables/useRegistryList";
import services from "@/services";
import type { IProfessional } from "@/interfaces/models";
import {
  invalidate,
  isStaleError,
  loadAllScheduleSlots,
  loadProfessionals
} from "@/services/queries";
import { useClinicStore } from "@/stores/clinic";
import { professionalColor } from "@/utils/appointment-utils";
import { formatPhone } from "@/utils/format";
import { matchesSearch } from "@/utils/text";

defineOptions({ name: "RegistrationsProfessionalsPage" });

type AgendaFilter = "" | "with" | "without";

const AGENDA_CHIPS: ToolbarChip[] = [
  { label: "Todos", value: "" },
  { label: "Com agenda", value: "with" },
  { label: "Sem agenda", value: "without" }
];

const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn<IProfessional>[] = [
  { name: "name", label: "Profissional", field: "name", align: "left" },
  {
    name: "registration_number",
    label: "Registro",
    field: "registration_number",
    align: "left",
    ...NOWRAP
  },
  {
    name: "specialty",
    label: "Especialidade",
    field: row => row.specialty || "—",
    align: "left"
  },
  {
    name: "phone",
    label: "Telefone",
    field: "phone",
    align: "left",
    ...NOWRAP
  },
  { name: "agenda", label: "Agenda", field: "id", align: "left", ...NOWRAP },
  { name: "actions", label: "Ações", field: "id", align: "right" }
];

const $q = useQuasar();
const clinicStore = useClinicStore();
const canWrite = computed(() => clinicStore.can("professionals.write"));

const { items, truncated, loading, hasError, fetch } = useRegistryList(
  loadProfessionals,
  loadAgendaOwners
);

const search = ref("");
const specialty = ref<string | null>(null);
const agenda = ref<AgendaFilter>("");

/**
 * Profissionais com agenda: têm algum horário (schedule slot) de hoje em
 * diante. Se os horários não carregarem, a coluna mostra "Sem agenda" para
 * todos e a lista continua funcionando.
 */
const withAgenda = ref(new Set<string>());

async function loadAgendaOwners(): Promise<void> {
  try {
    const { items: slots } = await loadAllScheduleSlots();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    withAgenda.value = new Set(
      slots
        .filter(slot => {
          const start = slot.start_time ? new Date(slot.start_time) : null;
          return start !== null && start.getTime() >= today.getTime();
        })
        .map(slot => slot.professional_id)
    );
  } catch (error) {
    if (isStaleError(error)) return;
    withAgenda.value = new Set();
  }
}

const specialtyOptions = computed(() =>
  [
    ...new Set(
      items.value.map(item => (item.specialty ?? "").trim()).filter(Boolean)
    )
  ]
    .sort((a, b) => a.localeCompare(b, "pt-BR"))
    .map(value => ({ label: value, value }))
);

const hasFilters = computed(
  () => search.value !== "" || specialty.value !== null || agenda.value !== ""
);

function clearFilters() {
  search.value = "";
  specialty.value = null;
  agenda.value = "";
}

const visible = computed(() =>
  items.value.filter(item => {
    if (specialty.value && (item.specialty ?? "").trim() !== specialty.value) {
      return false;
    }
    const hasAgenda = withAgenda.value.has(item.id);
    if (agenda.value === "with" && !hasAgenda) return false;
    if (agenda.value === "without" && hasAgenda) return false;
    return matchesSearch(search.value, [
      item.name,
      item.document,
      item.email,
      item.registration_number,
      item.specialty
    ]);
  })
);

const subtitle = computed(() => {
  if (loading.value || hasError.value) return "";
  return `${countLabel(items.value.length, "cadastrado", "cadastrados")} nesta clínica`;
});

function reload() {
  void fetch();
  void loadAgendaOwners();
}

type ModalProps = { title: string; professional_id?: string };

function openModal(props: ModalProps) {
  $q.dialog({
    component: ModalProfessionalEdit,
    componentProps: props
  }).onOk(() => {
    invalidate("registrations:professionals");
    void fetch();
  });
}

function createProfessional() {
  openModal({ title: "Novo profissional" });
}

function editProfessional(row: IProfessional) {
  openModal({ title: "Editar profissional", professional_id: row.id });
}

async function deleteProfessional(row: IProfessional) {
  const removed = await removeRegistry({
    question: `Excluir o profissional "${row.name}"?`,
    destroy: () => services.professionals.destroy(row.id),
    success: "Profissional excluído com sucesso!",
    failure: "Erro ao excluir profissional",
    cacheKey: "registrations:professionals"
  });
  if (removed) void fetch();
}
</script>

<style scoped lang="scss">
.mk-professionals__specialty {
  min-width: 220px;
}
</style>
