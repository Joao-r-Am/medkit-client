<template>
  <q-btn
    flat
    class="mk-clinic-switcher"
    :class="{ 'mk-clinic-switcher--bare': bare }"
    :aria-label="`Clínica ativa: ${activeClinicName}. Trocar de clínica`"
    data-test="clinic-switcher"
  >
    <AvatarInitials
      :name="activeClinicName"
      :size="26"
      shape="square"
      variant="sage"
    />
    <span class="mk-clinic-switcher__name">{{ activeClinicName }}</span>
    <q-icon name="sym_o_expand_more" size="18px" class="text-muted" />

    <q-menu
      anchor="bottom right"
      self="top right"
      :offset="[0, 8]"
      class="mk-clinic-menu"
      @before-show="loadClinics"
    >
      <div class="mk-clinic-menu__title mk-eyebrow">Suas clínicas</div>

      <q-list class="mk-clinic-menu__list">
        <q-item v-if="clinicStore.state.loading && !memberships.length">
          <q-item-section>
            <q-skeleton type="text" width="70%" />
          </q-item-section>
        </q-item>

        <q-item
          v-for="membership in memberships"
          :key="membership.membership_id"
          v-close-popup
          clickable
          :active="isActive(membership)"
          active-class="mk-clinic-menu__item--active"
          :disable="switching !== null"
          :data-test="`clinic-option-${membership.membership_id}`"
          @click="switchTo(membership)"
        >
          <q-item-section avatar>
            <AvatarInitials
              :name="clinicName(membership)"
              :size="30"
              shape="square"
              variant="sage"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-semibold text-ink">
              {{ clinicName(membership) }}
            </q-item-label>
            <q-item-label caption>
              {{ membershipRole(membership) }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-spinner
              v-if="switching === membership.membership_id"
              size="18px"
              color="primary"
            />
            <q-icon
              v-else-if="isActive(membership)"
              name="sym_o_check"
              color="primary"
              size="20px"
            />
          </q-item-section>
        </q-item>

        <q-item
          v-if="!clinicStore.state.loading && !memberships.length"
          class="text-muted"
        >
          <q-item-section>Nenhuma clínica ativa.</q-item-section>
        </q-item>
      </q-list>

      <q-separator />

      <q-list>
        <q-item
          v-close-popup
          clickable
          data-test="clinic-manage"
          @click="navigate('/clinics')"
        >
          <q-item-section avatar>
            <q-icon name="sym_o_domain" size="20px" />
          </q-item-section>
          <q-item-section>Gerenciar clínicas</q-item-section>
        </q-item>
        <q-item
          v-close-popup
          clickable
          data-test="clinic-profile"
          @click="navigate('/profile')"
        >
          <q-item-section avatar>
            <q-icon name="sym_o_account_circle" size="20px" />
          </q-item-section>
          <q-item-section>Meu perfil</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import { useSession } from "@/composables/useSession";
import type { IMyClinic } from "@/interfaces/clinic";
import { useClinicStore } from "@/stores/clinic";
import { useNavigate } from "@/utils/navigate";
import { roleLabel } from "@/utils/roles";

defineOptions({ name: "ClinicSwitcher" });

withDefaults(
  defineProps<{
    /** Sem moldura (topo compacto do celular). */
    bare?: boolean;
  }>(),
  { bare: false }
);

const $q = useQuasar();
const router = useRouter();
const clinicStore = useClinicStore();
const { navigate } = useNavigate();
const { activeClinicName } = useSession();

const switching = ref<string | null>(null);

const memberships = computed(() => clinicStore.activeMemberships());

function loadClinics() {
  void clinicStore.fetchMyClinics();
}

function clinicName(membership: IMyClinic): string {
  return membership.clinic?.clinic_name || membership.clinic?.name || "Clínica";
}

function membershipRole(membership: IMyClinic): string {
  const role = membership.roles?.[0]?.name;
  return role ? roleLabel(role) : "";
}

function isActive(membership: IMyClinic): boolean {
  return (
    clinicStore.state.activeContext?.membership_id === membership.membership_id
  );
}

async function switchTo(membership: IMyClinic): Promise<void> {
  if (isActive(membership)) return;

  switching.value = membership.membership_id;
  try {
    await clinicStore.selectMembership(membership.membership_id);
    $q.notify({
      type: "positive",
      message: `Agora você está na ${clinicName(membership)}`,
      timeout: 2000
    });
    // A clínica nova pode não liberar a tela atual: volta para a Home, como
    // a seleção feita em /clinics.
    await router.push("/");
  } catch {
    $q.notify({
      type: "negative",
      message: "Não foi possível trocar de clínica.",
      timeout: 2500
    });
  } finally {
    switching.value = null;
  }
}
</script>

<style scoped lang="scss">
.mk-clinic-switcher {
  height: 44px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  background: #fff;
  color: var(--mk-ink);
  font-size: 14px;
  font-weight: 600;

  &:before {
    border: 1px solid var(--mk-line);
  }

  :deep(.q-btn__content) {
    gap: 10px;
    flex-wrap: nowrap;
  }

  &--bare {
    padding: 0 6px;
    background: transparent;

    &:before {
      border: 0;
    }
  }
}

.mk-clinic-switcher__name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-clinic-menu__title {
  padding: 14px 16px 6px;
}

.mk-clinic-menu__list {
  min-width: 280px;
  max-height: 50vh;
  overflow-y: auto;
}

:global(.mk-clinic-menu .mk-clinic-menu__item--active) {
  background: var(--mk-sage-soft);
  color: inherit;
}
</style>
