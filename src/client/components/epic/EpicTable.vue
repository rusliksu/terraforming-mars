<template>
  <svg class="epic-map" viewBox="0 0 1800 1100" xmlns="http://www.w3.org/2000/svg" role="img" :aria-label="t('Regional overview')">
    <defs>
      <radialGradient id="rift-space" cy="52%" r="72%"><stop stop-color="#284050" /><stop offset="1" stop-color="#07131e" /></radialGradient>
      <radialGradient id="rift-mars" cx="45%" cy="38%" r="62%">
        <stop stop-color="#e19a63" /><stop offset=".62" stop-color="#a24d31" /><stop offset=".91" stop-color="#683129" /><stop offset="1" stop-color="#351e21" />
      </radialGradient>
      <radialGradient id="rift-moon" cx="35%" cy="28%" r="70%"><stop stop-color="#b9c9d4" /><stop offset="1" stop-color="#354455" /></radialGradient>
      <radialGradient id="rift-venus" cx="32%" cy="28%" r="75%"><stop stop-color="#ffe496" /><stop offset=".6" stop-color="#cd7e38" /><stop offset="1" stop-color="#773723" /></radialGradient>
      <radialGradient id="rift-mercury" cx="32%" cy="25%" r="70%"><stop stop-color="#cbb5a0" /><stop offset=".64" stop-color="#837163" /><stop offset="1" stop-color="#2e2a2a" /></radialGradient>
      <clipPath id="rift-disc"><ellipse rx="556" ry="298" /></clipPath>
      <clipPath id="rift-cloud"><circle r="149" /></clipPath>
      <g id="rift-0"><path d="M0 -10 L9 0 0 10 -9 0Z" fill="#141c26" stroke="#fff1d2" stroke-width="1.5" /><path d="M0 -5 L4 0 0 5 -4 0Z" fill="#ffeeda" /></g>
      <g id="rift-1"><rect x="-8" y="-8" width="16" height="16" rx="3" fill="#ffb664" stroke="#592e16" stroke-width="2" /><path d="M-5 0H5" stroke="#532911" stroke-width="3" /></g>
      <g id="rift-2"><path d="M-6 7 Q-13 -6 9 -9 Q11 9 -6 7" fill="#a4ed82" stroke="#135639" stroke-width="2" /><path d="M-8 9L3 -3" stroke="#135639" stroke-width="2" /></g>
      <g id="rift-3"><rect x="-7" y="-10" width="14" height="20" rx="2" fill="#f4f6e5" stroke="#3e464a" stroke-width="1.5" /><path d="M-4 -5H4M-4 -1H2" stroke="#435668" stroke-width="2" /></g>
      <g id="rift-4"><path d="M0 -10 Q-1 -5 -6 1 C-13 13 13 13 7 0 L4 -3 3 2Z" fill="#ff793d" stroke="#79261c" stroke-width="2" /><path d="M0 -1Q6 6 0 8Q-4 5 0 -1" fill="#ffec90" /></g>
      <g id="rift-9"><path d="M0 -10L-7 2H-1L-3 11 8 -3H2L5 -10Z" fill="#faf47d" stroke="#503774" stroke-width="1.8" /></g>
    </defs>
    <rect width="1800" height="1100" fill="url(#rift-space)" />
    <circle v-for="n in 390" :key="n" :cx="(n * 773) % 1800" :cy="(n * n * 117 + 13 * n) % 1100" :r="n % 6 === 0 ? 1.65 : 0.9" fill="#9cc3da" opacity=".38" />
    <g transform="translate(40 43)">
      <circle r="15" fill="#ef8555" /><path d="M-20 8L20 -8" stroke="#ffe2a8" stroke-width="2.5" />
      <text x="30" y="8" class="heading">EPIC  /  {{ t('Epic Rift') }}</text>
      <text x="860" y="8" class="heading" text-anchor="middle">{{ t('Epic parliament') }}</text>
      <text x="1718" y="8" class="heading" text-anchor="end">{{ t('Generation') }}  ·  {{ game.generation }}</text>
    </g>
    <path d="M30 76H1770 M30 226H1770" stroke="#547081" />
    <g v-for="(row, r) in parliament" :key="row.label" :transform="`translate(0 ${91 + r * 66})`" class="party-line">
      <text x="40" y="33" class="label" :fill="r ? '#b4c6ce' : '#f7bc84'">{{ t(row.label) }}</text>
      <g v-for="(seat, i) in row.seats" :key="seat.name" :transform="`translate(${243 + 255 * i} 0)`" class="party-seat">
        <rect width="244" height="54" rx="9" :fill="r ? '#122330' : '#20384b'" :stroke="seat.ruling || seat.emerging ? '#ffbd70' : '#405667'" :stroke-width="seat.ruling || seat.emerging ? 3 : 1" />
        <circle cx="21" cy="27" r="6" :fill="seat.ruling || seat.emerging ? '#ffbd70' : r ? '#557185' : '#84e7cf'" />
        <text x="37" y="33" font-size="18" font-weight="600" :fill="r ? '#b3c5d0' : '#fff7ea'">{{ t(seat.name) }}</text>
        <text v-if="seat.count !== undefined" x="228" y="33" text-anchor="end" :font-size="r ? 18 : 22" font-weight="700">{{ seat.count }}<template v-if="r">/{{ OPPOSITION_CAPACITY }}</template></text>
        <title>{{ t(seat.name) }} · {{ seat.ruling ? t('Ruling now') : seat.emerging ? t('Emerging party') : t(row.label) }}<template v-if="seat.count !== undefined"> · {{ t('Delegates in party') }}: {{ seat.count }}</template></title>
      </g>
    </g>
    <text v-if="!game.turmoil" x="900" y="162" text-anchor="middle">{{ t('No active module') }}</text>
    <g v-for="body in worlds" :key="body.id" :transform="`translate(${body.x} ${body.y})`" :data-world="body.id">
      <text :y="body.id === 'mars' ? -321 : -172" class="heading" text-anchor="middle">{{ t(body.label) }}  ·  {{ body.cells.length }}</text>
      <ellipse :rx="body.rx + 7" :ry="body.ry + 7" fill="none" :stroke="body.line" opacity=".62" />
      <ellipse :rx="body.rx" :ry="body.ry" :fill="`url(#rift-${body.id})`" />
      <g v-if="body.id === 'mars'" clip-path="url(#rift-disc)">
        <path d="M-600 -265Q-290 -340 -130 -165T170 -103T560 -187L595 -330H-620Z" fill="#f5cb92" opacity=".22" />
        <path d="M-580 132 Q-460 -120 -177 60T97 106T602 -38L612 320H-580Z" fill="#391e2d" opacity=".32" />
        <path d="M-540 -80 Q-290 74 -177 29T74 49T341 -102T580 -95" fill="none" stroke="#ffc975" stroke-width="30" opacity=".22" />
        <path v-for="k in 19" :key="k" :transform="`translate(0 ${k * 7})`" d="M-577 6Q-420 -60 -250 -9T90 116T600 -74" fill="none" stroke="#efbd89" opacity=".15" />
      </g>
      <g v-else-if="body.id === 'venus'" clip-path="url(#rift-cloud)" opacity=".19" transform="rotate(-20)">
        <path v-for="k in 9" :key="k" :transform="`translate(0 ${k * 34 - 170})`" d="M-170 -6Q-55 44 0 0 T178 11" stroke="#ffe3a2" fill="none" stroke-width="13" />
      </g>
      <g v-else fill="#31435b" opacity=".26"><circle cx="-63" cy="-50" r="49" /><circle cx="54" cy="46" r="46" /><circle cx="49" cy="-18" r="18" /></g>
      <g v-for="{space, x, y} in body.cells" :key="space.id" class="rift-hex" :transform="`translate(${x} ${y}) scale(${body.scale})`">
        <path d="M0 -31L27 -15.5V15.5L0 31L-27 15.5V-15.5Z" :fill="terrain(space)" :stroke="border(space, body.line)" :stroke-width="space.tileType === undefined ? 1.4 : 3.2" />
        <template v-if="space.tileType === undefined">
          <path v-if="space.highlight === 'volcanic'" d="M-10 -9L-4 -19 0 -14 5 -21 11 -9Z" fill="#ffb580" />
          <g v-for="(bonus, k) in space.bonus" :key="k" :transform="`translate(${(k - (space.bonus.length - 1) / 2) * 17} 3) scale(${space.bonus.length > 2 ? .72 : .94})`">
            <use v-if="icons.has(bonus)" :href="`#rift-${bonus}`" />
            <text v-else text-anchor="middle" y="5" font-size="12">{{ SpaceBonus[bonus]?.slice(0, 2) }}</text>
          </g>
        </template>
        <text v-else y="6" text-anchor="middle" font-size="18" font-weight="bold">{{ shortTile(space.tileType) }}</text>
        <title>{{ describe(space) }}</title>
      </g>
    </g>
    <g v-if="game.moon" transform="translate(36 660)">
      <g v-for="(line, i) in lunar" :key="line.label" :transform="`translate(0 ${i * 52})`">
        <text y="0" class="label">{{ t(line.label) }}</text><text x="272" y="0" text-anchor="end" class="count">{{ line.value }}</text>
        <path d="M0 16H272" stroke="#435364" stroke-width="6" /><path :d="`M0 16H${272 * Math.min(1, line.value / line.max)}`" stroke="#ccddeb" stroke-width="6" />
      </g>
    </g>
    <g v-if="game.venusPhase2" transform="translate(1625 640)">
      <text text-anchor="middle" class="label">{{ t('Venus') }}  ·  {{ game.venusScaleLevel }}%</text>
    </g>
    <g transform="translate(1625 767)" data-world="mercury">
      <ellipse rx="135" ry="41" transform="rotate(-20)" stroke="#6c7982" fill="none" />
      <circle r="80" fill="url(#rift-mercury)" stroke="#c6b3a5" />
      <g fill="#4c3932" stroke="#d5b79b" opacity=".55">
        <circle v-for="(crater,i) in craters" :key="i" :cx="crater[0]" :cy="crater[1]" :r="crater[2]" />
      </g>
      <text y="111" class="heading" text-anchor="middle">{{ t('Mercury') }}</text>
      <text y="132" font-size="15" fill="#b5c5ce" text-anchor="middle">{{ t('Reference only') }}</text>
    </g>
    <g transform="translate(40 842)">
      <g v-for="(key,i) in legend" :key="key" :transform="`translate(${i%3*104} ${Math.floor(i/3)*36})`">
        <use :href="`#rift-${key}`" /><text x="16" y="5" font-size="15">{{ t(bonusLabel(key)) }}</text>
      </g>
    </g>
    <g v-for="(track,i) in tracks" :key="track.label" :transform="`translate(${40+i*583} 936)`" class="rift-track">
      <rect width="552" height="88" rx="12" fill="#152939" stroke="#344e60" />
      <text x="21" y="36" class="label">{{ t(track.label) }}</text>
      <text x="532" y="36" text-anchor="end" class="count" :fill="track.color">{{ track.value }} / {{ track.max }}{{ track.unit }}</text>
      <rect v-for="n in track.steps" :key="n" :x="21+(n-1)*510/track.steps" y="56" :width="Math.max(1,510/track.steps-3)" height="13" rx="2"
        :fill="n <= track.filled ? track.color : '#415665'" :stroke="track.bonusTitles.get(n) ? '#f3efe6' : undefined">
        <title v-if="track.bonusTitles.has(n)">{{ track.min + n * track.step }}{{ track.unit }}: {{ track.bonusTitles.get(n) }}</title>
      </rect>
    </g>
    <g v-if="game.pathfinders" transform="translate(41 1068)">
      <text class="label" fill="#8eaabc">{{ t('Planetary progress') }}</text>
      <g v-for="(item, i) in planetary" :key="item.label" :transform="`translate(${337 + i * 283} 0)`">
        <circle cy="-7" r="7" :fill="item.color" /><text x="19" class="label">{{ t(item.label) }}</text>
        <text x="220" class="count" text-anchor="end">{{ item.value }}</text>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {translateText as t} from '@/client/directives/i18n';
