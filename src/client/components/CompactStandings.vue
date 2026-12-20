<template>
  <div class="compact-standings">
    <table v-for="group in groups" :key="group.label">
      <thead>
        <tr>
          <th scope="col">{{ $t(group.label) }}</th>
          <th v-for="item in group.columns" :key="item.name" scope="col" :title="item.description && $t(item.description)">
            {{ $t(item.name) }}
            <span v-if="item.threshold !== undefined"> · {{ item.threshold }}</span>
            <small v-if="item.owner">{{ item.owner }}</small>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="player in players" :key="player.color">
          <th scope="row"><i :class="'player-bg-color-' + player.color"></i>{{ player.name }}</th>
          <td v-for="item in group.columns" :key="item.name"
            :class="{'compact-leader': item.high > 0 && item.values.get(player.color) === item.high}">
            {{ item.values.get(player.color) ?? '–' }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {getAward, getMilestone} from '@/client/MilestoneAwardManifest';
import {GameModel} from '@/common/models/GameModel';
import {PublicPlayerModel} from '@/common/models/PlayerModel';
import {ClaimedMilestoneModel} from '@/common/models/ClaimedMilestoneModel';
import {FundedAwardModel} from '@/common/models/FundedAwardModel';

const props = defineProps<{game: GameModel, players: ReadonlyArray<PublicPlayerModel>}>();

function column(item: ClaimedMilestoneModel | FundedAwardModel, description: string) {
  const values = new Map(item.scores.map((entry) => [entry.color, entry.score] as const));
  const threshold = 'threshold' in item ? item.threshold : undefined;
  return {name: item.name, description, threshold, owner: item.playerName, values, high: Math.max(0, ...values.values())};
}

const groups = computed(() => [
  {label: 'Milestones', columns: props.game.milestones.map((item) => column(item, getMilestone(item.name)?.description ?? ''))},
  {label: 'Awards', columns: props.game.awards.map((item) => column(item, getAward(item.name)?.description ?? ''))},
].filter((group) => group.columns.length > 0));
</script>

<style scoped>
.compact-standings {
  overflow-x: auto;
  background: #202226;
  border: 1px solid #494b51;
  border-radius: 9px;
  padding: 6px 12px;
  color: #eee;
  font: 15px / 1.3 Arial, sans-serif;
  font-variant-numeric: tabular-nums;
}
table {width: 100%; table-layout: fixed; margin: 4px 0;}
td, th {padding: 4px 3px; text-align: center; overflow-wrap: anywhere; border-bottom: 1px solid #ffffff14;}
th:first-child {text-align: left; width: 20%;}
thead th {font-size: 13px; font-weight: normal;}
thead th:first-child {color: #ffc86d; font-weight: bold; text-transform: uppercase;}
small {display: block; color: #ffc86d;}
i {display: inline-block; width: 12px; height: 12px; margin-right: 7px; border-radius: 2px;}
.compact-leader {color: #ffdc95; background: #ffbc4812; font-weight: bold;}
</style>
