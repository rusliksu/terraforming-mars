<template>
  <SynergyTooltip :enabled="true" :hasBadge="true" popupClass="tag-buffs-popup" class="tag-buffs-toggle trade-fleet"
    :interactiveLabel="marker ? $t('Trade Fleet') : undefined" :detail="cards[current]?.name" @close="selected = undefined">
    <slot></slot>
    <span v-if="marker" class="fleet-marker" :class="'fleet-' + marker.kind" aria-hidden="true">
      <svg v-if="marker.kind === 'blocked'" viewBox="0 0 16 16" fill="currentColor">
        <path d="M4 7V5a4 4 0 0 1 8 0v2h-2V5a2 2 0 0 0-4 0v2Z" />
        <path fill-rule="evenodd" d="M2 6h12v9H2Zm5 3v3h2V9Z" />
      </svg>
      <svg v-else-if="marker.kind === 'next'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 3.5V8l3 2" stroke-linecap="round" />
      </svg>
      <img v-else-if="marker.kind === 'floater'" src="/assets/resources/floater.png" alt="">
      <svg v-else-if="marker.kind === 'alternative'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M1 5h13l-3.5-3.5M15 11H2l3.5 3.5" stroke-linejoin="round" />
      </svg>
      <template v-else>{{ marker.text }}</template>
    </span>
    <template #popup="{contentWidth}">
      <FleetCardPreview v-if="cards.length" :cards="cards" :index="current" :showPoints="fleet.showPoints" :style="{zoom: Math.min(1, contentWidth / 280)}"
        @select="cardIndex = $event" @back="back" />
      <section v-show="!cards.length" class="fleet-details" :style="{zoom: Math.min(1, contentWidth / 268)}">
        <div class="fleet-usage">
          <div class="fleet-totals">
            <span :class="{'fleet-blocked': fleet.blockedBy}">
              {{ $t(fleet.blockedBy ? 'Fleets blocked' : 'Fleets available') }}<strong>{{ fleet.unspent }}</strong>
            </span>
            <span>{{ $t('In flight') }}<strong>{{ fleet.inFlight }}</strong></span>
          </div>
          <div v-if="fleet.destinations.length" class="fleet-destinations">
            <span v-for="(destination, index) in fleet.destinations" :key="index">
              <img src="/assets/tiles/fleet.svg" alt="">{{ $t(destination) }}
            </span>
          </div>
        </div>
        <div class="fleet-fees">
          <b>{{ $t('Trade cost') }}</b>
          <div>
            <template v-for="(fee, index) in fees" :key="fee.resource">
              <span v-if="index" class="fleet-or" aria-hidden="true">/</span>
              <span>
                <strong>{{ fee.amount }}</strong>
                <img :src="'/assets/resources/' + icons[fee.resource].file" :alt="$t(icons[fee.resource].label)">
              </span>
            </template>
          </div>
        </div>
        <button v-if="fleet.blockedBy" type="button" class="fleet-alert fleet-blocked" @click="inspect(fleet.blockedBy, $event)">
          <b>{{ $t(fleet.blockedBy) }}</b>
          <span>{{ $t('Trading is blocked until the end of this generation.') }}</span>
        </button>
        <button v-if="fleet.huanNextGeneration" type="button" class="fleet-alert fleet-next" @click="inspect(CardName.HUAN, $event)">
          <b>{{ $t(CardName.HUAN) }}</b>
          <span>{{ $t('Trading will be blocked next generation.') }}</span>
        </button>
        <button v-for="action in fleet.actions" :key="action.card.name" type="button" class="fleet-alternative"
          :class="{'fleet-ready': action.ready}" @click="inspect(action.card.name, $event)">
          <span v-if="action.icon" class="fleet-resource">
            <img :src="'/assets/resources/' + action.icon" alt="">
            <strong v-if="action.count !== undefined">{{ action.count }}</strong>
          </span>
          <span>
            <b v-if="action.card.name !== CardName.COLLEGIUM_COPERNICUS || !action.ready">{{ $t(action.card.name) }}</b>
            <span v-if="action.status" class="fleet-status">{{ $t(typeof action.status === 'string' ? action.status : {...action.status}) }}</span>
            <small v-if="action.otherAction">{{ action.ready ? $t('or') + ' ' : '' }}{{ $t(action.otherAction) }}</small>
          </span>
        </button>
        <button v-for="effect in fleet.effects" :key="effect.source + effect.kind" type="button" class="fleet-effect" @click="inspect(effect.source, $event)">
          <span>
            {{ $t(effect.source) }}
            <small>{{ $t(labels[effect.kind]) }}</small>
          </span>
          <strong :class="'fleet-' + effect.kind">{{ format(effect.kind, effect.amount) }}</strong>
        </button>
      </section>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed, nextTick, ref} from 'vue';
