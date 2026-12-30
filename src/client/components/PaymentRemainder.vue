<template>
  <SynergyTooltip :enabled="balance.changes.length > 0" hasBadge verticalAnchor="[data-payment-balances]" popupClass="payment-balance-popup"
    class="payment-remainder" :class="{'payment-remainder--changed': balance.changes.length, 'payment-loss': lost > gained}">
    <span :data-test="'rest-' + balance.unit">{{ balance.remaining }}</span>
    <i class="resource-icon payments-type-smallicon" :class="iconClass(balance.unit)" :aria-label="$t(description)"></i>
    <template #popup>
      <div class="payment-breakdown">
        <div v-for="({source, amount}, index) in balance.changes" :key="index" class="payment-source">
          <span>{{ $t(source) }}</span>
          <b :class="{'payment-loss': amount < 0}">{{ amount < 0 ? '−' : '+' }}{{ Math.abs(amount) }}</b>
        </div>
        <div class="payment-equation">
          {{ balance.available }}
          <template v-if="balance.paid">− {{ balance.paid }}</template>
          <template v-if="gained">+ {{ gained }}</template>
          <template v-if="lost">− {{ lost }}</template>
          = <b :class="{'payment-loss': lost > gained}">{{ balance.remaining }}</b>
          <i class="resource-icon" :class="iconClass(balance.unit)" :aria-label="$t(description)"></i>
        </div>
      </div>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {PaymentBalance} from '@/client/components/PaymentBalance';
import {paymentIconClass as iconClass} from '@/client/components/paymentIcon';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import {sum} from '@/common/utils/utils';

const props = defineProps<{balance: PaymentBalance, description: string}>();
const gained = computed(() => sum(props.balance.changes.map(({amount}) => Math.max(0, amount))));
const lost = computed(() => sum(props.balance.changes.map(({amount}) => Math.max(0, -amount))));
</script>

<style scoped lang="less">
.payment-remainder {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  vertical-align: middle;
  white-space: nowrap;
}

.payment-remainder--changed {
  color: #94ebbb;

  > span {
    text-decoration: underline dotted;
    text-underline-offset: 3px;
  }
}

.payment-breakdown {
  padding: 9px 12px;
  font-size: 15px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;

  b:not(.payment-loss) {color: #94ebbb;}
}

.payment-loss {color: #ffba97;}

.payment-source {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  color: #bfdfff;
}

.payment-equation {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
  border-top: 1px solid #495364;
  margin-top: 5px;
  padding-top: 5px;
  font-weight: bold;

  .resource-icon {
    width: 18px;
    height: 18px;
    vertical-align: middle;
    background-size: contain;
    background-repeat: no-repeat;
  }
}
</style>
