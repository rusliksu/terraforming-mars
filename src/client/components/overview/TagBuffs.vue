<template>
  <div :class="{'tag-buffs-toggle': buffs.length}" :tabindex="buffs.length ? 0 : undefined"
    :aria-describedby="open ? tooltipId : undefined"
    @mouseenter="show" @mouseleave="open = false" @focus="show" @blur="open = false"
    @click="show" @keydown.esc="open = false">
    <slot></slot>
    <Teleport to="body">
      <div v-if="open && buffs.length" ref="popup" :id="tooltipId" class="tag-buffs-popup" role="tooltip" :style="position" data-test="tag-buffs-popup">
        <div class="tag-buffs-title">{{ $t(label) }}</div>
        <ul class="tag-buffs-list">
          <li v-for="(buff, index) in buffs" :key="index" class="tag-buffs-row" data-test="tag-buffs-row">
            <span class="tag-buffs-source">{{ $t(buff.source) }}</span>
            <span v-if="buff.text" class="tag-buffs-text">{{ $t(buff.text) }}</span>
          </li>
        </ul>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {nextTick, ref, useId, watch} from 'vue';

const props = defineProps<{
  buffs: ReadonlyArray<{source: string; text: string}>;
  label: string;
}>();

const open = ref(false);
const popup = ref<HTMLElement>();
const position = ref({left: '0px', top: '0px'});
const tooltipId = useId();

async function show(event: Event): Promise<void> {
  if (!props.buffs.length || !(event.currentTarget instanceof HTMLElement)) {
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
</script>

<style scoped lang="less">
.tag-buffs-toggle {
  cursor: help;

  :deep(.tooltip::after) {
    display: none;
  }

  &:focus-visible {
    outline: 2px solid currentColor;
  }
}

.tag-buffs-popup {
  position: fixed;
  z-index: 10000;
  max-width: min(360px, calc(100vw - 20px));
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 6px;
  background: #1d2330;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
  color: #eef0f5;
  font-family: Ubuntu, sans-serif;
  font-size: 12px;
  line-height: 1.35;
  pointer-events: none;
}

.tag-buffs-title {
  margin-bottom: 5px;
  color: #ffd27a;
  font-weight: 700;
  text-transform: uppercase;
}

.tag-buffs-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tag-buffs-row {
  display: flex;
  flex-direction: column;
}

.tag-buffs-source {
  color: #a9c5ff;
  font-weight: 700;
}

.tag-buffs-text {
  color: #d7dbe5;
}
</style>