import FleetCardPreview from '@/client/components/overview/FleetCardPreview.vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import {TradeFleetDetails} from '@/client/components/overview/playerTagDetails';
import {CardName} from '@/common/cards/CardName';
import {ENERGY_TRADE_COST, MC_TRADE_COST, TITANIUM_TRADE_COST} from '@/common/constants';

const props = defineProps<{fleet: TradeFleetDetails}>();
type Kind = TradeFleetDetails['effects'][number]['kind'];
const labels: Record<Kind, string> = {
  discount: 'Trade discount',
  cashDiscount: 'When paying in M€',
  track: 'Colony track before trading',
  income: 'After trading',
};
const icons = {
  energy: {file: 'power.png', label: 'Energy'},
  titanium: {file: 'titanium.png', label: 'Titanium'},
  megacredits: {file: 'megacredit.png', label: 'Megacredits'},
};
const selected = ref<CardName>();
const cardIndex = ref(0);
let sourceButton: HTMLElement | undefined;
const cards = computed(() => {
  const name = selected.value;
  if (!name) {
    return [];
  }
  const action = props.fleet.actions?.find((item) => item.card.name === name);
  return action ? [action.card, ...(action.floaterTargets ?? [])] : [{name}];
});
const current = computed(() => cardIndex.value < cards.value.length ? cardIndex.value : 0);

function inspect(name: CardName, event: MouseEvent) {
  sourceButton = event.currentTarget as HTMLElement;
  cardIndex.value = 0;
  selected.value = name;
}

async function back() {
  selected.value = undefined;
  await nextTick();
  sourceButton?.focus({preventScroll: true});
}

function format(kind: Kind, amount: number, compact = false): string {
  const sign = kind === 'track' ? '↑' : kind === 'income' ? '+' : '−';
  const currency = !compact && (kind === 'cashDiscount' || kind === 'income') ? ' M€' : '';
  return sign + amount + currency;
}

function effectTotal(kind: Kind) {
  return props.fleet.effects.reduce((total, effect) => total + (effect.kind === kind ? effect.amount : 0), 0);
}

const fees = computed(() => {
  // Only the owner receives payment options. Other players see the same tariffs from public discounts.
  const discount = effectTotal('discount');
  const cost = (resource: keyof typeof icons, base: number) => ({
    resource,
    amount: props.fleet.payments?.find((payment) => payment.resource === resource)?.amount ?? Math.max(0, base - discount),
  });
  return [
    cost('megacredits', MC_TRADE_COST - effectTotal('cashDiscount')),
    cost('energy', ENERGY_TRADE_COST),
    cost('titanium', TITANIUM_TRADE_COST),
  ];
});

const marker = computed(() => {
  const {blockedBy, huanNextGeneration, actions} = props.fleet;
  if (blockedBy || huanNextGeneration) {
    return {kind: blockedBy ? 'blocked' : 'next'};
  }
  // Lead with the discount that applies to all payment types.
  for (const kind of ['discount', 'cashDiscount', 'track', 'income'] as const) {
    const amount = effectTotal(kind);
    if (amount > 0) {
      return {kind, text: format(kind, amount, true)};
    }
  }
  if (!actions?.length) {
    return undefined;
  }
  if (actions.some((action) => action.card.name === CardName.TITAN_FLOATING_LAUNCHPAD && (action.ready || action.otherAction))) {
    return {kind: 'floater'};
  }
  return actions.some((action) => action.ready) ? {kind: 'alternative'} : {kind: 'inactive', text: '−'};
});
</script>

<style scoped lang="less">
.trade-fleet :deep(.tag-count-display) {
  font-size: 19px;
  line-height: 26px;
  white-space: nowrap;
}

