<template>
  <div class="players-overview" v-if="hasPlayers" :class="{'players-overview--marsbot': playerView.game.mode === 'automa'}">
    <OverviewSettings />
    <div class="other-player" v-if="thisPlayer === undefined || playerView.game.mode !== 'solo'">
      <div v-for="(otherPlayer, index) in playersInOrder" :key="otherPlayer.color">
        <OtherPlayer v-if="thisPlayer === undefined || otherPlayer.color !== thisPlayer.color" :player="otherPlayer" :playerIndex="index" />
        <SpectatorHand v-if="thisPlayer === undefined && spectatorHandCardCount() > 0" :player="otherPlayer" :playerIndex="index" />
      </div>
    </div>
    <template v-for="(p, index) in playersInOrder" :key="p.color">
      <PlayerInfo v-if="p.marsBot === undefined"
        :player="p"
        :playerView="playerView"
        :readOnly="readOnly"
        :firstForGen="getIsFirstForGen(p)"
        :actionLabel="getActionLabel(p)"
        :eloDelta="getEloDelta(p)"
        :playerIndex="index" />
      <template v-else>
        <MarsBotRow :player="p" :marsBot="p.marsBot" :showVp="showMarsBotVp" />
        <MarsBotPanel :player="p" :marsBot="p.marsBot" :showVp="showMarsBotVp" />
      </template>
    </template>
    <div v-if="playerView.game.mode !== 'solo' && thisPlayer !== undefined" class="player-divider"></div>
    <PlayerInfo
      v-if="thisPlayer !== undefined"
      :player="thisPlayer"
      :key="thisPlayer.color"
      :playerView="playerView"
      :readOnly="readOnly"
      :firstForGen="getIsFirstForGen(thisPlayer)"
      :actionLabel="getActionLabel(thisPlayer)"
      :eloDelta="getEloDelta(thisPlayer)"
      :playerIndex="-1" />
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import PlayerInfo from '@/client/components/overview/PlayerInfo.vue';
import OverviewSettings from '@/client/components/overview/OverviewSettings.vue';
import SpectatorHand from '@/client/components/overview/SpectatorHand.vue';
import OtherPlayer from '@/client/components/OtherPlayer.vue';
import MarsBotRow from '@/client/components/automa/MarsBotRow.vue';
import MarsBotPanel from '@/client/components/automa/MarsBotPanel.vue';
import {ViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {ActionLabel} from '@/client/components/overview/ActionLabel';
import {Phase} from '@/common/Phase';
import {Color} from '@/common/Color';
import {buildEloResultsForPlayers, EloResultRow, ensureEloLoaded, findMatchingEloGame, sharedEloState} from '@/client/utils/elo';

const SHOW_NEXT_LABEL_MIN = 2;

export const playerIndex = (
  color: Color,
  players: Array<PublicPlayerModel>,
): number => {
  for (let idx = 0; idx < players.length; idx++) {
    if (players[idx].color === color) {
      return idx;
    }
  }
  return -1;
};

export default defineComponent({
  name: 'PlayersOverview',
  props: {
    readOnly: {
      type: Boolean,
      default: false,
    },
    playerView: {
      type: Object as () => ViewModel,
      required: true,
    },
  },
  computed: {
    players(): Array<PublicPlayerModel> {
      return this.playerView.players;
    },
    thisPlayer(): PublicPlayerModel | undefined {
      return this.playerView.thisPlayer;
    },
    // TODO(kberg): Is it possible for hasPlayers to be empty? Remove this.
    hasPlayers(): boolean {
      return this.players.length > 0;
    },
    playersInOrder(): Array<PublicPlayerModel> {
      const players = this.players;
      if (this.thisPlayer === undefined) {
        return players;
      }

      let result = [];
      let currentPlayerOffset = 0;
      const currentPlayerIndex = playerIndex(
        this.thisPlayer.color,
        this.players,
      );

      // shift the array by putting the player on focus at the tail
      currentPlayerOffset = currentPlayerIndex + 1;
      result = players
        .slice(currentPlayerOffset)
        .concat(players.slice(0, currentPlayerOffset));
      // return all but the focused user
      return result.slice(0, -1);
    },
    showMarsBotVp(): boolean {
      // Hidden only while the game shows nobody's VP.
      return this.playerView.game.gameOptions.showVP !== 'none' || this.playerView.game.phase === Phase.END;
    },
  },
  components: {
    PlayerInfo,
    OverviewSettings,
    OtherPlayer,
    SpectatorHand,
    MarsBotRow,
    MarsBotPanel,
  },
  data() {
    return {
      eloResults: [] as Array<EloResultRow>,
    };
  },
  mounted() {
    void this.fetchEloResults();
  },
  watch: {
    'playerView.game.phase'() {
      void this.fetchEloResults();
    },
    'playerView.game.gameAge'() {
      if (this.playerView.game.phase === Phase.END) {
        void this.fetchEloResults();
      }
    },
  },
  methods: {
    getIsFirstForGen(player: PublicPlayerModel): boolean {
      return playerIndex(player.color, this.players) === 0;
    },
    spectatorHandCardCount(): number {
      return 0;
    },
    async fetchEloResults(): Promise<void> {
      if (this.readOnly || this.playerView.game.phase !== Phase.END) {
        this.eloResults = [];
        return;
      }

      await ensureEloLoaded(true);
      if (!sharedEloState.loaded) {
        return;
      }

      const matchedGame = findMatchingEloGame(sharedEloState.games, this.players);
      if (!matchedGame) {
        return;
      }
      this.eloResults = buildEloResultsForPlayers(this.players, sharedEloState.players, matchedGame);
    },
    getEloDelta(player: PublicPlayerModel): number | undefined {
      const result = this.eloResults.find((entry) => entry.color === player.color || entry.name === player.name);
      return result?.delta;
    },
    getActionLabel(player: PublicPlayerModel): ActionLabel {
      if (this.playerView.game.phase === Phase.DRAFTING) {
        if (player.needsToDraft) {
          return 'drafting';
        } else {
          return 'none';
        }
      } else if (this.playerView.game.phase === Phase.RESEARCH) {
        if (player.needsToResearch) {
          return 'researching';
        } else {
          return 'none';
        }
      } else if (this.playerView.game.phase === Phase.SOLAR) {
        // World Government Advisor and Terra briefly enter the Solar phase during the active player's turn.
        // Otherwise this is World Government Terraforming, where activePlayer is stale and the running
        // timer shows who is deciding.
        const activePlayerIsDeciding = this.players.some((p) => p.isActive && p.timer.running);
        if (!activePlayerIsDeciding) {
          return player.timer.running ? 'active' : 'none';
        }
      }
      if (this.playerView.game.passedPlayers.includes(player.color)) {
        return 'passed';
      }
      if (player.isActive) {
        return 'active';
      }
      const notPassedPlayers = this.players.filter(
        (p: PublicPlayerModel) => !this.playerView.game.passedPlayers.includes(p.color),
      );

      const currentPlayerIndex = playerIndex(
        player.color,
        notPassedPlayers,
      );

      if (currentPlayerIndex === -1) {
        return 'none';
      }

      const prevPlayerIndex =
                currentPlayerIndex === 0 ?
                  notPassedPlayers.length - 1 :
                  currentPlayerIndex - 1;
      const isNext = notPassedPlayers[prevPlayerIndex].isActive;

      if (isNext && this.players.length > SHOW_NEXT_LABEL_MIN) {
        return 'next';
      }

      return 'none';
    },
  },
});
</script>
