<template>
  <div class="epic-tracks">
    <div class="track-summary">
      <div v-for="row in rows" :key="row.kind" :class="['track-heading', row.kind]">
        <img :src="'assets/global-parameters/' + row.kind + '.png'" alt="">
        <span>{{ $t(row.label) }}</span>
        <strong>{{ row.current }}{{ row.unit }}</strong>
      </div>
      <div class="track-heading oceans">
        <img src="assets/tiles/ocean.png" alt="">
        <span>{{ $t('Oceans') }}</span>
        <strong>{{ oceans }} / {{ oceanMax }}</strong>
      </div>
      <slot></slot>
    </div>
    <svg class="track-rings" viewBox="0 0 1440 960">
      <defs>
        <linearGradient v-for="(colors, kind) in gradients" :key="kind" :id="prefix + kind" gradientUnits="userSpaceOnUse" x1="60" x2="1380">
          <stop v-for="(color, index) in colors" :key="color" :offset="index / (colors.length - 1)" :stop-color="color" />
        </linearGradient>
      </defs>
      <g v-for="row in rows" :key="row.kind" :class="['track', row.kind]" :aria-label="$t(row.label)">
        <g v-for="level in row.levels" :key="level.value" class="tick"
          :class="{'reached': level.reached, 'major': level.major}"
          :aria-current="level.isActive ? 'step' : undefined" :aria-label="level.title" :title="level.title">
          <path :d="level.cell.path" :fill="'url(#' + prefix + row.kind + ')'" />
          <text :x="level.cell.x" :y="level.cell.y" :transform="level.cell.rotate">{{ level.strValue }}</text>
          <image v-if="level.bonus" :href="bonusIcons[level.bonus]" :x="level.cell.x - 11" :y="level.cell.bonusY - 11"
            width="22" height="22" :aria-label="level.description" />
        </g>
      </g>
      <g class="track water" :aria-label="$t('Oceans')">
        <g v-for="(cell, index) in water" :key="index" class="step" :class="{reached: index < oceans}"
          :aria-current="index + 1 === oceans ? 'step' : undefined">
          <path :d="cell.path" :fill="'url(#' + prefix + 'water)'" />
          <text :x="cell.x" :y="cell.y" :transform="cell.rotate">{{ index + 1 }}</text>
        </g>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import {computed, useId} from 'vue';
import {DEFAULT_GLOBAL_PARAMETERS, type GlobalParametersConfig, type ParameterBonus} from '@/common/GlobalParameterConfig';
import {translateText as t} from '@/client/directives/i18n';
import {parameterBonusDescription} from '@/client/utils/parameterBonusDescription';

type Level = {value: number, strValue: string, isActive: boolean};
const props = defineProps<{
  temperature: ReadonlyArray<Level>;
  oxygen: ReadonlyArray<Level>;
  venus?: ReadonlyArray<Level>;
  parameters?: GlobalParametersConfig;
  oceans: number;
  oceanMax: number;
}>();

const prefix = useId();
const gradients = {
  oxygen: ['#552937', '#805044', '#926646', '#507891', '#167ab0'],
  temperature: ['#182cbd', '#4022aa', '#89229c', '#ba145a', '#c02923'],
  venus: ['#956026', '#b88023', '#95672b'],
  water: ['#12548a', '#107da1', '#09669c'],
};

// The 1440 × 960 frame shares its centre with the 1240-wide map. Use the same
// ellipse for the segment boundaries and label centres so a different step count fits.
function segment(index: number, count: number, side: -1 | 1, inner: boolean) {
  const rx = inner ? 664 : 706;
  const ry = inner ? 397 : 445;
  const half = inner ? 13 : 18;
  // Keep the end cells of the inner arcs clear of the rounded Classic board.
  const span = (inner ? 40 : 68) * Math.PI / 180;
  function angle(position: number) {
    const t = 2 * position / count - 1;
    // Allow extra angular room at the steep ends of the oval.
    return span * t * (0.82 + 0.18 * t * t);
  }
  function point(a: number, offset: number) {
    return [720 + (rx + offset) * Math.sin(a), 480 + side * (ry + offset) * Math.cos(a)];
  }
  const a = angle(index);
  const b = angle(index + 1);
  const mid = angle(index + 0.5);
  const [x, y] = point(mid, 0);
  const rotation = Math.atan2(-side * ry * Math.sin(mid), rx * Math.cos(mid)) * 180 / Math.PI;
  const sweep = side === 1 ? 0 : 1;
  const path = `M${point(a, half)} A${rx + half} ${ry + half} 0 0 ${sweep} ${point(b, half)} ` +
    `L${point(b, -half)} A${rx - half} ${ry - half} 0 0 ${1 - sweep} ${point(a, -half)} Z`;
  return {x, y, path, rotate: `rotate(${rotation} ${x} ${y})`, bonusY: y - side * (inner ? 25 : 31)};
}

