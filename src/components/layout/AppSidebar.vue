<template>
  <nav class="mk-sidebar" aria-label="Navegação principal">
    <BrandMark class="mk-sidebar__brand" />

    <div class="mk-sidebar__nav">
      <template v-for="section in sections" :key="section.group">
        <span v-if="section.label" class="mk-sidebar__group">
          {{ section.label }}
        </span>
        <a
          v-for="item in section.items"
          :key="item.to"
          :href="item.to"
          class="mk-sidebar__item"
          :class="{
            'mk-sidebar__item--active': isActive(item.to),
            'mk-sidebar__item--sub': section.group !== 'main'
          }"
          :aria-current="isActive(item.to) ? 'page' : undefined"
          :data-test="`nav-${item.to}`"
          @click.prevent="go(item.to)"
        >
          <q-icon :name="item.icon" size="20px" />
          <span class="mk-sidebar__label">{{ item.label }}</span>
          <span
            v-if="item.to === '/appointments' && todayCount"
            class="mk-sidebar__count mk-num"
            :aria-label="`${todayCount} agendamentos hoje`"
          >
            {{ todayCount }}
          </span>
          <span
            v-else-if="isActive(item.to)"
            class="mk-sidebar__dot"
            aria-hidden="true"
          />
        </a>
      </template>
    </div>

    <div class="mk-sidebar__footer">
      <div class="mk-sidebar__divider" />
      <a
        href="/profile"
        class="mk-sidebar__user"
        data-test="sidebar-profile"
        @click.prevent="go('/profile')"
      >
        <AvatarInitials
          :name="userName"
          :letters="1"
          :size="34"
          variant="shell"
        />
        <span class="mk-sidebar__user-text">
          <span class="mk-sidebar__user-name">{{ userName }}</span>
          <span v-if="roleName" class="mk-sidebar__user-role">{{
            roleName
          }}</span>
        </span>
      </a>
      <button
        type="button"
        class="mk-sidebar__item mk-sidebar__item--sub"
        data-test="sidebar-logout"
        @click="logout"
      >
        <q-icon name="sym_o_logout" size="20px" />
        <span class="mk-sidebar__label">Sair</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import BrandMark from "@/components/layout/BrandMark.vue";
import { groupedNavItems, navItemForPath } from "@/components/layout/nav-items";
import { useSession } from "@/composables/useSession";
import { subscribe } from "@/services/clinic-lifecycle";
import { isStaleError, loadTodayAppointmentsCount } from "@/services/queries";
import { useNavigate } from "@/utils/navigate";

defineOptions({ name: "AppSidebar" });

const route = useRoute();
const { navigate } = useNavigate();
const { userName, roleName, can, logout } = useSession();

const sections = computed(() => groupedNavItems(can));

// O layout fecha o menu sobreposto do celular ao escolher um destino.
const emit = defineEmits<{ navigate: [] }>();

function go(to: string) {
  emit("navigate");
  navigate(to);
}

function isActive(to: string): boolean {
  return navItemForPath(route.path)?.to === to;
}

const todayCount = ref(0);

async function loadTodayCount() {
  if (!can("appointments.read")) {
    todayCount.value = 0;
    return;
  }
  try {
    todayCount.value = await loadTodayAppointmentsCount();
  } catch (error) {
    // O contador é acessório: falha (ou troca de clínica no meio) só o esconde.
    if (!isStaleError(error)) todayCount.value = 0;
  }
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  void loadTodayCount();
  unsubscribe = subscribe(() => {
    todayCount.value = 0;
    void loadTodayCount();
  });
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.mk-sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 20px 14px 18px;
  background: var(--mk-shell);
  overflow-y: auto;
}

.mk-sidebar__brand {
  padding: 6px 10px 14px;
}

.mk-sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-sidebar__group {
  padding: 16px 14px 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8a7867;
}

.mk-sidebar__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--mk-shell-text);
  font: inherit;
  font-size: 15px;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s,
    color 0.15s;

  &--sub {
    height: 42px;
  }

  &:hover {
    background: rgba(51, 40, 31, 0.6);
    color: #fbf6ec;
  }

  &:focus-visible {
    outline: 2px solid var(--mk-amber-dot);
    outline-offset: -2px;
  }

  &--active,
  &--active:hover {
    background: var(--mk-shell-active);
    color: #fbf6ec;
    font-weight: 600;
  }
}

.mk-sidebar__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-sidebar__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--mk-amber-dot);
  flex: none;
}

.mk-sidebar__count {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--mk-sage);
  color: #fbf6ec;
  font-size: 11px;
  font-weight: 700;
}

.mk-sidebar__footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 18px;
}

.mk-sidebar__divider {
  height: 1px;
  background: var(--mk-shell-active);
}

.mk-sidebar__user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  text-decoration: none;

  &:hover {
    background: rgba(51, 40, 31, 0.6);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-amber-dot);
    outline-offset: -2px;
  }
}

.mk-sidebar__user-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.mk-sidebar__user-name {
  font-size: 14px;
  font-weight: 600;
  color: #fbf6ec;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-sidebar__user-role {
  font-size: 12px;
  color: #8a7867;
}
</style>
