<template>
  <section class="epic-planets" :aria-label="$t('Pathfinders · EPIC planetary tracks')">
    <strong>{{ $t('Pathfinders · EPIC planetary tracks') }}</strong>
    <p>{{ $t('Top reward for the mover · Bottom reward for each leader · 4 VP per leader at game end') }}</p>
    <div class="epic-planets__scroll">
      <div v-for="planet in EPIC_PLANETS" :key="planet" class="epic-planet" :data-planet="planet">
        <div class="epic-planet__name" :title="$t(contributions[planet])">
          <img :src="'assets/tags/' + planet + '.png'" alt="">
          <b>{{ $t(EPIC_PLANET_NAMES[planet]) }}</b>
          <div class="epic-planet__leaders">
            <template v-for="color in tracks.epicLeaders?.[planet]" :key="color">
              <span class="epic-planet__cube" :title="$t(color)"
                :class="['board-cube--' + color, {'board-cube--persona': isReservedPlayerColor(color)}]"></span>
            </template>
          </div>
        </div>
        <div v-for="step in steps" :key="step" class="epic-planet__space"
          :class="{'is-past': step < tracks[planet], 'is-current': step === tracks[planet]}">
          <template v-for="lane in lanes" :key="lane">
            <b v-if="lane === 'bottom'">{{ step }}</b>
            <div class="epic-planet__lane">
              <span v-for="(reward, i) in EPIC_REWARDS[planet][step]?.[lane]" :key="i"
                :title="$t(icons[reward].label)" :class="{'is-production': reward.endsWith('_production')}">
                <img :src="'assets/' + icons[reward].src + (reward === 'fleet' ? '.svg' : '.png')" :alt="$t(icons[reward].label)">
                <em v-if="reward === '3mc' || reward === '5mc'">{{ reward[0] }}</em>
                <img v-if="reward === 'gas_mine' || reward === 'floater_array'" src="assets/tags/venus.png" :alt="$t('Venus')">
              </span>
            </div>
          </template>
        </div>
      </div>
    </div>
    <p>{{ $t('One step per card or action. Earth may advance a lowest track.') }}</p>
  </section>
</template>

<script setup lang="ts">
import {isReservedPlayerColor} from '@/common/Color';
import type {PathfindersModel} from '@/common/models/PathfindersModel';
import {EPIC_PLANETS, EPIC_PLANET_NAMES, EPIC_REWARDS, EPIC_TRACK_LIMIT, EpicReward} from '@/common/pathfinders/EpicPlanetaryTracks';

defineProps<{tracks: PathfindersModel}>();
const steps = Array.from({length: EPIC_TRACK_LIMIT + 1}, (_, i) => i);
const lanes = ['top', 'bottom'] as const;
const contributions = {
  moon: 'Moon tags and tiles on the Moon',
  venus: 'Venus tags and tiles on Venus',
  mars: 'Mars tags, special tiles and industries on Mars',
  jovian: 'Jovian tags and colonies',
};
const icons: Record<EpicReward, {src: string, label: string}> = {
  'steel': {src: 'resources/steel', label: 'Steel'},
  'titanium': {src: 'resources/titanium', label: 'Titanium'},
  'heat': {src: 'resources/heat', label: 'Heat'},
  'energy': {src: 'resources/power', label: 'Energy'},
  'plant': {src: 'resources/plant', label: 'Plant'},
  'card': {src: 'resources/card', label: 'Draw 1 card'},
  'science': {src: 'resources/science', label: 'Science resource'},
  'floater': {src: 'resources/floater', label: 'Floater'},
  'data': {src: 'resources/data', label: 'Data resource'},
  'resource': {src: 'resources/wild-std', label: 'Any standard resource'},
  'card_resource': {src: 'resources/wild', label: 'Add a resource to a card'},
  'tr': {src: 'resources/tr', label: 'Raise TR by 1'},
  'delegate': {src: 'misc/delegate', label: 'Send a delegate'},
  'city': {src: 'tiles/city', label: 'Place a city'},
  'ocean': {src: 'tiles/ocean', label: 'Place an ocean'},
  'greenery': {src: 'tiles/greenery', label: 'Place a greenery'},
  'trade': {src: 'tiles/trade', label: 'Trade for free'},
  'fleet': {src: 'tiles/fleet', label: 'Gain a trade fleet'},
  'colony': {src: 'tiles/colony', label: 'Build a colony'},
  'moon_mine': {src: 'moon/minetile', label: 'Place a lunar mine'},
  'moon_road': {src: 'moon/roadtile', label: 'Place a lunar road'},
  'venus_scale': {src: 'tags/venus', label: 'Raise Venus 1 step'},
  'floater_array': {src: 'tiles/venus_floater_array', label: 'Place a floater array and raise Venus 1 step'},
  'gas_mine': {src: 'tiles/venus_gas_mine', label: 'Place a gas mine and raise Venus 1 step'},
  '3mc': {src: 'resources/megacredit', label: 'Gain 3 M€'},
  '5mc': {src: 'resources/megacredit', label: 'Gain 5 M€'},
  'steel_production': {src: 'resources/steel', label: 'Increase steel production 1 step'},
  'titanium_production': {src: 'resources/titanium', label: 'Increase titanium production 1 step'},
  'plant_production': {src: 'resources/plant', label: 'Increase plant production 1 step'},
  'energy_production': {src: 'resources/power', label: 'Increase energy production 1 step'},
  'heat_production': {src: 'resources/heat', label: 'Increase heat production 1 step'},
};
</script>

