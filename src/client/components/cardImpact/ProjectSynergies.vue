<template>
  <TagBuffs v-if="buffs.length" class="project-synergies" :buffs="buffs" :label="label" :aria-label="$t(label)" @click.stop.prevent />
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {CardModel} from '@/common/models/CardModel';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {projectSynergies} from '@/client/components/overview/tagBuffs';

const props = defineProps<{preview: NonNullable<CardModel['playCost']>}>();
const buffs = computed(() => projectSynergies(props.preview));
const label = computed(() => props.preview.changes.length ? 'Card discounts' : 'Rebates after play');
</script>

<style scoped lang="less">
.card-container .project-synergies {
  display: grid;
  place-items: center;
  margin-left: auto;
  // Four printed tags leave less space between the price and the first tag.
  flex: 0 1 24px;
  min-width: 0;
  container-type: inline-size;
  height: 26px;
  pointer-events: auto;

  :deep(.synergy-hint) {
    position: static;
    font-size: min(18px, 100cqi);
  }
}
</style>