import {MAXIMUM_HABITAT_RATE, MAXIMUM_MINING_RATE, MAXIMUM_LOGISTIC_RATE} from '@/common/constants';
import {SpaceBonus} from '@/common/boards/SpaceBonus';
import {SpaceType} from '@/common/boards/SpaceType';
import {TileType, tileTypeToString} from '@/common/TileType';
import {GameModel} from '@/common/models/GameModel';
import {PartyModel} from '@/common/models/TurmoilModel';
import {PartyName} from '@/common/turmoil/PartyName';
import {OPPOSITION_CAPACITY} from '@/common/turmoil/Types';
import {SpaceModel} from '@/common/models/SpaceModel';
import {DEFAULT_GLOBAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {parameterBonusDescription} from '@/client/utils/parameterBonusDescription';
import {projectHexes} from './epicOval';

const props = defineProps<{game: GameModel}>();
const worlds = computed(() => {
  const game = props.game;
  const maps = [
    {id: 'mars', label: 'Mars', x: 900, y: 586, rx: 556, ry: 298, line: '#ffc79e', scale: 1, cells: projectHexes(game.spaces, 'mars')},
  ];
  if (game.moon) {
    maps.push({id: 'moon', label: 'Moon', x: 175, y: 443, rx: 149, ry: 149, line: '#dce4ef', scale: 0.675, cells: projectHexes(game.moon.spaces, 'moon')});
  }
  if (game.venusPhase2) {
    maps.push({id: 'venus', label: 'Venus', x: 1625, y: 443, rx: 149, ry: 149, line: '#ffe5ae', scale: 0.675, cells: projectHexes(game.venusPhase2.spaces, 'venus')});
  }
  return maps;
});

const parliament = computed(() => {
  const {turmoil, gameOptions} = props.game;
  if (!turmoil) {
    return [];
  }
  const seat = (name: PartyName, delegates?: PartyModel['delegates']) => ({
    name, ruling: name === turmoil.ruling, emerging: name === turmoil.emerging,
    count: delegates?.reduce((n, d) => n + d.number, 0),
  });
  const active = turmoil.parties.map((p) => seat(p.name, p.delegates));
  const rows = [{label: 'Active coalition', seats: active}];
  if (turmoil.opposition) {
    rows.push({label: 'Opposition', seats: turmoil.opposition.map((p) => seat(p.name, p.delegates))});
  } else if (gameOptions.expansions.moreParties) {
    const reserve = Object.values(PartyName).filter((name) =>
      (name !== PartyName.SPOME || gameOptions.expansions.moon) && !active.some((p) => p.name === name));
    rows.push({label: 'Epic party reserve', seats: reserve.map((name) => seat(name))});
  }
  return rows;
});

const lunar = computed(() => {
  const moon = props.game.moon;
  return moon ? [
    {label: 'Habitat level', value: moon.habitatRate, max: MAXIMUM_HABITAT_RATE},
    {label: 'Mining level', value: moon.miningRate, max: MAXIMUM_MINING_RATE},
    {label: 'Logistics level', value: moon.logisticRate, max: MAXIMUM_LOGISTIC_RATE},
  ] : [];
});
const planetary = computed(() => {
  const p = props.game.pathfinders;
  return p ? [
    {label: 'Earth', value: p.earth, color: '#67caab'},
    {label: 'Moon', value: p.moon, color: '#b3c6d6'},
    {label: 'Mars', value: p.mars, color: '#f48a63'},
    {label: 'Venus', value: p.venus, color: '#f1bf65'},
    {label: 'Jovian', value: p.jovian, color: '#c4a4fa'},
  ].filter((item) => item.value >= 0) : [];
});
const tracks = computed(() => {
  const g = props.game;
  const params = g.gameOptions.globalParameters ?? DEFAULT_GLOBAL_PARAMETERS;
  return [
    {label: 'Temperature', value: g.temperature, ...params.temperature, unit: ' °C', color: '#ff966e'},
    {label: 'Oxygen', value: g.oxygenLevel, ...params.oxygen, unit: '%', color: '#a2df9e'},
    {label: 'Oceans', value: g.oceans, min: 0, max: params.oceans.max, step: 1, bonuses: [], unit: '', color: '#6ccdf5'},
  ].map((track) => {
    const bonusTitles = new Map<number, string>();
    for (const bonus of track.bonuses) {
      const description = parameterBonusDescription(bonus);
      if (description !== undefined) {
        const step = Math.round((bonus.value - track.min) / track.step);
        const previous = bonusTitles.get(step);
        bonusTitles.set(step, previous === undefined ? description : `${previous} · ${description}`);
      }
    }
    return {
      ...track, bonusTitles,
      steps: Math.min(100, Math.max(1, Math.round((track.max - track.min) / track.step) || 1)),
      filled: Math.round((track.value - track.min) / track.step),
    };
  });
});

const icons = new Set([SpaceBonus.TITANIUM, SpaceBonus.STEEL, SpaceBonus.PLANT, SpaceBonus.DRAW_CARD, SpaceBonus.HEAT, SpaceBonus.ENERGY]);
const legend = Array.from(icons);
const craters = [[-32, -40, 17], [-50, 8, 11], [17, 26, 19], [6, -29, 10], [50, -9, 15], [-16, 51, 7], [13, -57, 6], [-22, 7, 5]];

function bonusLabel(bonus: SpaceBonus) {
  const labels = ['Titanium', 'Steel', 'Plants', 'Draw project', 'Heat'];
  return bonus === SpaceBonus.ENERGY ? 'Energy' : labels[bonus] ?? SpaceBonus[bonus];
}

function border(space: SpaceModel, base: string) {
  if (space.highlight === 'volcanic') {
    return '#ff9863';
  }
  if (space.spaceType === SpaceType.OCEAN) {
    return '#8ad4eb';
  }
  if (space.spaceType === SpaceType.LUNAR_MINE || space.spaceType === SpaceType.GASLIGHT) {
    return '#ffe289';
  }
  return base;
}

function terrain(space: SpaceModel) {
  if (space.tileType === TileType.OCEAN) {
    return '#117fa7';
  }
  if (space.tileType === TileType.GREENERY) {
    return '#327a54';
  }
  if (space.tileType !== undefined) {
    return '#213646';
  }
  if (space.spaceType === SpaceType.OCEAN) {
    return '#193c56ad';
  }
  if (space.spaceType === SpaceType.GASLIGHT || space.spaceType === SpaceType.LUNAR_MINE) {
    return '#34263885';
  }
  if (space.highlight === 'volcanic') {
    return '#401d26c9';
  }
  return (space.x + space.y * 3) % 4 === 1 ? '#fff1c815' : '#240f1424';
}

function shortTile(type: TileType) {
  return t(tileTypeToString[type] ?? TileType[type]).slice(0, 2).toUpperCase();
}

function describe(space: SpaceModel) {
  const names = [space.a9 ?? space.id];
  if (space.tileType !== undefined) {
    names.push(t(tileTypeToString[space.tileType] ?? TileType[space.tileType]));
  } else {
    if (space.spaceType === SpaceType.OCEAN) {
      names.push(t('Open ocean site'));
    }
    if (space.highlight === 'volcanic') {
      names.push(t('Volcanic terrain'));
    }
    names.push(...space.bonus.map((b) => t(bonusLabel(b))));
  }
  return names.join(' · ');
}
</script>

<style scoped>
.epic-map { display: block; width: 100%; height: auto; font-family: "Segoe UI", Arial, sans-serif; fill: #f3efe6; }
.heading { font-size: 23px; font-weight: 700; letter-spacing: 1.7px; text-transform: uppercase; }
.label { font-size: 19px; font-weight: 600; }
.count { font: 700 20px "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; }
.rift-hex:hover > path { stroke-width: 3px; stroke: white; }
</style>
