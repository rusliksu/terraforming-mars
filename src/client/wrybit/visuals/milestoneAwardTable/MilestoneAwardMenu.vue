<template>
  <div class="ma-menu">
    <div class="ma-menu-views">
      <button type="button" data-test="ma-card-view" :aria-pressed="!showTable" @click="showTable = false" v-i18n>Card view</button>
      <button type="button" data-test="ma-table-view" :aria-pressed="showTable" @click="showTable = true" v-i18n>Score table</button>
    </div>
    <MilestoneAwardTable v-if="showTable" :milestones="game.milestones" :awards="game.awards" :players="viewModel.players"
      :viewerColor="viewerColor" :conglomeratesExpansion="game.gameOptions.expansions.conglomerates" :scrollable="true">
      <template v-if="$slots.player" #player="{player}"><slot name="player" :player="player"></slot></template>
    </MilestoneAwardTable>
    <div v-else class="ma-menu-cards">
      <Milestones :milestones="game.milestones" :conglomeratesExpansion="game.gameOptions.expansions.conglomerates" />
      <Awards :awards="game.awards" :conglomeratesExpansion="game.gameOptions.expansions.conglomerates" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import Awards from '../Awards.vue';
import Milestones from '../Milestones.vue';
import {Color} from '@/common/Color';
import {ViewModel} from '@/common/models/PlayerModel';
import MilestoneAwardTable from './MilestoneAwardTable.vue';

const props = defineProps<{viewModel: ViewModel, viewerColor?: Color}>();
const game = computed(() => props.viewModel.game);
const showTable = ref(false);
</script>

<style scoped lang="less">
.ma-menu {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  gap: 8px;
}

.ma-menu-views {
  display: flex;
  align-self: center;
  padding: 3px;
  border-radius: 8px;
  background: #17191f;

  button {
    border: 0;
    border-radius: 6px;
    padding: 6px 12px;
    background: transparent;
    color: #c1c5cf;
    font: 600 13px system-ui, sans-serif;
    cursor: pointer;

    &:hover, &:focus-visible {
      color: white;
    }

    &[aria-pressed=true] {
      background: #41434b;
      color: #ffcc64;
    }
  }
}

.ma-menu-cards {
  container-type: inline-size;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;

  :deep(.ma-title) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    padding: 4px 5px;
  }

  :deep(.ma-clickable), :deep(.milestone-award-inline) {
    width: auto;
    margin: 0;
    padding: 2px 6px;
    font-size: 13px;
  }

  :deep(.ma-clickable) {
    margin-right: auto;
    line-height: 24px;
  }

  :deep(.ma-clickable::before) {
    content: '▸ ';
  }

  :deep(.ma-clickable[aria-expanded=true]::before) {
    content: '▾ ';
  }

  :deep(.ma-card-row) {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }

  // Fit five 150px tiles in the board column, or three on a phone.
  @container (600px <= width < 750px) or (360px <= width < 450px) {
    :deep(.ma-card-row) {
      zoom: 0.8;
    }
  }
}
</style>
