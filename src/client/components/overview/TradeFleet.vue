<template>
  <SynergyTooltip :enabled="true" :hasBadge="true" popupClass="tag-buffs-popup" class="tag-buffs-toggle">
    <slot></slot>
    <span class="fleet-marker" :class="'fleet-' + marker.kind" aria-hidden="true">
      <svg v-if="marker.kind === 'blocked'" viewBox="0 0 16 16" fill="currentColor">
        <path d="M4 7V5a4 4 0 0 1 8 0v2h-2V5a2 2 0 0 0-4 0v2Z" />
        <path fill-rule="evenodd" d="M2 6h12v9H2Zm5 3v3h2V9Z" />
      </svg>
      <svg v-else-if="marker.kind === 'next'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 3.5V8l3 2" stroke-linecap="round" />
      </svg>
      <svg v-else-if="marker.kind === 'alternative'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M1 5h13l-3.5-3.5M15 11H2l3.5 3.5" stroke-linejoin="round" />
      </svg>
      <template v-else>{{ marker.text }}</template>
    </span>
    <template #popup>
      <section class="fleet-details">
        <div v-if="fleet.blockedBy" class="fleet-alert fleet-blocked">
          <b>{{ $t(fleet.blockedBy) }}</b>
          <span>{{ $t('Trading is blocked until the end of this generation.') }}</span>
        </div>
        <div v-if="fleet.huanNextGeneration" class="fleet-alert fleet-next">
          <b>{{ $t(CardName.HUAN) }}</b>
          <span>{{ $t('Trading will be blocked next generation.') }}</span>
        </div>
        <div v-if="fees.length" class="fleet-fees">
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
        <b v-else-if="!fleet.blockedBy && !fleet.huanNextGeneration">{{ $t('Trade Fleet') }}</b>
        <div v-for="payment in fleet.alternativePayments" :key="payment.source" class="fleet-alternative">
          <img v-if="paymentIcons[payment.source]" :src="'/assets/resources/' + paymentIcons[payment.source]" alt="">
          <span>{{ $t(typeof payment.title === 'string' ? payment.title : {...payment.title}) }}</span>
        </div>
        <div v-for="effect in fleet.effects" :key="effect.source + effect.kind" class="fleet-effect">
          <div>
            {{ $t(effect.source) }}
            <small>{{ $t(labels[effect.kind]) }}</small>
          </div>
          <strong :class="'fleet-' + effect.kind">{{ format(effect.kind, effect.amount) }}</strong>
        </div>
      </section>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import {TradeFleetDetails} from '@/client/components/overview/playerTagDetails';
import {CardName} from '@/common/cards/CardName';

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
const paymentIcons: Partial<Record<CardName, string>> = {
  [CardName.DELTA_WORKS]: 'steel.png',
  [CardName.COLLEGIUM_COPERNICUS]: 'data.png',
  [CardName.TITAN_FLOATING_LAUNCHPAD]: 'floater.png',
  [CardName.HECATE_SPEDITIONS]: 'supply-chain.png',
};

function format(kind: Kind, amount: number, compact = false): string {
  const sign = kind === 'track' ? '↑' : kind === 'income' ? '+' : '−';
  const currency = !compact && (kind === 'cashDiscount' || kind === 'income') ? ' M€' : '';
  return sign + amount + currency;
}

const fees = computed(() => {
  const {blockedBy, effects, payments, alternativePayments} = props.fleet;
  if (blockedBy || !payments || (!effects.length && !alternativePayments?.length)) {
    return [];
  }
  return [...payments].sort((a, b) => Number(b.resource === 'megacredits') - Number(a.resource === 'megacredits'));
});

const marker = computed(() => {
  const {blockedBy, huanNextGeneration, effects} = props.fleet;
  if (blockedBy || huanNextGeneration) {
    return {kind: blockedBy ? 'blocked' : 'next'};
  }
  // Lead with the discount that applies to all payment types.
  for (const kind of ['discount', 'cashDiscount', 'track', 'income'] as const) {
    const amount = effects.reduce((total, effect) => total + (effect.kind === kind ? effect.amount : 0), 0);
    if (amount > 0) {
      return {kind, text: format(kind, amount, true)};
    }
  }
  return {kind: 'alternative'};
});
</script>

<style scoped lang="less">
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
  &.fleet-blocked {color: white; background: #ca353e; border: 1px solid #ffc8bf;}
  &.fleet-next, &.fleet-blocked {padding: 0; border-radius: 50%;}
  svg {width: 14px; height: 14px;}
}

.fleet-details {
  box-sizing: border-box;
  width: min(244px, calc(100vw - 24px));
  max-width: 100%;
  padding: 11px 13px;
  display: grid;
  gap: 10px;
  font: 500 14px / 1.25 Ubuntu, sans-serif;
  color: #eef0f5;
  text-shadow: none;
  white-space: normal;
  overflow-wrap: anywhere;

  b {display: block; font-size: 16px;}
  > * + * {border-top: 1px solid #394353; padding-top: 9px;}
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
  gap: 9px;
  color: #89edc4;
  img {width: 23px; height: 23px;}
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
