<template>
  <div ref="toggle" :class="{'synergy-toggle': enabled}" :tabindex="enabled ? 0 : undefined" :aria-describedby="open && !interactiveLabel ? tooltipId : undefined"
    :role="interactiveLabel ? 'button' : undefined" :aria-label="interactiveLabel" :aria-haspopup="interactiveLabel ? 'dialog' : undefined"
    :aria-expanded="interactiveLabel ? !!open : undefined" :aria-controls="interactiveLabel && open ? tooltipId : undefined"
    @pointerenter="show" @pointerleave="leave" @pointerdown="touchDown = $event.pointerType === 'touch'"
    @focus="show" @blur="!interactiveLabel && (open = false)" @keydown="onToggleKey" @click="show">
    <slot></slot>
    <span v-if="enabled && !hasBadge" class="synergy-hint" aria-hidden="true"></span>
    <Teleport to="body">
      <div v-if="open && enabled" ref="popup" :id="tooltipId" class="synergy-popup" :class="popupClass"
        :role="interactiveLabel ? 'dialog' : 'tooltip'" :aria-label="interactiveLabel"
        :style="position" :data-test="popupClass" @pointerleave="leave" @click.stop>
        <slot name="popup" :contentWidth="contentWidth"></slot>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {nextTick, ref, useId, watch} from 'vue';

const props = defineProps<{
  enabled: boolean;
  hasBadge?: boolean;
  anchorToParent?: boolean;
  /** Place the popup outside a group of controls while keeping it centered on the trigger. */
  verticalAnchor?: string;
  popupClass: string;
  interactiveLabel?: string;
  detail?: string;
}>();
const emit = defineEmits<{close: []}>();

const open = ref<false | 'hover' | 'tap' | 'pinned'>(false);
const toggle = ref<HTMLElement>();
const popup = ref<HTMLElement>();
const contentWidth = ref(0);
const position = ref({left: '0px', top: '0px', maxHeight: '', maxWidth: ''});
const tooltipId = useId();
let touchDown = false;

async function onToggleKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    open.value = false;
  } else if (props.interactiveLabel && (event.key === 'Enter' || event.key === ' ' || (event.key === 'Tab' && !event.shiftKey && open.value))) {
    event.preventDefault();
    event.stopPropagation();
    open.value = 'pinned';
    await place();
    popup.value?.querySelector('button')?.focus({preventScroll: true});
  }
}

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
  if (touch && event.type !== 'click') {
    return;
  }
  if (event.type === 'click' && (touch || props.interactiveLabel)) {
    event.stopPropagation();
  }
  if (open.value === 'pinned') {
    if (event.type === 'click') {
      open.value = false;
    }
    return;
  }
  open.value = event.type === 'click' && props.interactiveLabel ? 'pinned' : touch ? 'tap' : 'hover';
  await place();
}

async function place() {
  if (!toggle.value || !open.value) {
    return;
  }
  const anchor = (props.anchorToParent && toggle.value.parentElement ? toggle.value.parentElement : toggle.value).getBoundingClientRect();
  const bounds = props.verticalAnchor ? toggle.value.closest(props.verticalAnchor)?.getBoundingClientRect() ?? anchor : anchor;
  // On a pinch-zoomed board only part of the layout viewport is on screen.
  const viewport = window.visualViewport;
  const x = viewport?.offsetLeft ?? 0;
  const y = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  const gap = 10;
  const maxWidth = Math.max(0, width - gap * 2) + 'px';
  contentWidth.value = Math.max(1, Math.floor(width - gap * 2) - 2);
  position.value = {left: '0px', top: '0px', maxHeight: '', maxWidth};
  await nextTick();
  if (!popup.value) {
    return;
  }
  const below = y + height - bounds.bottom - gap;
  const above = bounds.top - y - gap;
  const popupWidth = popup.value.getBoundingClientRect().width;
  const popupHeight = popup.value.scrollHeight + 2;
  if (props.detail) {
    position.value = {
      left: x + Math.max(gap, (width - popupWidth) / 2) + 'px',
      top: y + Math.max(gap, (height - popupHeight) / 2) + 'px',
      maxWidth,
      maxHeight: Math.max(0, height - 2 * gap) + 'px',
    };
    return;
  }
  // Give lower rows room above the trigger, away from the sticky mobile navigation.
  const up = above > below;
  const left = Math.min(anchor.left + (anchor.width - popupWidth) / 2, x + width - popupWidth - gap);
  const top = up ? bounds.top - popupHeight : bounds.bottom;
  position.value = {
    left: Math.max(x + gap, left) + 'px',
    top: Math.max(y + gap, top) + 'px',
    maxWidth,
    maxHeight: Math.max(0, up ? above : below) + 'px',
  };
}

function leave(event: PointerEvent) {
  if (open.value !== 'pinned' && event.pointerType !== 'touch') {
    hideOutside(event.relatedTarget);
  }
}

function hideOutside(target: EventTarget | null) {
  if (!(target instanceof Node && (popup.value?.contains(target) || toggle.value?.contains(target)))) {
    open.value = false;
  }
}

let listScroll = 0;
watch(() => props.detail, async (detail, previous) => {
  if (!open.value) {
    return;
  }
  if (!previous) {
    listScroll = popup.value?.scrollTop ?? 0;
  }
  open.value = 'pinned';
  await place();
  await nextTick();
  if (popup.value) {
    popup.value.scrollTop = detail ? 0 : listScroll;
  }
});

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
        if (popup.value?.contains(document.activeElement)) {
          toggle.value?.focus({preventScroll: true});
        }
        open.value = false;
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointerdown', hide, true);
    if (props.interactiveLabel) {
      window.addEventListener('focusin', hide);
    }
    if (visible === 'tap') {
      window.addEventListener('pointermove', onPointerMove, true);
    }
    window.addEventListener('resize', hide);
    window.visualViewport?.addEventListener('resize', hide);
    window.visualViewport?.addEventListener('scroll', hide);
    onCleanup(() => {
      window.visualViewport?.removeEventListener('resize', hide);
      window.visualViewport?.removeEventListener('scroll', hide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('focusin', hide);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('resize', hide);
    });
  } else {
    emit('close');
  }
});
</script>

<style scoped lang="less">
.synergy-toggle {
  position: relative;
  cursor: help;

  &[aria-haspopup] {cursor: pointer;}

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
  top: -5px;
  right: -2px;
  width: 1em;
  height: 1em;
  background: url(/assets/resources/megacredit.png) center / contain no-repeat;
  color: #000;
  font: bold 16px / 1.4 Arial, sans-serif;
  text-align: center;
  text-shadow: none;

  &::before {
    content: '*';
  }
}
</style>
