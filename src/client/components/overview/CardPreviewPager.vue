<template>
  <div class="card-pager-preview" @keydown.esc.stop.prevent="emit('back')"
    @keydown.left.stop.prevent="cycle(-1)" @keydown.right.stop.prevent="cycle(1)">
    <div class="card-pager-nav">
      <div class="card-pager-header">
        <button ref="returnButton" type="button" class="card-pager-return" @click="emit('back')">← {{ $t(backLabel) }}</button>
        <b v-if="cards.length > 1" aria-live="polite">{{ index + 1 }} / {{ cards.length }}</b>
      </div>
      <div v-if="cards.length > 1" class="card-pager-targets">
        <button type="button" :aria-label="$t('Previous card')" @click="cycle(-1)">‹</button>
        <span><slot></slot></span>
        <button type="button" :aria-label="$t('Next card')" @click="cycle(1)">›</button>
      </div>
    </div>
    <div class="card-pager-card" :class="{'card-pager-swipe': cards.length > 1}"
      @touchstart.passive="startSwipe" @touchmove="moveSwipe" @touchend.passive="endSwipe" @touchcancel="swipe = undefined">
      <Card :key="card.name" :card="card" :autoTall="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import Card from '@/client/components/card/Card.vue';
import {CardModel} from '@/common/models/CardModel';

const props = defineProps<{
  cards: ReadonlyArray<CardModel>;
  index: number;
  backLabel: string;
}>();
const emit = defineEmits<{back: []; select: [index: number]}>();
const returnButton = ref<HTMLButtonElement>();
onMounted(() => returnButton.value?.focus({preventScroll: true}));

const card = computed(() => props.cards[props.index]);

function cycle(step: number) {
  emit('select', (props.index + step + props.cards.length) % props.cards.length);
}

let swipe: Touch | undefined;
function startSwipe(event: TouchEvent) {
  swipe = props.cards.length > 1 && event.touches.length === 1 ? event.touches[0] : undefined;
}

function moveSwipe(event: TouchEvent) {
  if (!swipe || !event.cancelable) {
    return;
  }
  // A native horizontal fling can swallow the following tap on the arrows.
  // Leave vertical scrolling and pinch zoom to the browser.
  const touch = event.touches[0];
  if (Math.abs(touch.clientX - swipe.clientX) > Math.abs(touch.clientY - swipe.clientY)) {
    event.preventDefault();
  }
}

function endSwipe(event: TouchEvent) {
  if (swipe && props.cards.length > 1) {
    const end = event.changedTouches[0];
    const dx = end.clientX - swipe.clientX;
    const dy = end.clientY - swipe.clientY;
    if (Math.abs(dx) > Math.max(32, Math.abs(dy))) {
      cycle(dx < 0 ? 1 : -1);
    }
  }
  swipe = undefined;
}
</script>

<style scoped lang="less">
.card-pager-preview {
  text-align: center;
  text-shadow: none;

  .card-pager-card {padding: 15px 16px 21px; color: #111;}
  .card-pager-swipe {touch-action: pan-y pinch-zoom;}
  :deep(.card-container) {margin: 0; cursor: default; vertical-align: top;}
}

.card-pager-nav {
  position: sticky;
  top: 0;
  z-index: 101;
  background: #171c25;
}

.card-pager-nav button {
  box-sizing: border-box;
  min-width: 0;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font: inherit;

  &:hover, &:focus-visible {background: #253244;}
  &:focus-visible {outline: 2px solid #95d6ff; outline-offset: -2px;}
}

.card-pager-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #394353;

  b {padding-right: 14px; font: bold 14px / 1 Ubuntu, sans-serif;}
}

.card-pager-nav .card-pager-return {
  flex: 1;
  padding: 11px 14px;
  font: 500 15px / 1.4 Ubuntu, sans-serif;
}

.card-pager-targets {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font: 500 13px / 1.3 Ubuntu, sans-serif;
  color: #a7d9ff;

  > span {padding: 5px 0; max-width: 180px; white-space: normal;}
  button {min-width: 44px; min-height: 48px; font-size: 26px; text-align: center;}
}
</style>
