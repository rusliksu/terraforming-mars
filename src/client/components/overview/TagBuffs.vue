<template>
  <TradeFleet v-if="fleet" :fleet="fleet"><slot></slot></TradeFleet>
  <SynergyTooltip v-else :enabled="enabled" :hasBadge="hasBadge || !needsHint" popupClass="tag-buffs-popup" :class="{'tag-buffs-toggle': enabled, 'space-event': spaceEvent, 'shared-tag': !!badge}">
    <span v-if="badge" class="space-event-card" :class="{'space-event-offset': hasBadge || needsHint}" :data-effect="badge.icon" aria-hidden="true">
      <img v-if="badge.icon !== 'card'" :src="effectIcon(badge)" alt="">
      <b v-if="badgeCount > 1">{{ badgeCount }}</b>
    </span>
    <slot></slot>
    <span v-if="protectedTag" class="tag-protection shield-icon" :data-test="'protection-' + label" role="img" :aria-label="$t('protected')"></span>
    <PointsPerTag v-if="score" :points="score" />
    <template #popup>
      <section v-if="score" class="tag-score">
        <div class="tag-score-line tag-score-heading">
          <span>{{ $t(score.title) }}</span>
          <b v-if="score.total !== undefined" class="card-impact-vp">{{ score.total }} {{ $t('VP') }}</b>
        </div>
        <template v-if="score.next !== undefined">
          <div v-if="!score.adjacent || score.sources.length > 1" class="tag-score-line tag-score-next">
            <span>{{ $t(score.nextLabel) }}</span>
            <b :class="{'tag-score-loss': score.next < 0}">{{ score.next > 0 ? '+' : '' }}{{ score.next }} {{ $t('VP') }}</b>
          </div>
          <div v-if="score.adjacent" class="tag-score-line tag-score-next">
            <span>{{ $t('If placed adjacent') }}</span><b>+{{ score.adjacent }} {{ $t('VP') }}</b>
          </div>
        </template>
        <div v-for="(row, index) in score.sources" :key="index" class="tag-score-line tag-score-source">
          <div>
            <span>{{ $t(row.name) }}</span>
            <small v-if="row.scope || row.per > 1 || row.each > 1 || row.current === undefined">{{ scoreRule(row) }}</small>
          </div>
          <b v-if="row.current !== undefined">{{ row.current }} {{ $t('VP') }}</b>
        </div>
      </section>
      <span v-else class="tag-buffs-description">{{ $t(label) }}</span>
      <ul v-if="sources.length" class="tag-buffs-list card-synergy" aria-hidden="true">
        <li v-for="{buff, image, key, plain} in sources" :key="key" class="tag-buffs-row" :class="{'tag-buffs-plain': plain}" data-test="tag-buffs-row">
          <span class="tag-buffs-source">
            <span>{{ $t(buff.source) }}</span>
            <small v-if="buff.duration">{{ $t(buff.duration) }}</small>
          </span>
          <template v-if="buff.shared">
            <div class="tag-buffs-icons space-event-rule">
              <div>
                <small>{{ $t('Any player') }}</small>
                <div class="shared-tags">
                  <template v-for="(item, i) in buff.icons.condition" :key="i">
                    <small v-if="i && buff.shared.match === 'either'">{{ $t('or') }}</small>
                    <CardRowData :rowData="[item]" />
                  </template>
                </div>
              </div>
              <span class="card-red-arrow"></span>
              <div>
                <small>{{ $t('Card owner') }}</small>
                <div class="space-event-draw" :data-effect="buff.shared.icon">
                  <img :src="effectIcon(buff.shared)" alt="">
                  <span>{{ $t(buff.shared.reward) }}</span>
                </div>
              </div>
            </div>
            <div v-if="buff.shared.note" class="shared-note">{{ $t(buff.shared.note) }}</div>
            <div v-if="buff.shared.playerBonus" class="shared-note">
              <strong>{{ $t('Player who played the card') }}</strong>
              {{ $t(buff.shared.playerBonus) }}
            </div>
          </template>
          <div v-else-if="!buff.explainAction || buff.icons.condition.length || buff.icons.result.length" class="tag-buffs-icons">
            <template v-if="!plain">
              <div class="tag-buffs-condition">
                <img v-if="image" :src="image" alt="">
                <span v-if="buff.minimum">≥</span>
                <CardRowData v-if="buff.icons.condition.length" :rowData="buff.icons.condition" />
              </div>
              <span v-if="buff.kind === 'action'" class="card-red-arrow"></span>
              <span v-else class="tag-buffs-separator">{{ buff.kind === 'substitution' ? '→' : '∶' }}</span>
            </template>
            <CardRowData v-if="buff.icons.result.length" :rowData="buff.icons.result" />
            <span v-else-if="buff.kind === 'protection'" class="shield-icon"></span>
          </div>
          <small v-if="buff.explainAction && buff.text" class="tag-action-text">{{ $t(buff.text) }}</small>
        </li>
      </ul>
      <span v-for="(buff, index) in buffs" :key="index" class="tag-buffs-description">
        {{ $t(buff.source) }}
        <template v-if="buff.shared">
          {{ $t('Any player') }} {{ buff.shared.tags.map(translateText).join(buff.shared.match === 'either' ? ' / ' : ' + ') }}
          → {{ $t('Card owner') }} {{ $t(buff.shared.reward) }}
          <template v-if="buff.shared.note">{{ $t(buff.shared.note) }}</template>
          <template v-if="buff.shared.playerBonus">{{ $t('Player who played the card') }} {{ $t(buff.shared.playerBonus) }}</template>
        </template>
        <template v-else>{{ buff.text ? $t(buff.text) : '' }}</template>
        <template v-if="buff.duration"> {{ $t(buff.duration) }}</template>
      </span>
    </template>
  </SynergyTooltip>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import SynergyTooltip from '@/client/components/overview/SynergyTooltip.vue';