<style scoped>
.epic-planets {
  flex: none;
  grid-column: 1 / -1;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 12px 0;
  padding: 12px;
  color: #fff3dc;
  border: 2px solid #977964;
  border-radius: 9px;
  background: linear-gradient(120deg, #342720, #191513);
  text-align: left;
}

.epic-planets strong {
  color: #ffd18f;
  font-size: 17px;
}

.epic-planets p {
  margin: 6px 0;
  color: #f3deca;
  font-size: 13px;
  line-height: 1.4;
}

.epic-planets__scroll {
  overflow-x: auto;
}

.epic-planet {
  display: grid;
  grid-template-columns: 102px repeat(24, minmax(34px, 1fr));
  min-width: 918px;
  margin: 5px 0;
  border-radius: 5px;
  background: linear-gradient(90deg, var(--tone), #211e1ba8);
  box-shadow: inset 0 0 0 1px #ffffff42;
}

.epic-planet[data-planet="moon"] { --tone: #485762; }
.epic-planet[data-planet="venus"] { --tone: #7d531a; }
.epic-planet[data-planet="mars"] { --tone: #883822; }
.epic-planet[data-planet="jovian"] { --tone: #664331; }

.epic-planet__name {
  position: sticky;
  left: 0;
  z-index: 1;
  display: grid;
  grid-template-columns: 28px auto;
  align-content: center;
  place-items: center;
  padding: 4px;
  font-size: 13px;
  background: var(--tone);
  border-radius: 5px 0 0 5px;
}

.epic-planet__name img {
  width: 28px;
}

.epic-planet__leaders {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  gap: 1px;
  margin-top: 3px;
}

.epic-planet__cube {
  position: relative;
  flex: 0 0 21px;
  height: 21px;
  margin: 0 -3px;
  transform: scale(0.75);
}

.epic-planet__space {
  display: grid;
  grid-template-rows: 24px 20px 24px;
  align-items: center;
  text-align: center;
  box-shadow: inset 1px 0 #ffffff36;
  font-size: 14px;
}

.epic-planet__space b {
  color: #fff;
  background: #100e0d61;
  line-height: 20px;
}

.epic-planet__space.is-past {
  opacity: 0.53;
}

.epic-planet__space.is-current {
  background: #ffce643b;
  box-shadow: inset 0 0 0 2px #ffc659;
  border-radius: 4px;
}

.epic-planet__space.is-current b {
  color: #241807;
  background: #ffda84;
}

.epic-planet__lane,
.epic-planet__lane span {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.epic-planet__lane img {
  width: 17px;
  height: 17px;
  object-fit: contain;
}

.epic-planet__lane em {
  position: absolute;
  color: #12100c;
  font: bold 12px Arial, sans-serif;
}

.epic-planet__lane .is-production {
  padding: 2px;
  background: #a97854;
  border: 1px solid #e6bc98;
}
</style>
