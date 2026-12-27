<template>
  <div ref="toggle" :class="{'tag-buffs-toggle': buffs.length}" :tabindex="buffs.length ? 0 : undefined"
    :aria-describedby="open ? tooltipId : undefined"
    @mouseenter="show" @mouseleave="leave" @focus="show" @blur="open = false"
    @click="show">
    <slot></slot>
    <Teleport to="body">
      <div v-if="open && buffs.length" ref="popup" :id="tooltipId" class="tag-buffs-popup" role="tooltip"
        :style="position" data-test="tag-buffs-popup" @mouseleave="leave" @click.stop>
        <span class="tag-buffs-description">{{ $t(label) }}</span>
        <ul class="tag-buffs-list" :class="{'tag-buffs-list--many': sources.length > 3}">
          <li v-for="{name, card, image} in sources" :key="name" class="tag-buffs-row" data-test="tag-buffs-row">
            <Card v-if="card" :card="{name: card}" :autoTall="true" aria-hidden="true" />
            <img v-else-if="image" :src="image" alt="">
            <span v-else>{{ $t(name) }}</span>
          </li>
        </ul>
        <span v-for="(buff, index) in buffs" :key="index" class="tag-buffs-description">
          {{ $t(buff.source) }} {{ buff.text ? $t(buff.text) : '' }}
        </span>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, useId, watch} from 'vue';
import {getCard} from '@/client/cards/ClientCardManifest';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {ColonyName} from '@/common/colonies/ColonyName';
import {PartyName} from '@/common/turmoil/PartyName';

const props = defineProps<{
  buffs: ReadonlyArray<{source: string; text?: string}>;
  label: string;
}>();

const parties = new Set<string>(Object.values(PartyName));
function sourceImage(name: string) {
  if (name === ColonyName.IAPETUS) {
    return '/assets/colonies-planets/iapetus.jpg';
  }
  if (parties.has(name)) {
    return '/assets/parties/' + name.toLowerCase().replaceAll(' ', '-') + '.png';
  }
  return undefined;
}

const sources = computed(() => [...new Set(props.buffs.map((buff) => buff.source))].map((name) => ({
  name, card: getCard(name as CardName)?.name, image: sourceImage(name),
})));
const open = ref(false);
const toggle = ref<HTMLElement>();
const popup = ref<HTMLElement>();
const position = ref({left: '0px', top: '0px', maxHeight: ''});
const tooltipId = useId();

async function show(event: Event): Promise<void> {
  if (!props.buffs.length || !toggle.value) {
    return;
  }
  // A desktop click still opens the player's tableau. A tap opens the preview instead.
  if (event.type === 'click' && 'pointerType' in event && event.pointerType === 'touch') {
    event.stopPropagation();
  }
  const anchor = toggle.value.getBoundingClientRect();
  open.value = true;
  await nextTick();
  if (!popup.value) {
    return;
  }
  const gap = 10;
  const below = window.innerHeight - anchor.bottom - gap;
  const above = anchor.top - gap;
  const {width} = popup.value.getBoundingClientRect();
  const height = popup.value.scrollHeight + 2;
  const up = height > below && above > below;
  const left = Math.min(anchor.left + (anchor.width - width) / 2, window.innerWidth - width - gap);
  const top = up ? anchor.top - height : anchor.bottom;
  position.value = {
    left: Math.max(gap, left) + 'px',
    top: Math.max(gap, top) + 'px',
    maxHeight: Math.max(0, up ? above : below) + 'px',
  };
}

function leave(event: MouseEvent) {
  hideOutside(event.relatedTarget);
}

function hideOutside(target: EventTarget | null) {
  if (!(target instanceof Node && (popup.value?.contains(target) || toggle.value?.contains(target)))) {
    open.value = false;
  }
}

watch(open, (visible, _, onCleanup) => {
  if (visible) {
    const hide = (event: Event) => hideOutside(event.target);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        open.value = false;
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointerdown', hide, true);
    window.addEventListener('resize', hide);
    onCleanup(() => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointerdown', hide, true);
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
  max-width: min(840px, calc(100vw - 20px));
  width: max-content;
  box-sizing: border-box;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid #596272;
  border-radius: 12px;
  background: #171c25;
  box-shadow: 0 6px 22px #000b;
  color: #eef0f5;
}

.tag-buffs-description {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.tag-buffs-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 16px 10px 10px;
  margin: 0;
  list-style: none;
}

.tag-buffs-row {
  margin: 0;
  pointer-events: none;
  zoom: 0.8;

  :deep(.card-container) {
    margin: 0;
    color: #141414;
    text-shadow: none;
  }

  img {
    width: 96px;
    display: block;
  }
}

.tag-buffs-list--many .tag-buffs-row {
  zoom: 0.64;
}

@media (max-width: 500px) {
  .tag-buffs-list:has(> li + li) .tag-buffs-row {
    zoom: 0.55;
  }
}
</style>
