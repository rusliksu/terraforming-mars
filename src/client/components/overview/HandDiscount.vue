<template>
  <SynergyTooltip :enabled="enabled" :hasBadge="hasBadge" popupClass="hand-discount-tooltip" :class="{'player-tag-discount': !compact, 'hand-discount': enabled}">
    <div v-if="hasBadge && !compact" class="megacredits-container">
      <div class="megacredits">
        <template v-if="amount > 0">-{{ amount }}</template>
        <b v-if="conditional.length" class="hand-discount-mark">*</b>
        <template v-else-if="!amount">+</template>
      </div>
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
const hasBadge = computed(() => props.amount > 0 || props.conditional.length > 0 || (!props.compact && Boolean(props.rebates?.length)));
</script>

<style scoped lang="less">
.hand-discount-mark {
  font-family: Arial, sans-serif;
}
</style>
