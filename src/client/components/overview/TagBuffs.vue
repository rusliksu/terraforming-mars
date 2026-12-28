<template>
  <div ref="toggle" :class="{'tag-buffs-toggle': buffs.length}" :tabindex="buffs.length ? 0 : undefined"
    :aria-describedby="open ? tooltipId : undefined"
    @pointerenter="show" @pointerleave="leave" @focus="show" @blur="open = false"
    @click="show">
    <slot></slot>
    <Teleport to="body">
      <div v-if="open && buffs.length" ref="popup" :id="tooltipId" class="tag-buffs-popup" role="tooltip"
        :style="position" data-test="tag-buffs-popup" @pointerleave="leave" @click.stop>
        <span class="tag-buffs-description">{{ $t(label) }}</span>
        <ul class="tag-buffs-list card-synergy" aria-hidden="true">
          <li v-for="{buff, image, key} in sources" :key="key" class="tag-buffs-row" data-test="tag-buffs-row">
            <div class="tag-buffs-condition">
              <img v-if="image" :src="image" alt="">
              <span v-if="buff.minimum">≥</span>
              <CardRowData v-if="buff.icons.condition.length" :rowData="buff.icons.condition" />
              <i v-else-if="!image && !buff.kind" class="tag-cards"></i>
            </div>
            <span v-if="buff.kind === 'action'" class="card-red-arrow"></span>
            <span v-else-if="buff.kind === 'fleet'" class="tag-buffs-separator">+</span>
            <span v-else class="tag-buffs-separator">{{ buff.kind === 'substitution' ? '→' : '∶' }}</span>
            <CardRowData v-if="buff.icons.result.length" :rowData="buff.icons.result" />
            <span v-else-if="buff.kind === 'protection'" class="shield-icon"></span>
            <span v-else-if="buff.points" class="card-impact-vp">{{ buff.points }} {{ $t('VP') }}</span>
            <span v-else>{{ $t(buff.source) }}</span>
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
import CardRowData from '@/client/components/card/CardRowData.vue';
import {Synergy} from '@/client/components/overview/tagBuffs';
import {ColonyName} from '@/common/colonies/ColonyName';
import {PartyName} from '@/common/turmoil/PartyName';

const props = defineProps<{
  buffs: ReadonlyArray<Synergy>;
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

const sources = computed(() => {
  const seen = new Set<string>();
  return props.buffs.flatMap((buff) => {
    const key = [buff.source, buff.kind, buff.text].join('|');
    if (seen.has(key)) {
      return [];
    }
    seen.add(key);
    return [{buff, key, image: sourceImage(buff.source)}];
  });
});
const open = ref<false | 'hover' | 'tap'>(false);
const toggle = ref<HTMLElement>();
const popup = ref<HTMLElement>();
const position = ref({left: '0px', top: '0px', maxHeight: ''});
const tooltipId = useId();

async function show(event: Event): Promise<void> {
  if (!props.buffs.length || !toggle.value) {
    return;
  }
  // Only a completed tap opens the preview. Restoring a parked cursor after a tap
  // can synthesize mouseleave and mouseenter on two different tags.
  const touch = 'pointerType' in event && event.pointerType === 'touch';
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

.tag-buffs-description {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.tag-buffs-list {
  display: grid;
  grid-template-columns: auto auto auto;
  padding: 3px 10px;
  margin: 0;
  list-style: none;
  font: bold 16px / 1.1 Ubuntu, sans-serif;
  text-shadow: none;
}

.tag-buffs-row {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
  place-items: center start;
  column-gap: 6px;
  padding: 7px 0;
  margin: 0;

  + .tag-buffs-row {border-top: 1px solid #394353;}

  :deep(.card-row), .tag-buffs-condition {
    display: flex;
    align-items: center;
  }

  :deep(.card-item-container) {margin: 0;}
  :deep(.card-resource-tag) {filter: none;}
  :deep(.card-minus), :deep(.card-plus) {filter: invert(1);}
  :deep(.card-no-tags) {color: #171c25;}

  .tag-buffs-condition {justify-self: end;}
  .tag-buffs-separator {color: #b7c3d6; font-size: 22px; justify-self: center;}
  .shield-icon {position: static;}
  .tag-cards, img {width: 30px; height: 30px; background-size: contain; object-fit: contain;}
}

@media (max-width: 500px) {
  .tag-buffs-list {zoom: 0.85;}
}
</style>
