<template>
  <div class="project-cost" data-test="project-cost-preview">
    <TagBuffs v-if="preview.changes.length" class="project-cost-step" :buffs="discounts" label="Base cost" hasBadge>
      <span class="project-cost-label">{{ $t('Base cost') }}</span>
      <span class="project-cost-amount"><s>{{ preview.base }}</s>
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
    <div v-if="returns.length" class="project-cost-step">
      <span class="project-cost-label">{{ $t('Rebates after play') }}</span>
      <div class="project-cost-returns">
        <TagBuffs v-for="gain in returns" :key="gain.resource" class="project-cost-amount" :data-test="'return-' + gain.resource"
          :buffs="gain.sources" label="Rebates after play" hasBadge>
          +{{ gain.amount }}<i :class="['resource-icon', 'resource-icon--' + gain.resource]" :aria-label="$t(gain.label)"></i>
        </TagBuffs>
      </div>
    </div>
    <div v-if="cashback || reds" class="project-cost-step project-cost-net">
      <span class="project-cost-label">{{ net < 0 ? $t('Net gain') : $t('Net cost') }}</span>
      <span class="project-cost-amount" data-test="net-cost">{{ net < 0 ? '+' : '' }}{{ Math.abs(net) }}<i class="resource-icon resource-icon--megacredits" aria-label="M€"></i></span>
    </div>
    <div v-if="preview.changes.length || returns.length" class="project-cost-sources">
      <span v-for="({source, amount}, index) in preview.changes" :key="'price-' + index" class="project-cost-source">
        {{ $t(source) }} <b :class="{'project-cost-extra': amount > 0}">{{ signed(amount) }}</b>
      </span>
      <span v-for="({source, resources}, index) in preview.rebates" :key="'rebate-' + index" class="project-cost-source">
        {{ $t(source) }}
        <b v-for="({resource, amount}, i) in resources" :key="i">
          +{{ amount }}<i :class="['resource-icon', 'resource-icon--' + resource]" :aria-label="$t(resourceName(resource))"></i>
        </b>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {CardModel} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {sum} from '@/common/utils/utils';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {paymentSynergy} from '@/client/components/overview/tagBuffs';

const props = defineProps<{
  preview: NonNullable<CardModel['playCost']>;
  cost: number;
  reds?: number;
}>();

function signed(amount: number): string {
  return (amount > 0 ? '+' : amount < 0 ? '−' : '±') + Math.abs(amount);
}

function resourceName(resource: Resource): string {
  return resource === Resource.MEGACREDITS ? 'MegaCredits (M€)' : resource.charAt(0).toUpperCase() + resource.slice(1);
}

const change = computed(() => props.cost - props.preview.base);
const discounts = computed(() => props.preview.changes.map(({source, amount}) => paymentSynergy(source, amount)));
const returns = computed(() => ALL_RESOURCES.flatMap((resource) => {
  const amounts = new Map<string, number>();
  for (const {source, resources} of props.preview.rebates) {
    for (const gain of resources) {
      if (gain.resource === resource) {
        amounts.set(source, (amounts.get(source) ?? 0) + gain.amount);
      }
    }
  }
  if (!amounts.size) {
    return [];
  }
  const amount = sum([...amounts.values()]);
  const sources = Array.from(amounts, ([source, value]) => paymentSynergy(source, value, resource));
  return [{resource, label: resourceName(resource), amount, sources}];
}));
const cashback = computed(() => returns.value.find((gain) => gain.resource === Resource.MEGACREDITS)?.amount ?? 0);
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
  display: grid;
  align-content: space-between;
  gap: 3px;
  justify-items: start;
}

.project-cost-sources {
  display: flex;
  flex: 0 0 100%;
  flex-wrap: wrap;
  gap: 3px 16px;
  min-width: 0;
  color: #b7dafb;
  font-size: 13px;
  line-height: 1.3;
}

.project-cost-source {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  overflow-wrap: anywhere;
  white-space: normal;

  b {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
    color: #9ce9bd;
  }

  .resource-icon {width: 15px; height: 15px; background-repeat: no-repeat;}
}

.project-cost-label {
  color: #cbd1dd;
  font-size: 12px;
}

.project-cost-amount,
.project-cost-returns {
  display: flex;
  align-items: center;
  gap: 5px;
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

.project-cost-delta {
  font-size: 14px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #101621;
  color: #9ce9bd;
}

.project-cost-due .project-cost-label {
  font-weight: bold;
  color: #ffce7e;
}

.project-cost-returns {
  gap: 10px;
  flex-wrap: wrap;
  color: #9ce9bd;
}

.project-cost-extra,
.project-cost-source .project-cost-extra {
  color: #ffab99;
}

.project-cost-net {
  border-left: 1px solid #546076;
  padding-left: 14px;
}

@container (max-width: 430px) {
  .project-cost {gap: 6px clamp(4px, 2cqi, 8px);}
  .project-cost-net {padding-left: 6px;}
  .project-cost-label {font-size: 11px;}
  .project-cost-returns {gap: 6px;}
  .project-cost-amount {
    font-size: 15px;
    gap: 3px;

    .resource-icon {width: 18px; height: 18px;}
  }
}

@container (max-width: 315px) {
  .project-cost-label {
    max-width: 10em;
    text-wrap: balance;
  }
}
</style>
