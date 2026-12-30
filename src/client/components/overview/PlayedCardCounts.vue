<template>
  <div class="played-card-summary" :class="{'played-card-summary--compact': compact}" role="group" :aria-label="$t('Played Cards')">
    <PlayedCardGroup v-for="group in colors" :key="group.type" v-bind="group" class="played-card-tile"
      :class="['played-card-' + group.type, {'played-card-tile--wide': group.cards.length >= 100}]" :data-test="'played-' + group.type" />
    <SynergyTooltip v-if="!compact" enabled hasBadge anchorToParent class="played-cards-count" :class="{'played-cards-count--wide': cards.length >= 100}"
      :aria-label="$t('Played Cards') + ' ' + cards.length" popupClass="played-card-popup">
      {{ cards.length }}
      <template #popup>
        <div class="played-card-breakdown">
          <strong>{{ $t('Played Cards') }}</strong>
          <div v-for="group in colors" :key="group.type" class="played-card-line">
            <span class="played-card-swatch" :class="'played-card-' + group.type"></span>
            {{ $t(group.label) }} <b>{{ group.cards.length }}</b>
          </div>
          <div v-for="group in extras" :key="group.label" class="played-card-line">
            {{ $t(group.label) }} <b>{{ group.count }}</b>
          </div>
          <div class="played-card-line played-card-total">{{ $t('Total') }} <b>{{ cards.length }}</b></div>
          <small v-if="hasPreludes">{{ $t('Preludes are included in the blue and green counts.') }}</small>
        </div>
      </template>
    </SynergyTooltip>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {CardModel} from '@/common/models/CardModel';
import {CardType} from '@/common/cards/CardType';
import {getClientCard} from '@/client/cards/CustomCardAdapter';
import {getPlayedCardGroups} from '@/client/utils/CardUtils';
import PlayedCardGroup from '@/client/components/overview/PlayedCardGroup.vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';

const props = defineProps<{
  cards: ReadonlyArray<CardModel>;
  compact?: boolean;
}>();

const groups = computed(() => getPlayedCardGroups(props.cards));
const colors = computed(() => [
  {type: 'active', label: 'Active cards', cards: groups.value.active},
  {type: 'automated', label: 'Automated cards', cards: groups.value.automated},
  {type: 'event', label: 'Event cards', cards: groups.value.events},
]);
const extras = computed(() => [
  {label: 'Corporations', count: groups.value.corporations.length},
  {label: 'CEOs', count: groups.value.ceos.length},
  {label: 'Others', count: props.cards.length - Object.values(groups.value).reduce((sum, group) => sum + group.length, 0)},
].filter((group) => group.count > 0));
const hasPreludes = computed(() => props.cards.some((card) => getClientCard(card)?.type === CardType.PRELUDE));
</script>

<style scoped lang="less">
.played-card-summary {
  display: flex;
  align-items: center;
  gap: 3px;
  box-sizing: border-box;
  height: 36px;
  padding: 4px;
  border-radius: 5px;
  background: #0008;
  color: #fff;
  font: 14px / 1 Prototype, sans-serif;
  text-align: center;
  text-shadow: 0 1px 2px #000b;
}

:global(.played-card-active) {background: linear-gradient(#2785d2, #115398);}
:global(.played-card-automated) {background: linear-gradient(#26a34b, #0b672d);}
:global(.played-card-event) {background: linear-gradient(#e45239, #ad281f);}

.played-card-tile {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 26px;
  border-radius: 3px;
  box-shadow: inset 0 1px 0 #fff5, 0 1px 2px #0008;

  &[aria-expanded="true"] {outline: 1px solid #fff; outline-offset: 1px;}
  &--wide {font-size: 10px;}
}

.played-cards-count {
  flex: 1;
  font-size: 19px;

  &--wide {font-size: 14px;}
}

.played-card-summary--compact {
  height: 34px;
  padding: 0;
  gap: 2px;
  background: none;

  .played-card-tile {
    width: 16px;
    height: 23px;
    font-size: 12px;

    &--wide {font-size: 8px;}
  }
}

.played-card-breakdown {
  display: grid;
  gap: 7px;
  padding: 11px 13px;
  max-width: 266px;
  font: 14px / 1.2 Ubuntu, sans-serif;
  text-shadow: none;
  white-space: normal;
  text-align: left;

  strong {color: #b7dafb;}
  small {color: #c3cede;}
}

.played-card-line {
  display: flex;
  align-items: center;
  gap: 7px;

  b {margin-left: auto;}
}

.played-card-swatch {
  flex: none;
  width: 10px;
  height: 14px;
  border-radius: 2px;
}

.played-card-total {
  border-top: 1px solid #394353;
  padding-top: 7px;
}
</style>