const water = computed(() => Array.from({length: props.oceanMax}, (_, i) => segment(props.oceanMax - i - 1, props.oceanMax, 1, true)));

const bonusIcons: Record<ParameterBonus['kind'], string> = {
  heatProduction: 'assets/resources/heat.png',
  ocean: 'assets/tiles/ocean.png',
  temperature: 'assets/global-parameters/temperature.png',
  card: 'assets/resources/card.png',
  tr: 'assets/resources/tr.png',
};

function describe(bonus: ParameterBonus) {
  if (bonus.kind === 'card') {
    return `${t('Project Cards')} +${bonus.amount}`;
  }
  if (bonus.kind === 'tr') {
    return `${t('TR')} +${bonus.amount}`;
  }
  return parameterBonusDescription(bonus);
}

const rows = computed(() => {
  const params = props.parameters ?? DEFAULT_GLOBAL_PARAMETERS;
  const tracks = [
    {kind: 'temperature', label: 'Temperature', unit: ' °C', interval: 5},
    {kind: 'oxygen', label: 'Oxygen', unit: '%', interval: 2.5},
    {kind: 'venus', label: 'Venus', unit: '%', interval: 10},
  ] as const;
  return tracks.flatMap((track) => {
    const values = props[track.kind];
    if (!values) {
      return [];
    }
    const {bonuses, step} = params[track.kind];
    const current = values.find((level) => level.isActive);
    const levels = values.toReversed().map((level, index) => {
      const rewards = bonuses.filter((bonus) => bonus.value === level.value);
      const description = rewards.map(describe).join(' · ');
      // On compact scales a nearby bonus takes the place of a regular numbered mark.
      const major = rewards.length > 0 || (level.value % track.interval === 0 &&
        !bonuses.some((bonus) => Math.abs(bonus.value - level.value) < 3 * step));
      const title = level.strValue + track.unit;
      return {
        ...level,
        cell: segment(index, values.length, track.kind === 'temperature' ? 1 : -1, track.kind === 'venus'),
        reached: current !== undefined && level.value < current.value,
        major,
        bonus: rewards[0]?.kind,
        description,
        title: description ? `${title} · ${description}` : title,
      };
    });
    return [{...track, levels, current: current?.strValue}];
  });
});
</script>

<style scoped>
.epic-tracks {
  display: contents;
}

.track-summary {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding: 4px 8px 10px;
  border-bottom: 1px solid #806c5d;
  font: 15px / 1.2 Prototype, sans-serif;
  color: #f3eadc;
}

.track-heading {
  display: flex;
  align-items: center;
  gap: 7px;
}

.track-heading img {
  width: 23px;
  height: 27px;
  object-fit: contain;
}

.track-heading strong {
  color: #ffca8d;
  font-size: 19px;
  white-space: nowrap;
  font-weight: normal;
}

.track-heading.oxygen strong {
  color: #ffe599;
}

.track-heading.oceans strong {
  color: #83d6ff;
}

.track-rings {
  grid-area: 2 / 1;
  width: 100%;
  display: block;
  overflow: visible;
  pointer-events: none;
  filter: drop-shadow(0 2px 3px #000b);
}

.track path {
  stroke: #dacaba;
  stroke-width: 1.4;
  stroke-linejoin: round;
  pointer-events: auto;
}

.track text {
  fill: #fff;
  text-anchor: middle;
  dominant-baseline: central;
  font: 18px Prototype, sans-serif;
  paint-order: stroke;
  stroke: #25172e80;
  stroke-width: 2px;
}

.oxygen text {
  fill: #fff0bc;
  font-size: 20px;
}

.water text, .venus text {
  font-size: 16px;
}

.track image {
  filter: drop-shadow(0 1px 2px #000);
}

.track .reached path {
  stroke: #fff7da;
  stroke-width: 2;
}

.track .step:not(.reached) path {
  fill: #263c4a;
  stroke: #819ba9;
}

.track .step:not(.reached) text {
  fill: #a7bdc8;
}

.track [aria-current] path {
  fill: #fff7d7;
  stroke: #ffbc35;
  stroke-width: 3;
}

.track [aria-current] text {
  fill: #1b1423;
  stroke: none;
  font-weight: bold;
}

.track path:hover {
  stroke: #fff;
  stroke-width: 3;
}

@container (width < 950px) {
  .track-summary {
    gap: 6px 12px;
    font-size: 13px;
  }

  .track-heading strong {
    font-size: 15px;
  }

  .tick:not(.major, :first-child, :last-child, [aria-current]) text {
    display: none;
  }

  .track text {
    font-size: 21px;
  }
}

@container (width < 600px) {
  .track-summary {
    justify-content: center;
  }

  .track-heading span, .step:not([aria-current]) text {
    display: none;
  }

  .track [aria-current] path {
    stroke-width: 5;
  }
}
</style>
