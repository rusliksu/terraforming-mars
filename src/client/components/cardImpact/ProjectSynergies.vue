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
  position: absolute;
  left: 19px;
  top: 16px;
  width: 26px;
  height: 26px;
  z-index: 15;
  pointer-events: auto;

  :deep(.synergy-hint) {
    left: 5px;
    bottom: 5px;
    width: 16px;
    height: 16px;

    &::before {
      font-size: 13px;
      line-height: 14px;
    }
  }
}
</style>
