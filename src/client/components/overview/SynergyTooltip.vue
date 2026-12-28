<template>
  <div ref="toggle" :class="{'synergy-toggle': enabled}" :tabindex="enabled ? 0 : undefined" :aria-describedby="open ? tooltipId : undefined"
    @pointerenter="show" @pointerleave="leave" @pointerdown="touchDown = $event.pointerType === 'touch'"
    @focus="show" @blur="open = false" @keydown.esc="open = false" @click="show">
    <slot></slot>
    <span v-if="enabled" class="synergy-hint" aria-hidden="true"></span>
    <Teleport to="body">
      <div v-if="open && enabled" ref="popup" :id="tooltipId" class="synergy-popup" :class="popupClass" role="tooltip"
        :style="position" :data-test="popupClass" @pointerleave="leave" @click.stop>
        <slot name="popup"></slot>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {nextTick, ref, useId, watch} from 'vue';

const props = defineProps<{
  enabled: boolean;
  popupClass: string;
}>();

const open = ref<false | 'hover' | 'tap'>(false);
const toggle = ref<HTMLElement>();
const popup = ref<HTMLElement>();
const position = ref({left: '0px', top: '0px', maxHeight: ''});
const tooltipId = useId();
let touchDown = false;

async function show(event: Event): Promise<void> {
  if (!props.enabled || !toggle.value) {
    return;
  }
  // Only a completed tap opens the preview. Restoring a parked cursor after a tap
  // can synthesize mouseleave and mouseenter on two different tags.
  // WebKit can label the click following a touch pointerdown as a mouse click.
  const touch = ('pointerType' in event && event.pointerType === 'touch') || (event.type === 'click' && touchDown);
  if (event.type === 'click') {
    touchDown = false;
  }
  if (touch) {
    if (event.type !== 'click') {
      return;
    }
    event.stopPropagation();
  }
  const anchor = toggle.value.getBoundingClientRect();
  open.value = touch ? 'tap' : 'hover';
  await nextTick();
  if (!popup.value) {
    return;
  }
  const gap = 10;
  const below = window.innerHeight - anchor.bottom - gap;
  const above = anchor.top - gap;
  const {width} = popup.value.getBoundingClientRect();
  const height = popup.value.scrollHeight + 2;
  // Give lower rows room above the trigger, away from the sticky mobile navigation.
  const up = above > below;
  const left = Math.min(anchor.left + (anchor.width - width) / 2, window.innerWidth - width - gap);
  const top = up ? anchor.top - height : anchor.bottom;
  position.value = {
    left: Math.max(gap, left) + 'px',
    top: Math.max(gap, top) + 'px',
    maxHeight: Math.max(0, up ? above : below) + 'px',
  };
}

function leave(event: PointerEvent) {
  if (event.pointerType !== 'touch') {
    hideOutside(event.relatedTarget);
  }
}

function hideOutside(target: EventTarget | null) {
  if (!(target instanceof Node && (popup.value?.contains(target) || toggle.value?.contains(target)))) {
    open.value = false;
  }
}

watch(() => props.enabled, (enabled) => {
  if (!enabled) {
    open.value = false;
  }
});

watch(open, (visible, _, onCleanup) => {
  if (visible) {
    const hide = (event: Event) => hideOutside(event.target);
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        hideOutside(event.target);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        open.value = false;
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointerdown', hide, true);
    if (visible === 'tap') {
      window.addEventListener('pointermove', onPointerMove, true);
    }
    window.addEventListener('resize', hide);
    onCleanup(() => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('resize', hide);
    });
  }
});
</script>

<style scoped lang="less">
.synergy-toggle {
  position: relative;
  cursor: help;

  :deep(.tooltip::after) {
    display: none;
  }

  &:focus-visible {
    outline: 2px solid currentColor;
  }
}

.synergy-popup {
  position: fixed;
  z-index: 10000;
  max-width: calc(100vw - 20px);
  width: max-content;
  box-sizing: border-box;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid #596272;
  border-radius: 9px;
  background: #171c25;
  box-shadow: 0 6px 22px #000b;
  color: #eef0f5;
}

.synergy-hint {
  position: absolute;
  z-index: 12;
  bottom: 1px;
  left: -2px;
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid #08273c;
  box-shadow: 0 1px 2px #0009;
  background: #88e8ff;
  color: #0e2330;
  pointer-events: none;
  text-shadow: none;

  &::before {
    content: 'i';
    display: block;
    font: bold 10px / 10px Arial, sans-serif;
    text-align: center;
    text-transform: none;
  }
}
</style>
