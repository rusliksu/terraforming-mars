<template>
  <button type="button" class="epic-table-button epic-table-launcher" data-test="epic-table-open"
    aria-haspopup="dialog" @click.stop="openOverview" v-i18n>Epic · Table overview</button>
  <Teleport to="body">
    <dialog ref="dialog" class="epic-table-dialog" data-test="epic-table-dialog"
      :aria-label="$t('Epic · Table overview')" @close="onClose">
      <header class="epic-table-toolbar">
        <h2 v-i18n>Epic · Table overview</h2>
        <p v-if="oceanRequirementMultiplier > 1" class="epic-table-rule">
          <strong>×{{ oceanRequirementMultiplier }}</strong> · <span v-i18n>Ocean requirement badges already show the multiplied values. The ocean track and placement effects are unchanged.</span>
        </p>
        <button type="button" class="epic-table-button" data-test="epic-table-close"
          @click="closeOverview" v-i18n>Close</button>
      </header>
      <div v-if="overviewOpen" class="epic-table-viewport" data-test="epic-table-viewport" tabindex="0">
        <div class="epic-table-canvas">
          <EpicTable :game="game" />
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import EpicTable from '@/client/components/epic/EpicTable.vue';
import type {GameModel} from '@/common/models/GameModel';

const props = defineProps<{game: GameModel}>();
const oceanRequirementMultiplier = computed(() => props.game.gameOptions.globalParameters?.oceans.requirementMultiplier ?? 1);

const dialog = ref<HTMLDialogElement>();
const overviewOpen = ref(false);

function openOverview() {
  const element = dialog.value;
  if (element === undefined || element.open) {
    return;
  }
  element.showModal();
  overviewOpen.value = true;
}

function closeOverview() {
  dialog.value?.close();
}

function onClose() {
  overviewOpen.value = dialog.value?.open === true;
}
</script>

<style scoped>
.epic-table-button {
  padding: 5px 10px;
  border: 1px solid #8791a6;
  border-radius: 6px;
  background: #222b3b;
  color: #fff;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.epic-table-button:hover {
  background: #36455e;
}

.epic-table-button:focus-visible {
  outline: 2px solid #a9d8ff;
  outline-offset: 2px;
}

.epic-table-launcher {
  position: absolute;
  z-index: 6;
  margin: 4px;
}

.epic-table-dialog {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  background: #101520;
  color: #fff;
}

.epic-table-dialog[open] {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
}

.epic-table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
}

.epic-table-toolbar h2 {
  margin: 0;
  font-size: 16px;
}

.epic-table-rule {
  margin: 0;
  font-size: 13px;
}

.epic-table-viewport {
  container-type: size;
  overflow: auto;
  overscroll-behavior: contain;
}

.epic-table-canvas {
  width: min(100%, calc(100cqh * 18 / 11));
  margin-inline: auto;
}

@media (max-width: 720px), (pointer: coarse) {
  .epic-table-canvas {
    min-width: 768px;
  }
}
</style>
