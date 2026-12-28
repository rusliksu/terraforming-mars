<template>
  <SynergyTooltip :enabled="enabled" popupClass="hand-discount-tooltip" :class="{'player-tag-discount': !compact, 'hand-discount': enabled}">
    <div v-if="label && !compact" class="megacredits-container">
      <div class="megacredits">{{ label }}</div>
    </div>
    <slot></slot>
    <template #popup>
      <DiscountList :sources="sources" :discounts="conditional" :rebates="rebates" />
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {DiscountSource, PublicDiscount, Rebate} from '@/client/components/overview/discounts';
import DiscountList from '@/client/components/overview/DiscountList.vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';

const props = defineProps<{
  amount: number;
  compact?: boolean;
  sources?: ReadonlyArray<PublicDiscount>;
  rebates?: ReadonlyArray<Rebate>;
  conditional: ReadonlyArray<DiscountSource>;
}>();

const enabled = computed(() => Boolean(props.sources?.length || props.conditional.length || props.rebates?.length));
const label = computed(() => {
  const asterisk = props.conditional.length > 0 ? '*' : '';
  return props.amount > 0 ? `-${props.amount}${asterisk}` : asterisk || (props.rebates?.length ? '+' : '');
});
</script>
