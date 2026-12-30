<template>
  <div class="project-cost" data-test="project-cost-preview">
    <TagBuffs v-if="changes.length" class="project-cost-step" :buffs="discounts" label="Base cost" hasBadge>
      <span class="project-cost-label">{{ $t('Base cost') }}</span>
      <span class="project-cost-amount"><s>{{ base }}</s>
        <span class="project-cost-delta" :class="{'project-cost-extra': change > 0}" data-test="price-change">
          {{ signed(change) }}
        </span>
      </span>
    </TagBuffs>
    <div class="project-cost-step project-cost-due">
      <span class="project-cost-label">{{ $t('Pay now') }}</span>
      <span class="project-cost-amount" data-test="pay-now">{{ cost }}<i class="resource-icon resource-icon--megacredits" aria-label="M€"></i></span>
    </div>
    <div v-if="reds" class="project-cost-step project-cost-extra">
      <span class="project-cost-label">{{ $t('Reds') }}</span>
      <span class="project-cost-amount">+{{ reds }}<i class="resource-icon resource-icon--megacredits" aria-label="M€"></i></span>
    </div>
    <TagBuffs v-if="cashback" class="project-cost-step" :class="{'project-cost-net': free}" :buffs="sources" label="Rebates after play" hasBadge>
      <span class="project-cost-label">{{ free ? $t('Net gain') : $t('Rebate') }}</span>
      <span class="project-cost-amount project-cost-rebate" :data-test="free ? 'net-cost' : 'return-megacredits'">
        +{{ cashback }}<i class="resource-icon resource-icon--megacredits" aria-label="M€"></i>
      </span>
    </TagBuffs>
    <div v-if="!free && (cashback || reds)" class="project-cost-step project-cost-net">
      <span class="project-cost-label">{{ net < 0 ? $t('Net gain') : $t('Net cost') }}</span>
      <span class="project-cost-amount" data-test="net-cost">{{ net < 0 ? '+' : '' }}{{ Math.abs(net) }}<i class="resource-icon resource-icon--megacredits" aria-label="M€"></i></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {ProjectPriceChange} from '@/common/cards/CardRebates';
import {sum} from '@/common/utils/utils';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {paymentSynergy} from '@/client/components/overview/tagBuffs';

const props = defineProps<{
  base: number;
  changes: ReadonlyArray<ProjectPriceChange>;
  cost: number;
  reds?: number;
  rebates?: ReadonlyMap<string, number>;
}>();

function signed(amount: number): string {
  return (amount > 0 ? '+' : amount < 0 ? '−' : '±') + Math.abs(amount);
}

const change = computed(() => props.cost - props.base);
const discounts = computed(() => props.changes.map(({source, amount}) => paymentSynergy(source, amount)));
const sources = computed(() => Array.from(props.rebates ?? [], ([source, amount]) => paymentSynergy(source, amount)));
const cashback = computed(() => props.rebates ? sum([...props.rebates.values()]) : 0);
const free = computed(() => props.cost === 0 && !props.reds);
const net = computed(() => props.cost + (props.reds ?? 0) - cashback.value);
</script>

<style scoped lang="less">
.project-cost {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 6px 16px;
  font-variant-numeric: tabular-nums;
}

.project-cost-step {
  display: flex;
  align-items: center;
  gap: 6px;
}

.project-cost-label {
  color: #cbd1dd;
  font-size: 12px;
}

.project-cost-amount {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 23px;
  font-weight: bold;
  font-size: 17px;

  .resource-icon {
    width: 20px;
    height: 20px;
    background-repeat: no-repeat;
  }
}

.project-cost-amount s {
  font-size: 14px;
  color: #adb6c9;
}

.project-cost-delta,
.project-cost-rebate {
  color: #9ce9bd;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.project-cost-delta {
  font-size: 14px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #101621;
}

.project-cost-due .project-cost-label {
  font-weight: bold;
  color: #ffce7e;
}

.project-cost-extra {
  color: #ffab99;
}

.project-cost-net {
  border-left: 1px solid #546076;
  padding-left: 14px;
}

@container (max-width: 555px) {
  .project-cost {column-gap: clamp(6px, 3cqi, 14px);}
  .project-cost-net {padding-left: 9px;}
  .project-cost-label {font-size: 11px;}
  .project-cost-amount {
    font-size: 15px;
    gap: 3px;

    .resource-icon {width: 18px; height: 18px;}
  }
}

// Stack the labels above their amounts when the whole price cannot fit inline.
.stack-price-labels() {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

@container (max-width: 575px) {
  .project-cost:has(> :nth-child(5)) .project-cost-step {
    .stack-price-labels();
  }
}

@container (max-width: 455px) {
  .project-cost:has(> :nth-child(4)) .project-cost-step {
    .stack-price-labels();
  }
}

@container (max-width: 285px) {
  .project-cost:has(> :nth-child(3)) .project-cost-step {
    .stack-price-labels();
  }
}

@container (max-width: 255px) {
  .project-cost:has(> :nth-child(5)) {
    column-gap: clamp(2px, 10cqi - 20px, 4px);
    .project-cost-delta {padding-inline: 3px;}
    .project-cost-net {padding-left: 5px;}
    .project-cost-label {font-size: 10px;}
  }
}
</style>