.trade-fleet :deep(.players-table-counter) {
  font-size: 15px;
  white-space: nowrap;
}

.fleet-marker {
  position: absolute;
  z-index: 12;
  top: -6px;
  right: -3px;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-width: 18px;
  height: 18px;
  padding: 0 3px;
  border-radius: 6px;
  box-shadow: 0 1px 3px #000b;
  color: #09281c;
  background: #89edc4;
  font: bold 14px / 1 Ubuntu, sans-serif;
  text-shadow: none;
  pointer-events: none;

  &.fleet-income, &.fleet-cashDiscount, &.fleet-next {
    color: #382407;
    background: #ffd471;
  }
  &.fleet-track {color: #092b48; background: #95d6ff;}
  &.fleet-inactive {background: #526074; color: white; border-radius: 50%;}
  &.fleet-floater {
    padding: 0;
    background: transparent;
    img {width: 19px; height: 19px;}
  }
  &.fleet-blocked {color: white; background: #ca353e; border: 1px solid #ffc8bf;}
  &.fleet-next, &.fleet-blocked {padding: 0; border-radius: 50%;}
  svg {width: 14px; height: 14px;}
}

.fleet-details {
  box-sizing: border-box;
  width: 268px;
  display: grid;
  font: 500 14px / 1.25 Ubuntu, sans-serif;
  color: #eef0f5;
  text-shadow: none;
  white-space: normal;
  overflow-wrap: anywhere;

  b {display: block; font-size: 16px;}
  > * {padding: 10px 13px;}
  button {
    position: relative;
    box-sizing: border-box;
    min-width: 0;
    min-height: 44px;
    padding-right: 28px;
    border: none;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: pointer;
    font: inherit;

    &:hover, &:focus-visible {background: #253244;}
    &:focus-visible {outline: 2px solid #95d6ff; outline-offset: -2px;}

    &::after {
      content: '';
      position: absolute;
      top: calc(50% - 4px);
      right: 12px;
      width: 7px;
      height: 7px;
      border-top: 2px solid #9aadc6;
      border-right: 2px solid #9aadc6;
      transform: rotate(45deg);
    }
  }
  > * + button, > * + .fleet-fees {border-top: 1px solid #394353;}
}

.fleet-totals, .fleet-destinations {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: #c8dcf3;

  span {display: inline-flex; align-items: center; gap: 6px;}
}

.fleet-totals {
  justify-content: space-between;
  strong {font-size: 20px; color: #eef0f5;}
  span:first-child strong {color: #89edc4;}
  span.fleet-blocked strong {color: #ff9a94;}
}

.fleet-destinations {
  margin-top: 6px;
  font-size: 13px;
  img {width: 18px; height: 16px;}
}

.fleet-alert {
  b {margin-bottom: 4px;}
  &.fleet-blocked b {color: #ff9a94;}
  &.fleet-next b {color: #ffd471;}
}

.fleet-fees {
  div, span {display: flex; align-items: center;}
  div {margin-top: 9px; justify-content: space-between; flex-wrap: wrap;}
  span {gap: 4px; font-size: 20px;}
  .fleet-or {color: #8998ad; font-size: 16px;}
  img {width: 23px; height: 23px;}
}

.fleet-details .fleet-alternative {
  display: flex;
  align-items: center;
  gap: 10px;

  b {font-size: 14px;}
  small, .fleet-status {display: block; margin-top: 3px; font-size: 13px;}
  small {color: #a7d9ff;}
  .fleet-status {color: #b7c3d6;}
  &.fleet-ready .fleet-status {color: #89edc4;}
}

.fleet-resource {
  position: relative;
  flex: none;

  img {display: block; width: 26px; height: 26px;}
  strong {
    position: absolute;
    bottom: -5px;
    right: -5px;
    min-width: 14px;
    background: #101621;
    text-align: center;
    border: 1px solid #7e8ba0;
    border-radius: 6px;
    font-size: 12px;
  }
}

.fleet-effect {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #c8dcf3;

  small {display: block; font-size: 12px; color: #b7c3d6; margin-top: 3px;}
  strong {flex: none; font-size: 16px; color: #89edc4;}
  .fleet-track {color: #95d6ff;}
  .fleet-cashDiscount, .fleet-income {color: #ffd471;}
}
</style>
