<template>
  <div class="mk-topbar" :class="{ 'mk-topbar--compact': compact }">
    <!-- Celular: marca, clínica ativa (abre a troca) e avatar do perfil -->
    <template v-if="compact">
      <BrandMark tone="dark" :size="30" :show-name="false" />
      <ClinicSwitcher bare class="mk-topbar__clinic" />
      <button
        type="button"
        class="mk-topbar__avatar"
        aria-label="Meu perfil"
        data-test="topbar-profile"
        @click="navigate('/profile')"
      >
        <AvatarInitials
          :name="userName"
          :letters="1"
          :size="34"
          variant="shell"
        />
      </button>
    </template>

    <template v-else>
      <nav class="mk-breadcrumb" aria-label="Você está em">
        <template v-for="(item, index) in breadcrumb" :key="index">
          <span v-if="index > 0" aria-hidden="true">/</span>
          <a
            v-if="item.to"
            :href="item.to"
            class="mk-breadcrumb__link"
            @click.prevent="navigate(item.to)"
          >
            {{ item.label }}
          </a>
          <span v-else class="mk-breadcrumb__current" aria-current="page">
            {{ item.label }}
          </span>
        </template>
      </nav>

      <div class="mk-topbar__actions">
        <PatientSearch v-if="hasActiveClinic && can('patients.read')" />
        <ClinicSwitcher />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import BrandMark from "@/components/layout/BrandMark.vue";
import ClinicSwitcher from "@/components/layout/ClinicSwitcher.vue";
import PatientSearch from "@/components/layout/PatientSearch.vue";
import { breadcrumbFor } from "@/components/layout/nav-items";
import { useSession } from "@/composables/useSession";
import { useNavigate } from "@/utils/navigate";

defineOptions({ name: "AppTopbar" });

const props = defineProps<{
  title?: string;
  compact?: boolean;
}>();

const route = useRoute();
const { navigate } = useNavigate();
const { userName, hasActiveClinic, can } = useSession();

const breadcrumb = computed(() => breadcrumbFor(route.path, props.title));
</script>

<style scoped lang="scss">
.mk-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  min-height: 72px;
  padding: 14px 28px;
  background: #fff;
  border-bottom: 1px solid #ede3d2;
  color: var(--mk-ink);

  &--compact {
    flex-wrap: nowrap;
    gap: 10px;
    min-height: 64px;
    padding: 12px 16px;
    border-bottom-color: #f1e9da;
  }
}

.mk-topbar__clinic {
  min-width: 0;
}

.mk-topbar__avatar {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 999px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }
}

.mk-topbar__actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.mk-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--mk-muted);
}

.mk-breadcrumb__link {
  color: var(--mk-muted);
  text-decoration: none;

  &:hover {
    color: var(--mk-ink);
  }
}

.mk-breadcrumb__current {
  color: var(--mk-ink);
  font-weight: 600;
}
</style>
