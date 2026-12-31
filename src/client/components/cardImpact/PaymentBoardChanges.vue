<template>
  <div v-if="items.length" class="payment-board">
    <strong>{{ $t('Player board') }}</strong>
    <div v-for="group in groups" :key="group.label" class="payment-board-row">
      <span class="board-heading">{{ $t(group.label) }}</span>
      <span v-for="(change, index) in group.items" :key="index" class="board-item" :data-test="'board-' + change.kind"
        :title="label(change)">
        <span v-if="change.source" class="board-source">{{ $t(change.source) }}</span>
        <span v-if="textLabel(change)" class="board-label">{{ $t(labels[change.kind]) }}</span>
        <span class="log-effect" :class="{'log-effect--production': change.kind === 'production', 'card-impact-vp': change.kind === 'cardVp'}">
          <span v-if="change.kind === 'protection'" class="shield-icon"></span>
          <i v-if="icon(change)" :class="icon(change)" role="img" :aria-label="label(change)"></i>
          <span v-if="change.before !== undefined" class="board-before">{{ change.before }} →</span>
          <b v-if="change.kind !== 'protection'" :class="{'board-down': change.amount < 0}">
            {{ value(change) }}
          </b>
        </span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {impactIconClass} from '@/client/components/cardImpact/cardImpactIcons';
import {PaymentBalance, floaterGain} from '@/client/components/PaymentBalance';
import {translateText} from '@/client/directives/i18n';
import {SpendableResource} from '@/common/inputs/Spendable';
import {ProjectBoardChange} from '@/common/models/CardModel';

const props = defineProps<{
  changes: ReadonlyArray<ProjectBoardChange>;
  balances: ReadonlyArray<PaymentBalance>;
  descriptions: Record<SpendableResource, string>;
}>();

type Kind = ProjectBoardChange['kind'];
const labels: Record<Kind, string> = {
  production: 'Production', tag: 'Tags', tr: 'Terraform Rating', cardVp: 'Card points', hand: 'Cards in hand',
  cities: 'Cities', colonies: 'Colonies', fleets: 'Trade Fleet', tradeDiscount: 'Trade discount', tradeOffset: 'Colony track before trading',
  influence: 'Influence', corruption: 'Corruption', underground: 'Excavation tokens',
  steelValue: 'Steel value', titaniumValue: 'Titanium value', token: 'Resources on cards',
  discount: 'Discount on future projects', protection: 'Protection',
  active: 'Active cards', automated: 'Automated cards', event: 'Event cards',
};
const special: Partial<Record<Kind, string>> = {
  cities: SpecialTags.CITY_COUNT, colonies: SpecialTags.COLONY_COUNT, fleets: SpecialTags.FLEET_COUNT,
  influence: SpecialTags.INFLUENCE, corruption: SpecialTags.CORRUPTION, underground: SpecialTags.UNDERGROUND_TOKEN_COUNT,
};

const items = computed(() => {
  const spent = props.balances.reduce((count, row) => count + (row.unit === 'floaters' || row.unit === 'anyFloaters' ? row.paid : 0), 0);
  return props.changes.map((item) => typeof item.afterPayment === 'object' ?
    {...item, amount: floaterGain(item.afterPayment, spent)} : item).filter((item) => item.amount);
});

const groups = computed(() => {
  const rows: Array<{label: string, items: Array<ProjectBoardChange>}> = [];
  function row(label: string, kinds: Array<Kind>) {
    const changes = items.value.filter(({kind}) => kinds.includes(kind));
    if (changes.length) {
      rows.push({label, items: changes});
    }
  }
  row('Production', ['production']);
  row('Counters', ['tr', 'hand', 'active', 'automated', 'event', 'cities', 'colonies', 'fleets', 'influence', 'corruption', 'underground', 'cardVp']);
  row('Tags', ['tag']);
  row('Resources on cards', ['token']);
  row('Bonuses', ['tradeDiscount', 'tradeOffset', 'steelValue', 'titaniumValue', 'discount']);
  row('Protection', ['protection']);
  return rows;
});

function label(item: ProjectBoardChange) {
  const resource = item.resource ? props.descriptions[item.resource as SpendableResource] ?? item.resource : item.tag;
  return [translateText(labels[item.kind]), resource && translateText(resource)].filter(Boolean).join(' · ');
}

function textLabel({kind}: ProjectBoardChange) {
  return ['cardVp', 'tradeDiscount', 'tradeOffset', 'steelValue', 'titaniumValue', 'discount'].includes(kind);
}

function icon(item: ProjectBoardChange): string | undefined {
  if (item.resource) {
    return impactIconClass(item.resource);
  }
  const tag = item.tag ?? special[item.kind];
  if (tag) {
    return 'card-impact-tag tag-' + tag;
  }
  if (item.kind === 'tr') {
    return impactIconClass('tr');
  }
  if (item.kind === 'hand') {
    return impactIconClass('cards');
  }
  if (item.kind === 'active' || item.kind === 'automated' || item.kind === 'event') {
    return 'board-card board-card-' + item.kind;
  }
  return undefined;
}

function value(item: ProjectBoardChange) {
  const amount = item.kind === 'discount' ? -item.amount : item.amount;
  const number = item.before !== undefined ? item.before + amount : (amount < 0 ? '−' : '+') + Math.abs(amount);
  if (item.kind === 'cardVp') {
    return number + ' ' + translateText('VP');
  }
  if (item.kind === 'discount' || item.kind === 'steelValue' || item.kind === 'titaniumValue') {
    return number + ' M€';
  }
  return number;
}
</script>

<style scoped lang="less">
.payment-board {
  grid-column: 1 / -1;
  display: grid;
  gap: 5px;
  padding-top: 6px;
  border-top: 1px solid #434c5f;
  overflow-wrap: anywhere;
  strong {color: #ffc56c; font-size: 13px;}

  .log-effect {white-space: nowrap; gap: 4px; border-radius: 4px;}
  .log-effect-icon {width: 18px; height: 18px;}
  .shield-icon {position: static; width: 16px; height: 18px;}
  .card-impact-tag.tag-city-count {
    width: 18px !important;
    height: 18px !important;
    background-size: contain !important;
    background-position: center;
  }
  .card-impact-tag.tag-colony-count, .card-impact-tag.tag-fleet-count {
    background-size: contain;
    background-position: center;
  }
}

.payment-board-row, .board-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
}

.board-item {gap: 5px;}
.board-heading {color: #c1e0ff;}
.board-label, .board-source {font-size: 13px;}
.board-before {color: #cbd1dd;}
.log-effect--production .board-before {color: #fff3e5;}
.board-down {color: #ffb19b;}
.log-effect--production .board-down {color: #fff;}
.board-card {
  width: 13px;
  height: 17px;
  border-radius: 3px;
  box-shadow: inset 0 1px 0 #fff5, 0 1px 2px #0008;
}
.board-card-active {background: linear-gradient(#2785d2, #115398);}
.board-card-automated {background: linear-gradient(#26a34b, #0b672d);}
.board-card-event {background: linear-gradient(#e45239, #ad281f);}
</style>
