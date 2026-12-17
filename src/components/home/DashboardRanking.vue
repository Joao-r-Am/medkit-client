<template>
  <section class="mk-home-card mk-surface" :aria-labelledby="titleId">
    <h2 :id="titleId" class="mk-home-card__title">{{ title }}</h2>

    <div v-if="loading" class="mk-dash-rank__list">
      <q-skeleton v-for="n in 4" :key="n" type="rect" height="32px" />
    </div>
    <div v-else-if="items.length === 0" class="mk-home-empty">
      <q-icon :name="emptyIcon" size="36px" />
      <p>{{ emptyText }}</p>
    </div>
    <ul v-else class="mk-dash-rank__list">
      <li v-for="item in items" :key="item.id" class="mk-dash-rank__item">
        <div class="mk-dash-rank__row">
          <span class="mk-dash-rank__name" :title="item.name">{{
            item.name
          }}</span>
          <span
            v-if="item.kind"
            class="mk-dash-rank__tag"
            :class="`mk-dash-rank__tag--${item.kind === 'Exame' ? 'exam' : 'procedure'}`"
          >
            {{ item.kind }}
          </span>
          <strong class="mk-num">{{ formatNumber(item.count) }}</strong>
        </div>
        <div
          class="mk-dash-rank__track"
          role="meter"
          :aria-label="item.name"
          aria-valuemin="0"
          :aria-valuemax="max"
          :aria-valuenow="item.count"
        >
          <span
            class="mk-dash-rank__bar"
            :class="{ 'mk-dash-rank__bar--exam': item.kind === 'Exame' }"
            :style="{ width: `${(item.count / max) * 100}%` }"
          />
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { formatNumber, type RankingItem } from "@/utils/dashboard";

defineOptions({ name: "DashboardRanking" });

const props = defineProps<{
  title: string;
  items: RankingItem[];
  loading: boolean;
  emptyText: string;
  emptyIcon: string;
}>();

const titleId = useId();

const max = computed(() => Math.max(1, ...props.items.map(item => item.count)));
</script>

<style scoped lang="scss">
@use "./home-card";

.mk-dash-rank__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mk-dash-rank__item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mk-dash-rank__row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;

  strong {
    min-width: 30px;
    text-align: right;
    font-weight: 700;
    color: var(--mk-ink);
  }
}

.mk-dash-rank__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  color: var(--mk-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mk-dash-rank__tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;

  &--exam {
    background: #eaf0f4;
    color: #2a5570;
  }

  &--procedure {
    background: var(--mk-sage-soft);
    color: #2e4f38;
  }
}

.mk-dash-rank__track {
  height: 10px;
  border-radius: 999px;
  background: var(--mk-sand);
}

.mk-dash-rank__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--mk-sage);

  &--exam {
    background: #2370b0;
  }
}
</style>
