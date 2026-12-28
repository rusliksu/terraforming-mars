<template>
  <SynergyTooltip :enabled="buffs.length > 0" :hasBadge="hasBadge" popupClass="tag-buffs-popup" :class="{'tag-buffs-toggle': buffs.length}">
    <slot></slot>
    <template #popup>
      <span class="tag-buffs-description">{{ $t(label) }}</span>
      <ul class="tag-buffs-list card-synergy" aria-hidden="true">
        <li v-for="{buff, image, key, plain} in sources" :key="key" class="tag-buffs-row" :class="{'tag-buffs-plain': plain}" data-test="tag-buffs-row">
          <span class="tag-buffs-source">{{ $t(buff.source) }}</span>
          <template v-if="!plain">
            <div class="tag-buffs-condition">
              <img v-if="image" :src="image" alt="">
              <span v-if="buff.minimum">≥</span>
              <CardRowData v-if="buff.icons.condition.length" :rowData="buff.icons.condition" />
            </div>
            <span v-if="buff.kind === 'action'" class="card-red-arrow"></span>
            <span v-else-if="buff.kind === 'fleet'" class="tag-buffs-separator">+</span>
            <span v-else class="tag-buffs-separator">{{ buff.kind === 'substitution' ? '→' : '∶' }}</span>
          </template>
          <CardRowData v-if="buff.icons.result.length" :rowData="buff.icons.result" />
          <span v-else-if="buff.kind === 'protection'" class="shield-icon"></span>
          <span v-else-if="buff.points" class="card-impact-vp">{{ buff.points }} {{ $t('VP') }}</span>
        </li>
      </ul>
      <span v-for="(buff, index) in buffs" :key="index" class="tag-buffs-description">
        {{ $t(buff.source) }} {{ buff.text ? $t(buff.text) : '' }}
      </span>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import CardRowData from '@/client/components/card/CardRowData.vue';
import {Synergy} from '@/client/components/overview/tagBuffs';
import {ColonyName} from '@/common/colonies/ColonyName';
import {PartyName} from '@/common/turmoil/PartyName';

const props = defineProps<{
  buffs: ReadonlyArray<Synergy>;
  label: string;
  hasBadge?: boolean;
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
    const image = sourceImage(buff.source);
    const plain = !image && !buff.kind && !buff.icons.condition.length;
    return [{buff, key, image, plain}];
  });
});
</script>

<style scoped lang="less">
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
  gap: 5px 6px;
  padding: 7px 0;
  margin: 0;

  .tag-buffs-source {
    grid-column: 1 / -1;
    justify-self: center;
    max-width: 240px;
    color: #b7dafb;
    font: 600 14px / 1.2 Ubuntu, sans-serif;
    text-align: center;
    white-space: normal;
    overflow-wrap: anywhere;
  }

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
  img {width: 30px; height: 30px; background-size: contain; object-fit: contain;}
}

.tag-buffs-plain {
  display: flex;
  justify-content: center;
}

@media (max-width: 500px) {
  .tag-buffs-list {zoom: 0.85;}
}
</style>
