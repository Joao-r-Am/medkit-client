<template>
  <nav class="mk-bottom-nav" aria-label="Navegação principal">
    <a
      v-for="item in tabs"
      :key="item.to"
      :href="item.to"
      class="mk-bottom-nav__tab"
      :class="{ 'mk-bottom-nav__tab--active': isActive(item.to) }"
      :aria-current="isActive(item.to) ? 'page' : undefined"
      :data-test="`tab-${item.to}`"
      @click.prevent="navigate(item.to)"
    >
      <q-icon :name="item.icon" size="22px" />
      <span>{{ item.shortLabel ?? item.label }}</span>
    </a>

    <button
      type="button"
      class="mk-bottom-nav__tab"
      :class="{ 'mk-bottom-nav__tab--active': moreActive }"
      aria-haspopup="dialog"
      data-test="tab-more"
      @click="moreOpen = true"
    >
      <q-icon name="sym_o_menu" size="22px" />
      <span>Mais</span>
    </button>
  </nav>

  <q-dialog v-model="moreOpen" position="bottom" full-width>
    <q-card class="mk-more-sheet">
      <div class="mk-more-sheet__handle" aria-hidden="true" />

      <q-list class="mk-more-sheet__list">
        <template v-for="section in moreSections" :key="section.label">
          <q-item-label header class="mk-eyebrow">{{
            section.label
          }}</q-item-label>
          <q-item
            v-for="item in section.items"
            :key="item.to"
            v-close-popup
            clickable
            :active="isActive(item.to)"
            active-class="mk-more-sheet__item--active"
            :data-test="`more-${item.to}`"
            @click="navigate(item.to)"
          >
            <q-item-section avatar>
              <q-icon :name="item.icon" size="22px" />
            </q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
        </template>

        <q-item-label header class="mk-eyebrow">Conta</q-item-label>
        <q-item v-close-popup clickable @click="navigate('/profile')">
          <q-item-section avatar>
            <q-icon name="sym_o_account_circle" size="22px" />
          </q-item-section>
          <q-item-section>Meu perfil</q-item-section>
        </q-item>
        <q-item v-close-popup clickable @click="navigate('/clinics')">
          <q-item-section avatar>
            <q-icon name="sym_o_domain" size="22px" />
          </q-item-section>
          <q-item-section>Trocar de clínica</q-item-section>
        </q-item>
        <q-item
          v-close-popup
          clickable
          class="text-negative"
          data-test="more-logout"
          @click="logout"
        >
          <q-item-section avatar>
            <q-icon name="sym_o_logout" size="22px" />
          </q-item-section>
          <q-item-section>Sair</q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import {
  BOTTOM_NAV_PATHS,
  NAV_GROUP_LABELS,
  navItemForPath,
  visibleNavItems
} from "@/components/layout/nav-items";
import { useSession } from "@/composables/useSession";
import { useNavigate } from "@/utils/navigate";

defineOptions({ name: "AppBottomNav" });

const route = useRoute();
const { navigate } = useNavigate();
const { can, logout } = useSession();

const moreOpen = ref(false);

const visible = computed(() => visibleNavItems(can));

const tabs = computed(() =>
  visible.value.filter(item => BOTTOM_NAV_PATHS.includes(item.to))
);

/** O que não cabe nas abas vai para a folha "Mais", agrupado como no menu. */
const moreSections = computed(() => {
  const rest = visible.value.filter(
    item => !BOTTOM_NAV_PATHS.includes(item.to)
  );
  return (["registrations", "clinic", "main"] as const)
    .map(group => ({
      label: NAV_GROUP_LABELS[group] || "Menu",
      items: rest.filter(item => item.group === group)
    }))
    .filter(section => section.items.length > 0);
});

function isActive(to: string): boolean {
  return navItemForPath(route.path)?.to === to;
}

const moreActive = computed(() => {
  const current = navItemForPath(route.path);
  return !current || !BOTTOM_NAV_PATHS.includes(current.to);
});
</script>

<style scoped lang="scss">
.mk-bottom-nav {
  display: flex;
  gap: 2px;
  padding: 8px 6px calc(8px + env(safe-area-inset-bottom));
  background: var(--mk-shell);
}

.mk-bottom-nav__tab {
  flex: 1 1 0;
  min-width: 0;
  height: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--mk-shell-text);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--mk-amber-dot);
    outline-offset: -2px;
  }

  &--active {
    background: var(--mk-shell-active);
    color: #fbf6ec;
    font-weight: 600;
  }
}

.mk-more-sheet {
  border-radius: 24px 24px 0 0 !important;
  background: var(--mk-ivory);
  padding-bottom: env(safe-area-inset-bottom);
}

.mk-more-sheet__handle {
  width: 40px;
  height: 4px;
  margin: 10px auto 4px;
  border-radius: 999px;
  background: var(--mk-field);
}

.mk-more-sheet__list {
  max-height: 75vh;
  overflow-y: auto;
  padding-bottom: 12px;

  :deep(.q-item) {
    min-height: 48px;
    color: var(--mk-ink);
  }
}

.mk-more-sheet__item--active {
  background: var(--mk-sand);
  font-weight: 600;
}
</style>
