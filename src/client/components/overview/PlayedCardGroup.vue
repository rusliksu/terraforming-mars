<template>
  <SynergyTooltip :enabled="visibleCards.length > 0" hasBadge popupClass="played-group-popup"
    :interactiveLabel="visibleCards.length ? $t(label) + ' · ' + cards.length : undefined"
    :detail="visibleCards[current]?.name" @close="close">
    {{ cards.length }}
    <template #popup="{contentWidth}">
      <CardPreviewPager v-if="current >= 0" :cards="visibleCards" :index="current" backLabel="Back to list"
        :style="{zoom: Math.min(1, contentWidth / 280)}" @select="select" @back="back">
        {{ $t(showEffects ? 'Ongoing effects' : label) }}
      </CardPreviewPager>
      <section v-show="current < 0" class="played-group-list">
        <header>
          <span class="played-group-count" :class="'played-card-' + type">{{ visibleCards.length }}</span>
          {{ $t(showEffects ? 'Ongoing effects' : label) }}
          <button v-if="effects?.length && cards.length" type="button" class="played-switch" :aria-pressed="showEffects"
            @click="effectsOnly = !effectsOnly">{{ $t(showEffects ? 'Active cards' : 'Ongoing effects') }}</button>
        </header>
        <button v-for="(card, index) in visibleCards" :key="card.name + index" type="button" class="played-group-row" @click="select(index, $event)">
          <span>{{ $t(card.name) }}</span>
          <span class="played-group-tags" aria-hidden="true">
            <span v-for="(tag, i) in displayCardTags(card)" :key="i" class="tag-count" :class="'tag-' + tag"></span>
          </span>
          <span class="played-arrow" aria-hidden="true">›</span>
          <div v-if="byName.has(card.name)" class="played-rules card-synergy" :aria-label="byName.get(card.name)?.rules.map((rule) => $t(rule)).join(' ')" role="img">
            <div v-for="(line, i) in byName.get(card.name)?.lines" :key="i" class="played-rule" aria-hidden="true">
              <CardRowData :rowData="line.items" />
              <span v-if="line.shield" class="shield-icon"></span>
            </div>
          </div>
        </button>
      </section>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed, nextTick, ref} from 'vue';
import {CardName} from '@/common/cards/CardName';
import {CardModel} from '@/common/models/CardModel';
import CardRowData from '@/client/components/card/CardRowData.vue';
import {EffectLine} from './ongoingEffects';
import {displayCardTags} from '@/client/cards/CardModelMetadata';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import CardPreviewPager from '@/client/components/overview/CardPreviewPager.vue';

const props = defineProps<{
  cards: ReadonlyArray<CardModel>;
  type: string;
  label: string;
  effects?: Array<{card: CardModel; rules: Array<string>; lines: Array<EffectLine>}>;
}>();

const effectsOnly = ref(false);
const showEffects = computed(() => Boolean(props.effects?.length && (effectsOnly.value || !props.cards.length)));
const visibleCards = computed(() => showEffects.value && props.effects ? props.effects.map((entry) => entry.card) : props.cards);
const byName = computed(() => new Map(props.effects?.map((entry) => [entry.card.name, entry])));
const selected = ref<CardName>();

function close() {
  selected.value = undefined;
  effectsOnly.value = false;
}

const current = computed(() => selected.value ? visibleCards.value.findIndex((card) => card.name === selected.value) : -1);
let source: HTMLElement | undefined;

function select(index: number, event?: MouseEvent) {
  if (event?.currentTarget instanceof HTMLElement) {
    source = event.currentTarget;
  }
  selected.value = visibleCards.value[index]?.name;
}

async function back() {
  selected.value = undefined;
  await nextTick();
  source?.focus({preventScroll: true});
}
</script>

<style scoped lang="less">
.played-group-list {
  width: 292px;
  max-width: 100%;
  color: #eef0f5;
  font: 14px / 1.25 Ubuntu, sans-serif;
  text-shadow: none;

  header {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 12px;
    background: #212a37;
    color: #bfdefa;
    font-weight: bold;
  }
}

.played-switch {
  margin-left: auto;
  background: #193958;
  border: 1px solid #588ab7;
  border-radius: 4px;
  padding: 5px 7px;
  color: #d7ecff;
  font: 13px Ubuntu, sans-serif;
  cursor: pointer;
}

.played-rules {
  grid-column: 1 / -1;
  justify-self: center;
  min-width: 0;
  max-width: 100%;
  text-align: center;
  zoom: 0.83;

  .played-rule, :deep(.card-row) {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 3px;
  }

  .played-rule + .played-rule {margin-top: 5px;}
  .shield-icon {position: static;}
  :deep(.card-item-container) {margin: 0;}
  :deep(.card-minus), :deep(.card-plus) {filter: invert(1);}
  :deep(.card-colon) {color: #c5d5e8;}
  :deep([class*="card-text-size--"]) {color: inherit;}
}

.played-group-count {
  min-width: 21px;
  border-radius: 3px;
  text-align: center;
  font: 15px / 24px Prototype, sans-serif;
  color: #fff;
}

.played-group-row {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) auto 8px;
  width: 100%;
  gap: 9px;
  border: none;
  border-top: 1px solid #303948;
  padding: 7px 12px;
  min-height: 36px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
  cursor: pointer;

  .played-arrow {color: #acbdd3; font-size: 19px; line-height: 1;}
  &:hover, &:focus-visible {background: #2c394d;}
  &:focus-visible {outline: 2px solid #95d6ff; outline-offset: -2px;}
}

.played-group-tags {
  display: flex;
  gap: 2px;

  .tag-count {
    width: 17px;
    height: 17px;
    margin: 0;
    background-size: 19px;
  }
}

@media (pointer: coarse) {
  .played-group-row {min-height: 44px;}
}
</style>
