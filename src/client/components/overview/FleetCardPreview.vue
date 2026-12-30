<template>
  <CardPreviewPager :cards="cards" :index="index" backLabel="Back to fleet" @back="emit('back')" @select="emit('select', $event)">
    {{ $t('Cards for a floater') }}
    <strong>
      <img src="/assets/resources/floater.png" alt="">
      {{ count }} → {{ count + 1 }}
      <span v-if="gain" class="fleet-gain">+{{ gain }} {{ $t('VP') }}</span>
    </strong>
  </CardPreviewPager>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {getCard} from '@/client/cards/ClientCardManifest';
import CardPreviewPager from '@/client/components/overview/CardPreviewPager.vue';
import {CardModel} from '@/common/models/CardModel';

const props = defineProps<{
  cards: ReadonlyArray<CardModel>;
  index: number;
  showPoints?: boolean;
}>();
const emit = defineEmits<{back: []; select: [index: number]}>();

const card = computed(() => props.cards[props.index]);
const count = computed(() => card.value.resources ?? 0);
const gain = computed(() => {
  if (!props.showPoints || card.value.isDisabled) {
    return 0;
  }
  const rule = getCard(card.value.name)?.victoryPoints;
  if (typeof rule !== 'object' || rule.resourcesHere === undefined) {
    return 0;
  }
  return (count.value + 1) % (rule.per ?? 1) === 0 ? (rule.each ?? 1) : 0;
});
</script>

<style scoped lang="less">
strong {display: flex; align-items: center; justify-content: center; gap: 5px; margin-top: 3px; color: #eef0f5;}
img {width: 18px; height: 18px;}
.fleet-gain {border-radius: 4px; background: #ffce63; color: #352603; padding: 1px 5px;}
</style>
