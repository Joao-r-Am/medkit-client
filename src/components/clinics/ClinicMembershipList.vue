<template>
  <div class="mk-memberships">
    <q-banner
      v-if="selectionPending"
      class="mk-memberships__banner"
      data-test="selection-pending"
    >
      <template #avatar>
        <q-icon name="sym_o_touch_app" color="primary" size="24px" />
      </template>
      Selecione uma das suas clínicas ativas para continuar.
    </q-banner>

    <div v-if="clinicStore.state.loading" class="mk-memberships__grid">
      <div v-for="n in 2" :key="n" class="mk-clinic-card">
        <q-skeleton type="QAvatar" size="48px" />
        <q-skeleton type="text" width="60%" height="24px" />
        <q-skeleton type="text" width="40%" height="16px" />
      </div>
    </div>

    <div
      v-else-if="clinicStore.state.error"
      class="mk-memberships__state mk-surface"
    >
      <q-icon name="sym_o_error" size="40px" color="negative" />
      <p>{{ clinicStore.state.error }}</p>
      <q-btn color="primary" label="Tentar novamente" @click="reload" />
    </div>

    <div
      v-else-if="clinicStore.state.memberships.length === 0"
      class="mk-memberships__state mk-surface"
    >
      <q-icon name="sym_o_domain_add" size="48px" class="text-muted" />
      <h2>Nenhuma clínica vinculada</h2>
      <p>
        Você ainda não faz parte de nenhuma clínica. Crie a sua agora e convide
        a equipe depois — ou aguarde um convite da clínica em que você
        participa.
      </p>
      <q-btn
        color="primary"
        icon="sym_o_add_business"
        label="Criar minha clínica"
        data-test="empty-create-clinic"
        @click="emit('create')"
      />
    </div>

    <div v-else class="mk-memberships__grid">
      <article
        v-for="membership in clinicStore.state.memberships"
        :key="membership.membership_id"
        class="mk-clinic-card"
        :class="{ 'mk-clinic-card--current': isActiveMember(membership) }"
        :data-test="`membership-${membership.membership_id}`"
      >
        <div class="mk-clinic-card__head">
          <AvatarInitials
            :name="clinicName(membership)"
            :size="48"
            shape="square"
            variant="sage"
          />
          <div class="mk-clinic-card__identity">
            <h2 class="mk-clinic-card__name">{{ clinicName(membership) }}</h2>
            <span
              v-if="membership.clinic?.cnpjf"
              class="mk-clinic-card__cnpj mk-num"
            >
              CNPJ {{ formatDocument(membership.clinic.cnpjf) }}
            </span>
          </div>
        </div>

        <div class="mk-clinic-card__tags">
          <span
            class="mk-pill"
            :class="statusPillClass(membership.status)"
            data-test="membership-status"
          >
            {{ statusLabel(membership.status) }}
          </span>
          <RoleTag
            v-for="role in membership.roles"
            :key="role.id"
            :role="role.name"
          />
        </div>

        <div class="mk-clinic-card__actions">
          <q-btn
            v-if="isActiveMember(membership)"
            class="mk-btn-secondary"
            icon="sym_o_check_circle"
            label="Clínica ativa"
            data-test="go-to-active"
            @click="router.push('/')"
          />
          <q-btn
            v-else-if="membership.status === MembershipStatus.ACTIVE"
            color="primary"
            label="Entrar"
            icon-right="sym_o_arrow_forward"
            :loading="selectingMembership === membership.membership_id"
            :disable="selectingMembership !== null"
            @click="selectMembership(membership)"
          />
        </div>
      </article>

      <button
        type="button"
        class="mk-clinic-card mk-clinic-card--new"
        data-test="card-create-clinic"
        @click="emit('create')"
      >
        <q-icon name="sym_o_add" size="28px" />
        <span class="mk-clinic-card__name">Abrir mais uma clínica</span>
        <span class="mk-clinic-card__hint">
          Começamos pelo CNPJ e preenchemos o endereço para você conferir.
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { useClinicStore } from "@/stores/clinic";
import { IMyClinic, MembershipStatus } from "@/interfaces/clinic";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import RoleTag from "@/components/ui/RoleTag.vue";
import { formatDocument } from "@/utils/validators";