import PointsPerTag from '@/client/components/overview/PointsPerTag.vue';
import TradeFleet from '@/client/components/overview/TradeFleet.vue';
import {TradeFleetDetails} from '@/client/components/overview/playerTagDetails';
import CardRowData from '@/client/components/card/CardRowData.vue';
import {needsTagHint, Synergy} from '@/client/components/overview/tagBuffs';
import {TagScore} from '@/client/components/overview/tagScores';
import {translateText} from '@/client/directives/i18n';
import {Tag} from '@/common/cards/Tag';
import {SharedTagEffect} from './sharedTagEffects';
import {ColonyName} from '@/common/colonies/ColonyName';
import {PartyName} from '@/common/turmoil/PartyName';

const props = defineProps<{
  buffs: ReadonlyArray<Synergy>;
  label: string;
  hasBadge?: boolean;
  score?: TagScore;
  fleet?: TradeFleetDetails;
}>();

const spaceEvent = computed(() => props.buffs.some((buff) => buff.shared?.match === 'space-event'));
const badges = computed(() => props.buffs.flatMap(({shared}) =>
  shared && (shared.match !== 'space-event' || props.label === Tag.EVENT) ? [shared] : []));
const badgeCount = computed(() => badges.value.length);
const badge = computed(() => badges.value.find((effect) => effect.icon === 'disease') ?? badges.value[0]);

function effectIcon({icon}: SharedTagEffect): string {
  if (icon === 'colony') {
    return '/assets/tiles/colony.png';
  }
  const image = icon === 'production' ? 'megacredit' : icon === 'reveal' ? 'card' : icon;
  return '/assets/resources/' + image + '.png';
}

const protectedTag = computed(() => props.buffs.some((buff) => buff.kind === 'protection'));
const needsHint = computed(() => props.buffs.some(needsTagHint));
const enabled = computed(() => !!props.score || props.buffs.length > 0);

