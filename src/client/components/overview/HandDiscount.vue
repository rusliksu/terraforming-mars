<template>
  <SynergyTooltip :enabled="enabled" :hasBadge="hasBadge" popupClass="hand-discount-tooltip" :class="{'player-tag-discount': !compact, 'hand-discount': enabled}">
    <PlayerTagDiscount v-if="!compact && hasBadge" :amount="amount" :hasHint="hasExtraDiscounts" />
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
import PlayerTagDiscount from '@/client/components/overview/PlayerTagDiscount.vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';

const props = defineProps<{
  amount: number;
  compact?: boolean;
  sources?: ReadonlyArray<PublicDiscount>;
  rebates?: ReadonlyArray<Rebate>;
  conditional: ReadonlyArray<DiscountSource>;
}>();

const enabled = computed(() => Boolean(props.sources?.length || props.conditional.length || props.rebates?.length));
const hasExtraDiscounts = computed(() => props.conditional.length > 0 || props.sources?.some((discount) => discount.tag !== undefined));
const hasBadge = computed(() => {
  if (props.compact) {
    return props.amount > 0 || props.conditional.length > 0;
  }
  return props.amount > 0 || (props.conditional.length === 0 && Boolean(props.rebates?.length));
});
</script>
