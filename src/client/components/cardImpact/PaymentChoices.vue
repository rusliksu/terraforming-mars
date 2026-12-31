<template>
  <div class="payment-choices">
    <strong>{{ $t('Options outside the balance') }}</strong>
    <div v-for="(choice, index) in choices" :key="index" class="payment-choice" :data-conditional="choice.conditional">
      <div class="payment-choice-heading">
        {{ $t(choice.source) }}<b v-if="choice.count"> × {{ choice.count }}</b>
      </div>
      <div class="payment-outcomes">
        <template v-for="(option, i) in choice.outcomes" :key="i">
          <span v-if="i && !choice.conditional" class="payment-choice-or">{{ $t('or') }}</span>
          <div class="payment-outcome">
            <span v-if="option.label">{{ $t(option.label) }}</span>
            <small v-if="option.description">{{ $t(option.description) }}</small>
            <span v-for="(item, j) in option.amounts" :key="j" class="payment-option-amount">
              <small v-if="item.source && item.source !== choice.source &&
                (item.source !== 'Placement bonus' || (choice.source !== 'Tile placement' && choice.source !== 'Moon placement' &&
                  option.amounts[j - 1]?.source !== item.source))">
                <span v-if="j && !choice.conditional" aria-hidden="true">→ </span>{{ $t(item.source) }}
              </small>
              <span v-if="item.resource === 'payment'">
                {{ $t('Pay separately') }} <span v-if="item.upTo">{{ $t('up to') }}</span> {{ item.amount }} M€
              </span>
              <span v-else class="log-effect" :class="{'log-effect--production': item.production, 'log-effect--loss': item.amount < 0}">
                <span v-if="item.production" class="card-impact-hidden">{{ $t('Production') }}</span>
                <span v-if="item.upTo" class="payment-limit">{{ $t('up to') }}</span>
                <b>{{ item.upTo && item.amount > 0 ? item.amount : signed(item.amount) }}</b>
                <span v-if="item.resource === 'vp'">{{ $t('VP') }}</span>
                <span v-else-if="item.resource === 'any'">{{ $t('any standard resource') }}</span>
                <span v-else-if="item.resource === 'corruption'">{{ $t('Corruption') }}</span>
                <i v-else :class="impactIconClass(item.resource)" role="img"
                  :aria-label="$t(resourceName(item.resource))" :title="$t(resourceName(item.resource))"></i>
              </span>
            </span>
            <span v-if="!option.amounts.length && !option.label">—</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {impactIconClass} from '@/client/components/cardImpact/cardImpactIcons';
import {SpendableResource} from '@/common/inputs/Spendable';
import {CardImpactResource} from '@/common/models/CardImpact';
import {ProjectChoice} from '@/common/models/CardModel';

const props = defineProps<{
  choices: ReadonlyArray<ProjectChoice>;
  descriptions: Record<SpendableResource, string>;
}>();

const signed = (amount: number) => (amount < 0 ? '−' : '+') + Math.abs(amount);

function resourceName(resource: CardImpactResource) {
  if (resource === 'ocean') {
    return 'Ocean';
  }
  if (resource === 'cards') {
    return 'Cards';
  }
  if (resource === 'tr') {
    return 'Terraform Rating';
  }
  return props.descriptions[resource as SpendableResource] ?? resource;
}
</script>

<style scoped lang="less">
.payment-choices {
  grid-column: 1 / -1;
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: 7px;
  padding-top: 6px;
  border-top: 1px solid #434c5f;
  overflow-wrap: anywhere;
  strong {color: #ffc56c; font-size: 13px;}
}

.payment-choice {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}
.payment-choice-heading {color: #c1e0ff;}
.payment-choice-heading b {white-space: nowrap;}
.payment-outcomes, .payment-outcome, .payment-option-amount {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 7px;
}

.payment-outcome {
  padding: 3px 6px;
  border-radius: 4px;
  background: #333c4b;
}

.payment-choice-or, .payment-option-amount small, .payment-limit {
  font-size: 13px;
  color: #d3dae7;
}

.payment-option-amount {
  gap: 3px;
  .log-effect {white-space: nowrap;}
  .log-effect:not(.log-effect--loss, .log-effect--production) b {color: #9ce9bd;}
  .log-effect-icon {width: 18px; height: 18px;}
}

@container (max-width: 430px) {
  .payment-choice-heading {width: 100%;}
}
</style>
