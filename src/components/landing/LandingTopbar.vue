<template>
  <header class="mk-landing-top">
    <div class="mk-landing-top__inner">
      <a
        href="#inicio"
        class="mk-landing-top__brand"
        aria-label="MedKit — início"
      >
        <BrandMark tone="dark" />
      </a>

      <nav v-if="!compact" class="mk-landing-top__nav" aria-label="Seções">
        <a
          v-for="item in LANDING_NAV"
          :key="item.id"
          :href="`#${item.id}`"
          :data-test="`landing-nav-${item.id}`"
          @click.prevent="scrollToSection(item.id)"
        >
          {{ item.label }}
        </a>
      </nav>

      <div class="mk-landing-top__actions">
        <q-btn
          flat
          class="mk-btn-secondary"
          label="Acessar"
          data-test="landing-login"
          to="/login"
        />
        <q-btn
          v-if="!compact"
          color="primary"
          label="Criar conta grátis"
          data-test="landing-signup-top"
          :to="{ path: '/login', query: { tab: 'create' } }"
        />
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import BrandMark from "@/components/layout/BrandMark.vue";
import { useCompact } from "@/composables/useCompact";
import { LANDING_NAV } from "./landing-content";
import { scrollToSection } from "./scroll-to-section";

defineOptions({ name: "LandingTopbar" });

const compact = useCompact();
</script>

<style scoped lang="scss">
.mk-landing-top {
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgba(252, 248, 241, 0.94);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--mk-line);
}

.mk-landing-top__inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 14px 28px;
  display: flex;
  align-items: center;
  gap: 32px;
}

.mk-landing-top__brand {
  display: inline-flex;
  text-decoration: none;
}

.mk-landing-top__nav {
  display: flex;
  gap: 28px;

  a {
    font-size: 15px;
    font-weight: 500;
    color: var(--mk-graphite);
    text-decoration: none;

    &:hover {
      color: var(--mk-ink);
    }
  }
}

.mk-landing-top__actions {
  margin-left: auto;
  display: flex;
  gap: 10px;
}

@media (max-width: 899px) {
  .mk-landing-top__inner {
    padding: 12px 18px;
  }
}
</style>
