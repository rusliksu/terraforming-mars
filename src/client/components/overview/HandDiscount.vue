<!-- The discount badge on the cards-in-hand icon, marked when there are conditional discounts. -->
<template>
  <div :class="{'player-tag-discount': !compact, 'hand-discount': enabled}" :tabindex="enabled ? 0 : undefined" :aria-describedby="open ? tooltipId : undefined"
    @mouseenter="show" @mouseleave="open = false" @focus="show" @blur="open = false" @keydown.esc="open = false">
    <div v-if="label && !compact" class="megacredits-container">
      <div class="megacredits">{{ label }}</div>
    </div>
    <slot></slot>
    <Teleport to="body">
      <div v-if="open && enabled" ref="popup" :id="tooltipId" class="hand-discount-tooltip" role="tooltip" :style="position">
        <DiscountList :amount="amount" :tags="tags" :discounts="conditional" :rebates="rebates" />
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, useId, watch} from 'vue';
import type {TagDetail} from '@/client/components/overview/playerTagDetails';
import {DiscountSource, Rebate} from '@/client/components/overview/discounts';
import DiscountList from '@/client/components/overview/DiscountList.vue';

const props = defineProps<{
  // The discount that applies to every card.
  amount: number;
  compact?: boolean;
  tags?: ReadonlyArray<TagDetail>;
  rebates?: ReadonlyArray<Rebate>;
  // Discounts that only apply to some cards, e.g. cards with requirements.
  conditional: ReadonlyArray<DiscountSource>;
}>();

const enabled = computed(() => Boolean(props.amount || props.conditional.length || props.tags?.length || props.rebates?.length));
const open = ref(false);
const tooltipId = useId();
const popup = ref<HTMLElement>();
const position = ref({left: '0px', top: '0px'});

async function show(event: Event) {
  if (!enabled.value || !(event.currentTarget instanceof HTMLElement)) {
    return;
  }
  const anchor = event.currentTarget.getBoundingClientRect();
  open.value = true;
  await nextTick();
  if (!popup.value) {
    return;
  }
  const {width, height} = popup.value.getBoundingClientRect();
  const gap = 10;
  const left = Math.min(anchor.left, window.innerWidth - width - gap);
  const top = anchor.bottom + gap + height <= window.innerHeight ? anchor.bottom + gap : anchor.top - height - gap;
  position.value = {left: Math.max(gap, left) + 'px', top: Math.max(gap, top) + 'px'};
}

watch(open, (visible, _, onCleanup) => {
  if (visible) {
    const hide = () => open.value = false;
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    onCleanup(() => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    });
  }
});

const label = computed(() => {
  const asterisk = props.conditional.length > 0 ? '*' : '';
  return props.amount > 0 ? `-${props.amount}${asterisk}` : asterisk || (props.rebates?.length ? '+' : '');
});
</script>

<style scoped lang="less">
.hand-discount {
  cursor: help;
  &:focus-visible {
    outline: 2px solid currentColor;
    border-radius: 4px;
  }
  :deep(.tooltip::after) {
    display: none;
  }
}
.hand-discount-tooltip {
  position: fixed;
  z-index: 10000;
  max-width: calc(100vw - 16px);
  pointer-events: none;
}
</style>
