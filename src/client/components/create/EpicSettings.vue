<template>
  <section class="epic-settings" aria-labelledby="epic-modules-title">
    <strong id="epic-modules-title">{{ $t('EPIC modules') }}</strong>
    <div class="epic-settings__group">
      <b>{{ $t('Board and global parameters') }}</b>
      <label>
        <input id="epic-oval" type="checkbox" :checked="oval" @change="$emit('oval', !oval)">
        {{ $t('EPIC Mars · 167 spaces') }}
      </label>
      <template v-for="rule in EPIC_TRACKS" :key="rule">
        <label>
          <input :id="'epic-' + rule" type="checkbox" :checked="active(rule)" :disabled="rule === 'oceans' && !oceans"
            @change="toggle(rule)">
          {{ $t(labels[rule]) }}
        </label>
        <small v-if="rule === 'oceans' && !oceans">{{ $t('Requires at least 21 ocean spaces.') }}</small>
      </template>
    </div>
    <div class="epic-settings__group">
      <label>
        <input id="epic-parliament" type="checkbox" :checked="parliament" :disabled="players < 2" @change="$emit('parliament', !parliament)">
        <b>{{ $t('Parliament · 6 + 6') }}</b>
      </label>
      <small v-if="players < 2">{{ $t('Requires 2–6 players.') }}</small>
      <small v-else-if="!available">{{ $t('Enables Turmoil, More Parties and the Moon.') }}</small>
      <template v-if="parliament">
        <template v-for="rule in EPIC_PARLIAMENT_RULES" :key="rule">
          <label>
            <input :id="'epic-' + rule" type="checkbox" :checked="active(rule)" @change="toggle(rule)">
            {{ $t(labels[rule]) }}
          </label>
          <small v-if="rule === 'openingBids' && !active(rule)">{{ $t('Without bidding, the first seat rules for free.') }}</small>
        </template>
      </template>
    </div>
    <div class="epic-settings__group">
      <label>
        <input id="epic-chairmanRewards" type="checkbox" :checked="active('chairmanRewards')" @change="toggle('chairmanRewards')">
        <b>{{ $t(labels.chairmanRewards) }}</b>
      </label>
      <small>{{ $t(turmoil ? 'The chairman chooses a reward instead of gaining 1 TR.' : 'Enables Turmoil. The chairman chooses a reward instead of gaining 1 TR.') }}</small>
    </div>
    <div class="epic-settings__group">
      <label>
        <input id="epic-planetaryTracks" type="checkbox" :checked="active('planetaryTracks')" @change="toggle('planetaryTracks')">
        <b>{{ $t(labels.planetaryTracks) }}</b>
      </label>
      <small>{{ $t('Replaces the standard tracks. Full rewards require the Moon, Venus Phase 2, Colonies and Turmoil.') }}</small>
    </div>
  </section>
</template>

<script setup lang="ts">
import {EPIC_PARLIAMENT_RULES, EPIC_TRACKS, EpicOptions, EpicRule} from '@/common/game/EpicOptions';
import {GlobalParametersConfig} from '@/common/GlobalParameterConfig';

const props = defineProps<{
  options?: EpicOptions;
  tracks?: GlobalParametersConfig;
  oval: boolean;
  oceans: boolean;
  parliament: boolean;
  turmoil: boolean;
  available: boolean;
  players: number;
}>();
const emit = defineEmits<{
  (event: 'oval', enabled: boolean): void;
  (event: 'parliament', enabled: boolean): void;
  (event: 'update:options', options: EpicOptions): void;
}>();
const labels: Record<EpicRule, string> = {
  temperature: 'Temperature · +1 °C to +9 °C',
  oxygen: 'Oxygen · +0.5% to 15%',
  oceans: 'Oceans · 21 tiles',
  oceanRequirements: 'Double ocean requirements on cards',
  planetaryTracks: 'Pathfinders · EPIC planetary tracks',
  chairmanRewards: 'Chairman rewards',
  partyDraft: 'Choose one of two parties at setup',
  openingBids: 'Secret bids for the first government',
  partyAgendas: 'Party leaders choose agendas',
  seatRewards: 'Rewards for joining the government',
  neutralDelegate: 'Extra neutral delegate for the coming event',
  emergingInfluence: 'Opposition leader gains 1 influence',
};

function active(rule: EpicRule): boolean {
  const explicit = props.options?.[rule];
  if (explicit !== undefined) {
    return explicit;
  }
  switch (rule) {
  case 'temperature': return props.tracks?.temperature.max === 9 && props.tracks.temperature.step === 1;
  case 'oxygen': return props.tracks?.oxygen.max === 15 && props.tracks.oxygen.step === 0.5;
  case 'oceans': return props.tracks?.oceans.max === 21;
  case 'oceanRequirements': return props.tracks?.oceans.requirementMultiplier === 2;
  case 'planetaryTracks':
  case 'chairmanRewards': return false;
  default: return true;
  }
}

function toggle(rule: EpicRule) {
  emit('update:options', {...props.options, [rule]: !active(rule)});
}
</script>

<style scoped>
.epic-settings {
  display: grid;
  gap: 10px;
  margin: 12px 0;
  padding: 14px;
  color: #eef5fc;
  background: #182633;
  border: 1px solid #456076;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.4;
}

.epic-settings strong {
  color: #ffbf78;
  font-size: 17px;
}

.epic-settings__group {
  display: grid;
  gap: 7px;
  padding-top: 10px;
  border-top: 1px solid #405667;
}

.epic-settings .epic-settings__group label {
  display: flex;
  justify-content: flex-start;
  height: auto;
  min-height: 0;
  min-width: 0;
  padding: 2px 0;
  background: transparent;
  text-align: left;
  align-items: flex-start;
  gap: 9px;
  margin: 0;
  cursor: pointer;
  font: inherit;
  color: inherit;
}

.epic-settings .epic-settings__group input[type="checkbox"] {
  position: static;
  opacity: 1;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  accent-color: #84e7cf;
}

.epic-settings small {
  margin-left: 25px;
  color: #c1d3e2;
  font-size: 12px;
}
</style>
