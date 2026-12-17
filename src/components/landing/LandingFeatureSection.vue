<template>
  <section
    :id="section.id"
    class="mk-feature-section"
    :class="`mk-feature-section--${section.tone}`"
    :aria-labelledby="`${section.id}-title`"
  >
    <div class="mk-feature-section__inner">
      <header class="mk-feature-section__head">
        <span class="mk-eyebrow">{{ section.eyebrow }}</span>
        <h2
          :id="`${section.id}-title`"
          class="mk-feature-section__title mk-serif"
        >
          {{ section.title }}
        </h2>
        <p class="mk-feature-section__lead">{{ section.lead }}</p>
        <q-btn
          v-if="section.cta"
          color="primary"
          label="Começar agora"
          class="mk-feature-section__cta"
          :to="{ path: '/login', query: { tab: 'create' } }"
        />
      </header>

      <ul class="mk-feature-section__grid">
        <li
          v-for="feature in section.features"
          :key="feature.title"
          class="mk-feature-card"
          :class="{ 'mk-feature-card--soon': feature.soon }"
          data-test="landing-feature"
        >
          <span class="mk-feature-card__icon">
            <q-icon :name="feature.icon" size="22px" />
          </span>
          <span class="mk-feature-card__title">
            {{ feature.title }}
            <SoonBadge
              v-if="feature.soon"
              label="Em desenvolvimento"
              hint="Ainda não está disponível no sistema."
            />
          </span>
          <span class="mk-feature-card__text">{{ feature.description }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import SoonBadge from "@/components/ui/SoonBadge.vue";
import type { LandingSection } from "./landing-content";

defineOptions({ name: "LandingFeatureSection" });

defineProps<{ section: LandingSection }>();
</script>

<style scoped lang="scss">
.mk-feature-section {
  scroll-margin-top: 72px;

  &--ivory {
    background: var(--mk-ivory);
  }

  &--sand {
    background: var(--mk-sand);
  }

  &--shell {
    background: var(--mk-shell);

    .mk-feature-section__title {
      color: #fbf6ec;
    }

    .mk-feature-section__lead {
      color: var(--mk-shell-text);
    }

    .mk-eyebrow {
      color: var(--mk-amber-dot);
    }

    .mk-feature-card {
      background: var(--mk-shell-active);
      border-color: #3d3027;
    }

    .mk-feature-card__title {
      color: #fbf6ec;
    }

    .mk-feature-card__text {
      color: var(--mk-shell-text);
    }

    .mk-feature-card__icon {
      background: #43352a;
      color: var(--mk-amber-dot);
    }
  }
}

.mk-feature-section__inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 80px 28px;
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.4fr);
  gap: 48px;
  align-items: start;
}

.mk-feature-section__head {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mk-feature-section__title {
  margin: 0;
  font-size: 40px;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-feature-section__lead {
  margin: 0;
  font-size: 17px;
  line-height: 1.6;
  color: var(--mk-graphite);
}

.mk-feature-section__cta {
  align-self: flex-start;
  margin-top: 6px;
}

.mk-feature-section__grid {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(250px, 100%), 1fr));
  gap: 16px;
}

.mk-feature-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px;
  border-radius: 18px;
  background: #fff;
  border: 1px solid #ede3d2;
}

.mk-feature-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--mk-sage-soft);
  color: var(--mk-sage);
}

.mk-feature-card--soon .mk-feature-card__icon {
  background: var(--mk-amber-soft);
  color: var(--mk-amber);
}

.mk-feature-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-feature-card__text {
  font-size: 14px;
  line-height: 1.55;
  color: var(--mk-graphite);
}

@media (max-width: 899px) {
  .mk-feature-section__inner {
    grid-template-columns: 1fr;
    padding: 56px 18px;
    gap: 28px;
  }

  .mk-feature-section__title {
    font-size: 30px;
  }
}
</style>