defineOptions({ name: "ClinicMembershipList" });

const emit = defineEmits<{ (e: "create"): void }>();

const $q = useQuasar();
const router = useRouter();
const clinicStore = useClinicStore();

const selectingMembership = ref<string | null>(null);

onMounted(() => {
  void clinicStore.fetchMyClinics();
});

const selectionPending = computed(() => {
  if (clinicStore.state.loading || clinicStore.state.error) return false;
  const activeId = clinicStore.state.activeContext?.membership_id;
  return !activeId && clinicStore.activeMemberships().length > 1;
});

function clinicName(membership: IMyClinic): string {
  return membership.clinic?.clinic_name || membership.clinic?.name || "Clínica";
}

function isActiveMember(membership: IMyClinic): boolean {
  return (
    clinicStore.state.activeContext?.membership_id === membership.membership_id
  );
}

async function selectMembership(membership: IMyClinic): Promise<void> {
  selectingMembership.value = membership.membership_id;
  try {
    await clinicStore.selectMembership(membership.membership_id);
    $q.notify({
      type: "positive",
      message: `Clínica ${membership.clinic?.name ?? ""} selecionada`,
      timeout: 2000
    });
    await router.push("/");
  } catch {
    $q.notify({
      type: "negative",
      message: "Não foi possível selecionar a clínica.",
      timeout: 2500
    });
  } finally {
    selectingMembership.value = null;
  }
}

function reload(): void {
  void clinicStore.fetchMyClinics(true);
}

function statusLabel(status: MembershipStatus): string {
  if (status === MembershipStatus.ACTIVE) return "Ativa";
  if (status === MembershipStatus.SUSPENDED) return "Suspensa";
  return "Removida";
}

function statusPillClass(status: MembershipStatus): string {
  if (status === MembershipStatus.ACTIVE) return "mk-pill--sage";
  if (status === MembershipStatus.SUSPENDED) return "mk-pill--amber";
  return "mk-pill--tile";
}
</script>

<style scoped lang="scss">
.mk-memberships {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-memberships__banner {
  border-radius: var(--mk-radius-md);
  background: var(--mk-sage-soft);
  color: #2e4f38;
  font-weight: 600;
}

.mk-memberships__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 16px;
}

.mk-memberships__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 24px;
  text-align: center;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    color: var(--mk-ink);
  }

  p {
    margin: 0;
    max-width: 440px;
    font-size: 15px;
    line-height: 1.55;
    color: var(--mk-graphite);
  }
}

.mk-clinic-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px;
  border-radius: 18px;
  background: #fff;
  border: 1px solid #ede3d2;
  text-align: left;

  &--current {
    border-color: var(--mk-sage);
    box-shadow: 0 0 0 1px var(--mk-sage);
  }

  &--new {
    align-items: flex-start;
    justify-content: center;
    gap: 8px;
    border: 1.5px dashed var(--mk-field);
    background: transparent;
    color: var(--mk-sage-dark);
    font: inherit;
    cursor: pointer;
    transition: background-color 0.15s;

    &:hover {
      background: var(--mk-sand);
    }

    &:focus-visible {
      outline: 2px solid var(--mk-sage);
      outline-offset: 2px;
    }
  }
}

.mk-clinic-card__head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.mk-clinic-card__identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mk-clinic-card__name {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-clinic-card__cnpj,
.mk-clinic-card__hint {
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-clinic-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mk-clinic-card__actions {
  margin-top: auto;
  display: flex;
  justify-content: flex-end;
}
</style>
