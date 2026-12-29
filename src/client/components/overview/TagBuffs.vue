<template>
  <TradeFleet v-if="fleet" :fleet="fleet"><slot></slot></TradeFleet>
  <SynergyTooltip v-else :enabled="enabled" :hasBadge="hasBadge || !buffs.length" popupClass="tag-buffs-popup" :class="{'tag-buffs-toggle': enabled}">
    <slot></slot>
    <PointsPerTag v-if="score" :points="score" />
    <template #popup>
      <section v-if="score" class="tag-score">
        <div class="tag-score-heading">{{ $t(score.title) }}</div>
        <div v-if="score.total !== undefined" class="tag-score-line tag-score-current">
          <span>{{ $t('Total now') }}</span>
          <b class="card-impact-vp">{{ score.total }} {{ $t('VP') }}</b>
        </div>
        <div v-for="forecast in forecasts" :key="forecast.label" class="tag-score-line tag-score-next">
          <span>{{ $t(forecast.label) }}</span>
          <b :class="{'tag-score-loss': forecast.delta < 0, 'tag-score-unchanged': forecast.delta === 0}">
            {{ forecast.total }} {{ $t('VP') }}<template v-if="forecast.delta"> ({{ forecast.delta > 0 ? '+' : '' }}{{ forecast.delta }})</template>
          </b>
        </div>
        <small v-if="forecasts.length" class="tag-score-scope">{{ $t('Only cards already in play') }}</small>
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
          <span class="tag-buffs-source">{{ $t(buff.source) }}</span>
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
import PointsPerTag from '@/client/components/overview/PointsPerTag.vue';
import TradeFleet from '@/client/components/overview/TradeFleet.vue';
import {TradeFleetDetails} from '@/client/components/overview/playerTagDetails';
import CardRowData from '@/client/components/card/CardRowData.vue';
import {Synergy} from '@/client/components/overview/tagBuffs';
import {TagScore} from '@/client/components/overview/tagScores';
import {translateText} from '@/client/directives/i18n';
import {ColonyName} from '@/common/colonies/ColonyName';
import {PartyName} from '@/common/turmoil/PartyName';

const props = defineProps<{
  buffs: ReadonlyArray<Synergy>;
  label: string;
  hasBadge?: boolean;
  score?: TagScore;
  fleet?: TradeFleetDetails;
}>();

const enabled = computed(() => !!props.score || props.buffs.length > 0);

const forecasts = computed(() => {
  const score = props.score;
  if (score?.total === undefined || score.next === undefined) {
    return [];
  }
  const rows = [];
  if (!score.adjacent || score.sources.length > 1) {
    rows.push({label: score.nextLabel, total: score.total + score.next, delta: score.next});
  }
  if (score.adjacent) {
    const delta = score.next + score.adjacent;
    rows.push({label: 'If placed adjacent', total: score.total + delta, delta});
  }
  return rows;
});

function scoreRule(row: TagScore['sources'][number]): string {
  const parts: Array<string> = [];
  if (row.scope) {
    parts.push(translateText(row.scope));
  }
  if (row.per === 1 && row.count !== undefined && row.count * row.each === row.current) {
    parts.push(`${row.count} × ${row.each} ${translateText('VP')}`);
  } else if (row.scope && row.count !== undefined) {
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
.tag-score {
  box-sizing: border-box;
  width: min(276px, calc(100vw - 24px));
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

.tag-score-current {font-size: 16px;}

.tag-score-scope {
  margin-top: -6px;
  color: #b7c3d6;
  font-size: 12px;
}

.tag-score-next {
  b {color: #78dbbb; font-size: 15px;}
  .tag-score-loss {color: #ff9a87;}
  .tag-score-unchanged {color: #c8dcf3;}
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
