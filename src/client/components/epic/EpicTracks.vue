<template>
  <div class="epic-tracks">
    <div v-for="row in rows" :key="row.kind" :class="['track', row.kind]">
      <div class="track-heading">
        <img :src="'assets/global-parameters/' + row.kind + '.png'" alt="">
        <span>{{ $t(row.label) }}</span>
        <strong>{{ row.current }}{{ row.unit }}</strong>
      </div>
      <div class="ticks">
        <div v-for="level in row.levels" :key="level.value" class="tick"
          :class="{'reached': level.reached, 'major': level.major}"
          :aria-current="level.isActive ? 'step' : undefined" :title="level.title">
          <span>{{ level.strValue }}</span>
          <img v-if="level.bonus" :src="bonusIcons[level.bonus]" :alt="level.description">
        </div>
      </div>
    </div>
    <div class="track oceans">
      <div class="track-heading">
        <img src="assets/tiles/ocean.png" alt="">
        <span>{{ $t('Oceans') }}</span>
        <strong>{{ oceans }} / {{ oceanMax }}</strong>
      </div>
      <div class="water" aria-hidden="true">
        <i v-for="n in oceanMax" :key="n" :class="{reached: n <= oceans}"></i>
      </div>
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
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
    const levels = values.toReversed().map((level) => {
      const rewards = bonuses.filter((bonus) => bonus.value === level.value);
      const description = rewards.map(describe).join(' · ');
      // On compact scales a nearby bonus takes the place of a regular numbered mark.
      const major = rewards.length > 0 || (level.value % track.interval === 0 &&
        !bonuses.some((bonus) => Math.abs(bonus.value - level.value) < 3 * step));
      const title = level.strValue + track.unit;
      return {
        ...level,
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
  flex: 0 0 100%;
  min-width: 0;
  display: grid;
  gap: 11px;
  padding-top: 5px;
  font: 600 13px / 1.2 "Segoe UI", sans-serif;
  font-variant-numeric: tabular-nums;
  color: #e6ecf6;
}

.temperature {
  --accent: #ff9865;
}

.oxygen {
  --accent: #75e2c1;
}

.venus {
  --accent: #ffcf6a;
}

.oceans {
  --accent: #72caff;
}

.track {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.track-heading {
  flex: 0 0 198px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.track-heading img {
  width: 23px;
  height: 28px;
  object-fit: contain;
}

.track-heading strong {
  margin-left: auto;
  color: var(--accent);
  font-size: 17px;
  white-space: nowrap;
}

.ticks, .water {
  flex: 1;
  display: flex;
  gap: 2px;
  min-width: 0;
  container-type: inline-size;
}

.tick {
  flex: 1;
  min-width: 0;
  position: relative;
  text-align: center;
  line-height: 29px;
  font-size: clamp(11px, 1cqw, 14px);
  color: #cdd8e4;
  border-radius: 4px;
  background: linear-gradient(#303e50, #253143);
  box-shadow: inset 0 1px #ffffff18, inset 0 -3px #0002;
}

.tick.reached {
  color: #fff;
  background: color-mix(in srgb, var(--accent) 32%, #15202d);
  box-shadow: inset 0 -3px color-mix(in srgb, var(--accent) 75%, transparent);
}

.tick[aria-current] {
  z-index: 1;
  background: var(--accent);
  color: #101923;
  font-weight: 800;
  box-shadow: inset 0 0 0 1px #ffffff85, 0 0 9px color-mix(in srgb, var(--accent) 40%, transparent);
}

.tick img {
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  width: 16px;
  height: 16px;
  object-fit: contain;
  filter: drop-shadow(0 1px 2px #000);
}

.tick:hover {
  outline: 1px solid var(--accent);
  z-index: 2;
}

.water i {
  flex: 1;
  height: 13px;
  background: #24394e;
  border: 1px solid #38536c;
  border-radius: 3px;
  transform: skewX(-12deg);
}

.water .reached {
  background: linear-gradient(#75d8ff, #2e8adb);
  border-color: #6dc8f8;
}

@container (width < 710px) {
  .track {
    flex-wrap: wrap;
    row-gap: 10px;
  }

  .track-heading, .ticks, .water {
    flex-basis: 100%;
  }
}

/* Keep every step equally wide even when only the principal graduations fit. */
@container (width < 940px) {
  .tick {
    height: 12px;
    margin: 6px 0 15px;
    border-radius: 2px;
    font-size: 11px;
  }

  .tick img {
    top: -12px;
  }

  .tick span {
    display: none;
  }

  .tick:is(.major, :first-child, :last-child) span {
    display: block;
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    line-height: 1.15;
    color: #c9d5e0;
  }

  .tick:first-child span {
    left: 0;
    transform: none;
  }

  .tick:last-child span {
    left: auto;
    right: 0;
    transform: none;
  }

  .tick[aria-current] span {
    color: var(--accent);
  }
}
</style>