function scoreRule(row: TagScore['sources'][number]): string {
  const parts: Array<string> = [];
  if (row.scope) {
    parts.push(translateText(row.scope));
  }
  if (row.scope && row.count !== undefined) {
    parts.push(row.remaining ? `${row.count} / ${row.count + row.remaining}` : String(row.count));
  } else {
    if (row.each && (!row.scope || row.current === undefined)) {
      parts.push(`${row.each} ${translateText('VP')} / ${row.per}`);
    }
    if (row.remaining) {
      parts.push(`${translateText('Still needed')} ${row.remaining}`);
    }
  }
  return parts.join(' · ');
}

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
.space-event-card {
  position: absolute;
  z-index: 10;
  pointer-events: none;
  top: -2px;
  right: 0;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 18px;
  aspect-ratio: 0.74 / 1;
  border: 1.5px solid #cce5ff;
  border-radius: 3px;
  background: linear-gradient(145deg, #375077, #10182b 75%);
  box-shadow: 0 1px 3px #000;

  img {width: 90%; max-height: 100%; object-fit: contain;}
  &[data-effect="disease"] {background: #9c2528; border-color: #ffaca5;}
  &[data-effect="disease"] img {filter: hue-rotate(-48deg);}
  &[data-effect="production"] {background: #8e542d; border-color: #f0bf91;}

  b {
    position: absolute;
    top: -5px;
    right: -5px;
    min-width: 13px;
    text-align: center;
    border-radius: 50%;
    color: #122036;
    background: #e2f1ff;
    font: bold 11px / 13px Ubuntu, sans-serif;
    text-shadow: none;
  }

  &[data-effect="card"]::before {
    content: "";
    width: 95%;
    aspect-ratio: 1 / 1;
    background: linear-gradient(#fff5b2, #ffcc0e 60%, #ffb400);
    clip-path: polygon(50% 0, 58% 34%, 86% 13%, 66% 42%, 100% 50%, 66% 58%, 86% 86%, 58% 66%, 50% 100%, 42% 66%, 14% 86%, 34% 58%, 0 50%, 34% 42%, 14% 13%, 42% 34%);
  }

  &.space-event-offset {top: -9px; left: -3px; right: auto;}
}

.players-table-cell--tag .space-event-card {top: 0; width: 15px;}
.players-table-tag-strip-item .space-event-card {
  position: static;
  order: 1;
  flex: none;
  width: 12px;
  border-width: 1px;
}

.space-event-draw {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 15px;
  max-width: 138px;
  white-space: normal;

  &[data-effect="disease"] {color: #ffaaa6;}
  &[data-effect="production"] img {background: #905533; padding: 3px; border-radius: 3px;}
}

.shared-tags {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.shared-note {
  box-sizing: border-box;
  width: 244px;
  max-width: 100%;
  padding: 6px 8px;
  background: #242d3b;
  border-radius: 5px;
  font: 13px / 1.3 Ubuntu, sans-serif;
  text-align: center;
  white-space: normal;
  color: #e1e9f4;

  strong {display: block; color: #a4e7cd; margin-bottom: 3px;}
}

.space-event-rule {
  text-align: center;

  small {display: block; margin-bottom: 5px;}
  :deep(.card-row) {justify-content: center;}
  .card-red-arrow {margin-top: 18px;}
}

.tag-protection {
  position: absolute;
  z-index: 10;
  background-size: contain;
  filter: invert(1) drop-shadow(0 1px 1px #000) drop-shadow(0 0 1px #000);
  pointer-events: none;
}

.tag-and-discount .tag-protection {
  inset: 17px auto auto -5px;
  width: 20px;
  height: 20px;
}

.tag-score {
  box-sizing: border-box;
  width: min(250px, calc(100vw - 24px));
  max-width: 100%;
  padding: 10px 12px;
  display: grid;
  gap: 10px;
  font: 500 14px / 1.25 Ubuntu, sans-serif;
  text-shadow: none;
  white-space: normal;
  overflow-wrap: anywhere;

  + .tag-buffs-list {border-top: 1px solid #394353;}
}

.tag-score-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  b {flex: none; white-space: nowrap;}
}

.tag-score-heading {
  font-size: 17px;
  font-weight: bold;
}

.tag-score-next {
  b {color: #78dbbb; font-size: 15px;}
  .tag-score-loss {color: #ff9a87;}
}

.tag-score-source {
  color: #c8dcf3;

  :not(.tag-score-source) + & {
    border-top: 1px solid #394353;
    padding-top: 10px;
  }

  b {color: #f4ce69;}
  small {display: block; margin-top: 3px; color: #b7c3d6; font-size: 12px;}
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
  padding: 3px 10px;
  margin: 0;
  list-style: none;
  font: bold 16px / 1.1 Ubuntu, sans-serif;
  text-shadow: none;
}

.tag-buffs-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 7px 0;
  margin: 0;

  .tag-buffs-source {
    max-width: 240px;
    color: #b7dafb;
    font: 600 14px / 1.2 Ubuntu, sans-serif;
    text-align: center;
    white-space: normal;
    overflow-wrap: anywhere;

    small {
      display: block;
      margin-top: 3px;
      color: #eef0f5;
      font-weight: normal;
    }
  }

  + .tag-buffs-row {border-top: 1px solid #394353;}

  .tag-buffs-icons, :deep(.card-row), .tag-buffs-condition {
    display: flex;
    align-items: center;
  }

  .tag-buffs-icons {gap: 5px;}
  .tag-action-text {
    max-width: 242px;
    font: 14px / 1.35 Ubuntu, sans-serif;
    white-space: normal;
    text-align: left;
  }
  :deep([class*="card-text-size--"]) {color: inherit; margin: 0 2px;}
  :deep(.card-item-container) {margin: 0;}
  :deep(.card-resource-tag) {filter: none;}
  :deep(.card-minus), :deep(.card-plus) {filter: invert(1);}
  :deep(.card-no-tags) {color: #171c25;}

  .tag-buffs-separator {color: #b7c3d6; font-size: 22px;}
  .shield-icon {position: static;}
  img {width: 30px; height: 30px; flex: none; background-size: contain; object-fit: contain;}
}

.tag-buffs-plain {
  flex-direction: row;
  justify-content: center;
}

@media (max-width: 500px) {
  .tag-buffs-list {zoom: 0.85;}
}
</style>
