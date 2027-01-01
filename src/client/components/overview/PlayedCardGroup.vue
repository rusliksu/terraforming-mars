<template>
  <SynergyTooltip :enabled="cards.length > 0" hasBadge popupClass="played-group-popup"
    :interactiveLabel="cards.length ? $t(label) + ' · ' + cards.length : undefined"
    :detail="cards[current]?.name" @close="selected = undefined">
    {{ rules ? '∞' : cards.length }}
    <template #popup="{contentWidth}">
      <CardPreviewPager v-if="current >= 0" :cards="cards" :index="current" backLabel="Back to list"
        :style="{zoom: Math.min(1, contentWidth / 280)}" @select="select" @back="back">
        {{ $t(label) }}
      </CardPreviewPager>
      <section v-show="current < 0" class="played-group-list">
        <header>
          <span class="played-group-count" :class="'played-card-' + type">{{ cards.length }}</span>
          {{ $t(label) }}
        </header>
        <button v-for="(card, index) in cards" :key="card.name + index" type="button" class="played-group-row" @click="select(index, $event)">
          <span>{{ $t(card.name) }}<small v-for="rule in rules?.[index]" :key="rule">{{ $t(rule) }}</small></span>
          <span class="played-group-tags" aria-hidden="true">
            <span v-for="(tag, i) in displayCardTags(card)" :key="i" class="tag-count" :class="'tag-' + tag"></span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </section>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed, nextTick, ref} from 'vue';
import {CardName} from '@/common/cards/CardName';
import {CardModel} from '@/common/models/CardModel';
import {displayCardTags} from '@/client/cards/CardModelMetadata';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import CardPreviewPager from '@/client/components/overview/CardPreviewPager.vue';

const props = defineProps<{
  cards: ReadonlyArray<CardModel>;
  type: string;
  label: string;
  rules?: Array<Array<string>>;
}>();

const selected = ref<CardName>();
const current = computed(() => selected.value ? props.cards.findIndex((card) => card.name === selected.value) : -1);
let source: HTMLElement | undefined;

function select(index: number, event?: MouseEvent) {
  if (event?.currentTarget instanceof HTMLElement) {
    source = event.currentTarget;
  }
  selected.value = props.cards[index]?.name;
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

  small {
    display: block;
    margin-top: 4px;
    color: #c4d2e3;
    font: 13px / 1.35 Ubuntu, sans-serif;
  }

  > span:last-child {color: #acbdd3; font-size: 19px; line-height: 1;}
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
