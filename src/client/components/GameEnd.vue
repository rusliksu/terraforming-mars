<template>
  <div id="game-end" class="game_end_cont">
    <h1><HomeLink>{{ constants.APP_NAME }} - Game finished!</HomeLink></h1>
    <div class="game_end">
      <div v-if="game.mode === 'solo'">
        <div v-if="game.isSoloModeWin">
          <div class="game-end-success">
            <h2 v-i18n>You win!</h2>
            <div class="game-end-solo-img">
              <img src="assets/solo_win.png">
            </div>
            <div class="game-end-notice">
              <span v-i18n>But it isn't the reason to stop making Mars better.</span>
            </div>
            <ul class="game_end_list">
              <li v-i18n>Try to win with expansions enabled</li>
              <li v-i18n>Try to win before the last generation</li>
              <li><span v-i18n>Can you get</span> {{ participant.players[0].victoryPointsBreakdown.total + 10 }}<span v-i18n>+ Victory Points?</span></li>
            </ul>
          </div>
        </div>
        <div v-else>
          <div class="game-end-fail">
            <h2 v-i18n>Sorry, you lose.</h2>
            <div class="game-end-notice">
              <span v-i18n>Next time you will get more luck!</span><br>
              <span v-i18n>Also, take into account these small hints to win:</span>
            </div>
            <ul class="game_end_list" v-i18n>
              <li>Concentrate more on Global parameters, not on Victory Points</li>
              <li>Don't be greedy with card selection</li>
              <li>Try to increase heat production, not Megacredits</li>
              <li>Try starting with the Beginner corporation</li>
            </ul>
          </div>
        </div>
      </div>
      <div v-else-if="game.mode === 'automa' && marsBotPlayer !== undefined">
        <div v-if="marsBotPlayer.marsBot?.instantWin" class="game-end-fail">
          <h2><span v-i18n>MarsBot wins!</span> (<span v-i18n>Generation</span> {{ game.generation }} <span v-i18n>reached</span>)</h2>
        </div>
        <div v-else-if="automaHumanWins" class="game-end-success">
          <h2><span v-i18n>You beat MarsBot!</span> ({{ participant.players[0].victoryPointsBreakdown.total }} vs {{ marsBotPlayer.victoryPointsBreakdown.total }})</h2>
        </div>
        <div v-else class="game-end-fail">
          <h2><span v-i18n>MarsBot wins!</span> ({{ marsBotPlayer.victoryPointsBreakdown.total }} vs {{ participant.players[0].victoryPointsBreakdown.total }})</h2>
          <div class="game-end-notice" v-if="marsBotPlayer.victoryPointsBreakdown.total === participant.players[0].victoryPointsBreakdown.total">
            <span v-i18n>Tie goes to MarsBot!</span>
          </div>
        </div>
      </div>
      <div class="game-end-navigation">
        <div>
          <a v-if="game.spectatorId" :href="'replay?id=' + encodeURIComponent(game.spectatorId)"
            class="game-end-navigation-link tooltip tooltip-top"
            :data-tooltip="$t('Watch the saved states of this game')">
            <AppButton size="big" type="back" />
            <span v-i18n>Game replay</span>
          </a>
          <a href="new-game" class="game-end-navigation-link tooltip tooltip-top"
            :data-tooltip="$t('Start a new game and invite the other players')">
            <AppButton size="big" type="back" />
            <span v-i18n>Create New Game</span>
          </a>

          <a :href="'new-game?cloneGameId=' + game.gameId" :title="$t('Start a new game with the same initial setup')"
            class="game-end-navigation-link tooltip tooltip-top"
            :data-tooltip="$t('Open a new lobby with the same settings')">
            <AppButton size="big" type="back" />
            <span>♻&nbsp;</span><span v-i18n>Rematch (same setup)</span>
          </a>

          <a href="." class="game-end-navigation-link tooltip tooltip-top"
            :data-tooltip="$t('Main menu: start a game or open the guides')">
            <AppButton size="big" type="back" />
            <span v-i18n>Go to main page</span>
          </a>
          <a href="history.html" class="game-end-navigation-link tooltip tooltip-top"
            :data-tooltip="$t('Elo ratings and finished games')">
            <AppButton size="big" type="back" />
            <span>Elo &amp; History</span>
          </a>
        </div>
      </div>
      <div v-if="spectatorUrl" class="game-end-spectator" style="text-align:center;margin:8px 0;font-size:12px;color:#888">
        <span>Spectator: </span><a :href="spectatorUrl" style="color:#ff7f50">{{ spectatorUrl }}</a>
      </div>
      <div v-if="game.mode === 'multiplayer' || (game.mode === 'solo' && game.isSoloModeWin)" class="game-end-winner-announcement">
        <span v-for="p in winners" :key="p.color" class="game-end-name-and-elo">
          <span :class="'log-player ' + getEndGamePlayerRowColorClass(p.color)">{{ p.name }}</span>
          <PlayerEloBadge :playerName="p.name" :playerUser="p.discordId" :eloDelta="getEloDeltaForPlayer(p)" tooltipCss="tooltip tooltip-top" />
        </span> <span v-i18n>won!</span>
      </div>
      <div v-if="eloResults.length > 0" class="game_end_victory_points">
        <h2 class="game-end-elo-heading">
          <span v-i18n>Elo results</span>
          <span
            class="game-end-elo-help tooltip tooltip-top"
            :aria-label="$t('Elo scoring note')"
            :data-tooltip="$t('Places use final VP, then M€. Exact ties count as 0.5 in pairwise Elo.')">?</span>
        </h2>
        <table class="table game-end-table game-end-elo-table">
          <thead>
            <tr v-i18n>
              <th>Player</th>
              <th>Place</th>
              <th>Before</th>
              <th>Delta</th>
              <th>After</th>
              <th>Avg place</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in eloResults" :key="entry.color || entry.name" :class="getEndGamePlayerRowColorClass(entry.color)">
              <td>{{ entry.name }}</td>
              <td>{{ entry.placeLabel }}</td>
              <td>{{ entry.oldElo }}</td>
              <td :class="getEloDeltaClass(entry.delta)">{{ formatEloDelta(entry.delta) }}</td>
              <td>{{ entry.newElo }}</td>
              <td>{{ formatAvgPlaceScore(entry.avgPlaceScore) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="game_end_victory_points">
        <h2><span v-i18n>Victory point breakdown after</span> {{ game.generation }} <span v-i18n>generations</span></h2>
        <table class="table game-end-table">
          <thead>
            <tr v-i18n>
              <th>Place</th>
              <th><div class="card-delegate"></div></th>
              <th><div class="tr"></div></th>
              <th><div class="m-and-a tooltip tooltip-top" :data-tooltip="$t('Milestones points')">M</div></th>
              <th><div class="m-and-a tooltip tooltip-top" :data-tooltip="$t('Awards points')">A</div></th>
              <th><div class="table-forest-tile"></div></th>
              <th><div class="table-city-tile"></div></th>
              <th v-if="game.moon !== undefined"><div class="table-moon-road-tile"></div></th>
              <th v-if="game.moon !== undefined"><div class="table-moon-habitat-tile"></div></th>
              <th v-if="game.moon !== undefined"><div class="table-moon-mine-tile"></div></th>
              <th v-if="game.pathfinders !== undefined"><div class="table-planetary-track"></div></th>
              <th><div class="vp">VP</div></th>
              <th v-if="game.gameOptions.escapeVelocity" class="clock-icon tooltip tooltip-top" :data-tooltip="$t('Escape Velocity penalty')">&#x23F3;</th>
              <th class="game-end-total"><div class="game-end-total-column">Total</div></th>
              <th><div class="mc-icon"></div></th>
              <th v-if="game.gameOptions.showTimers" class="clock-icon">&#x1F551;</th>
              <th><div class="table-red-arrow tooltip tooltip-top" :data-tooltip="$t('Actions taken this game')"></div></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in playersInPlace" :key="p.color" :class="getEndGamePlayerRowColorClass(p.color)">
              <td data-test="result-place">{{ getPlayerPlaceLabel(p) }}</td>
              <td>
                <span v-if="p.marsBot === undefined" class="game-end-name-and-elo">
                  <a :href="'player?id='+p.id+'&noredirect'">{{ p.name }}</a>
                  <span
                    v-if="p.isSurrendered"
                    data-test="surrendered-player-flag"
                    class="surrendered-player-flag"
                    :title="$t('Surrendered')">&#9873;</span>
                  <span
                    v-if="p.isBotControlled"
                    class="bot-controlled-marker"
                    :title="$t('This player is controlled by a bot')"
                    :aria-label="$t('This player is controlled by a bot')"
                    role="status">BOT</span>
                  <PlayerEloBadge :playerName="p.name" :playerUser="p.discordId" :eloDelta="getEloDeltaForPlayer(p)" tooltipCss="tooltip tooltip-top" />
                </span>
                <span v-else>{{ p.name }}</span>
                <div class="column-corporation">
                  <div v-for="(corporationName, index) in getCorporationName(p)" :key="index" v-i18n>{{ corporationName }}</div>
                </div>
              </td>
              <td>{{ p.victoryPointsBreakdown.terraformRating }}</td>
              <td>{{ p.victoryPointsBreakdown.milestones }}</td>
              <td>{{ p.victoryPointsBreakdown.awards }}</td>
              <td>{{ p.victoryPointsBreakdown.greenery }}</td>
              <td>{{ p.victoryPointsBreakdown.city }}</td>
              <td v-if="game.moon !== undefined">{{ p.victoryPointsBreakdown.moonRoads }}</td>
              <td v-if="game.moon !== undefined">{{ p.victoryPointsBreakdown.moonHabitats }}</td>
              <td v-if="game.moon !== undefined">{{ p.victoryPointsBreakdown.moonMines }}</td>
              <td v-if="game.pathfinders !== undefined"> {{ p.victoryPointsBreakdown.planetaryTracks }}</td>
              <td>{{ p.victoryPointsBreakdown.victoryPoints }}</td>
              <td v-if="game.gameOptions.escapeVelocity">{{ p.victoryPointsBreakdown.escapeVelocity }}</td>
              <td class="game-end-total">{{ p.victoryPointsBreakdown.total }}</td>
              <td class="game-end-mc">
                <div>{{ p.megacredits }}</div>
              </td>
              <td v-if="game.gameOptions.showTimers"><div class="game-end-timer">{{ getTimer(p) }}</div></td>
              <td><div class="game-end-timer">{{ p.actionsTakenThisGame }}</div></td>
            </tr>
          </tbody>
        </table>
        <br>
        <h2 v-i18n>Victory points details</h2>
        <VictoryPointChart
          :datasets="vpDataset"
          :generation="game.generation"
          :animation="true"
          :id="'victory-point-chart'"
        />
        <div class="game-end-flexrow">
          <div v-for="p in playersInPlace" :key="p.color" class="game-end-column">
            <div class="game-end-winner-scorebreak-player-title">
              <div :class="'game-end-player ' + getEndGamePlayerRowColorClass(p.color)">
                <span v-if="p.marsBot === undefined" class="game-end-name-and-elo">
                  <a :href="'player?id='+p.id+'&noredirect'">{{ p.name }}</a>
                  <PlayerEloBadge :playerName="p.name" :playerUser="p.discordId" :eloDelta="getEloDeltaForPlayer(p)" tooltipCss="tooltip tooltip-top" />
                </span>
                <span v-else>{{ p.name }}</span>
              </div>
            </div>
            <div v-for="v in p.victoryPointsBreakdown.detailsCards" :key="v.cardName">
              <div class="game-end-column-row">
                <div class="game-end-column-vp">{{ v.victoryPoint }}</div>
                <div class="game-end-column-text"><span v-i18n>{{ v.cardName }}</span>{{ marsBotVPNote(p, v.cardName) }}</div>
              </div>
            </div>
            <div class="game-end-column-row">
              <div class="game-end-column-vp">&nbsp;</div>
              <div class="game-end-column-text">&nbsp;</div>
            </div>
            <div v-for="v in p.victoryPointsBreakdown.detailsMilestones" :key="v.message">
              <div class="game-end-column-row">
                <div class="game-end-column-vp">{{ v.victoryPoint }}</div>
                <div class="game-end-column-text">{{ translateMilestoneDetails(v) }}</div>
              </div>
            </div>
            <div v-for="v in p.victoryPointsBreakdown.detailsAwards" :key="v.message">
              <div class="game-end-column-row">
                <div class="game-end-column-vp">{{ v.victoryPoint }}</div>
                <div class="game-end-column-text">{{ translateAwardDetails(v) }}</div>
              </div>
            </div>
            <div v-for="v in p.victoryPointsBreakdown.detailsPlanetaryTracks" :key="v.tag">
              <div class="game-end-column-row">
                <div class="game-end-column-vp">{{ v.points }}</div>
                <div class="game-end-column-text" v-i18n>Most tags on the {{ v.tag }} track</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="game_end_victory_points">
        <h2 v-i18n>Global Parameter Contributions</h2>
        <table class="table game-end-table">
          <thead>
            <tr>
              <th><div class="card-delegate"></div></th>
              <th><div class="tile temperature-tile"></div></th>
              <th><div class="tile oxygen-tile"></div></th>
              <th><div class="tile ocean-tile"></div></th>
              <th v-if="game.gameOptions.expansions.venus"><div class="tile venus-tile"></div></th>
              <th v-if="game.gameOptions.expansions.moon"><div class="table-moon-habitat-tile"></div></th>
              <th v-if="game.gameOptions.expansions.moon"><div class="table-moon-mine-tile"></div></th>
              <th v-if="game.gameOptions.expansions.moon"><div class="table-moon-road-tile"></div></th>
              <th><div class="game-end-total-column">Total</div></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="data in playerContributionsData" :key="data.color" :class="getEndGamePlayerRowColorClass(data.color)">
              <td>{{ data.player }}</td>
              <td>{{ data.temp }}</td>
              <td>{{ data.oxygen }}</td>
              <td>{{ data.oceans }}</td>
              <td v-if="game.gameOptions.expansions.venus">{{ data.venus }}</td>
              <td v-if="game.gameOptions.expansions.moon">{{ data.moonHabitat }}</td>
              <td v-if="game.gameOptions.expansions.moon">{{ data.moonMining }}</td>
              <td v-if="game.gameOptions.expansions.moon">{{ data.moonLogistic }}</td>
              <td class="game-end-total">{{ data.total }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="game-end-flexrow">
        <div class="game_end_block--board game-end-column">
          <VictoryPointChart
            :datasets="globalsDataset"
            :generation="game.generation"
            :animation="true"
            :id="'global-parameter-chart'"
            :yAxisLabel="'% completed'"
          />
          <h2 v-i18n>Final situation on the board</h2>
          <Board
            :epicOval="isEpicOval(game)"
            :customBoardRows="game.gameOptions.customBoardRows"
            :globalParameters="game.gameOptions.globalParameters"
            :spaces="game.spaces"
            :expansions="game.gameOptions.expansions"
            :venusScaleLevel="game.venusScaleLevel"
            :altVenusBoard="game.gameOptions.altVenusBoard"
            :boardName="game.gameOptions.boardName"
            :oceans_count="game.oceans"
            :oxygen_level="game.oxygenLevel"
            :temperature="game.temperature"
            :tileView="tileView"
            @toggleTileView="cycleTileView()" />
          <MoonBoard v-if="game.moon !== undefined" :model="game.moon" :tileView="tileView" />
          <div v-if="game.gameOptions.expansions.pathfinders">
            <PlanetaryTracks :tracks="game.pathfinders" :gameOptions="game.gameOptions" />
          </div>
          <DeltaProjectBoard v-if="game.gameOptions.expansions.deltaProject" :players="participant.players" />
        </div>
        <div class="game_end_block--log game-end-column">
          <LogPanel :viewModel="participant" />
          <a :href="downloadLogUrl" target="_blank" v-i18n>Download game log</a>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">

import {defineComponent} from '@/client/vue3-compat';
import * as constants from '@/common/constants';
import {setDocumentTitle} from '@/client/utils/documentTitle';
import {setFaviconStatus} from '@/client/utils/favicon';
import {getPreferences} from '@/client/utils/PreferencesManager';
import {paths} from '@/common/app/paths';
import {GameModel} from '@/common/models/GameModel';
import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import Board from '@/client/components/Board.vue';
import {isEpicOval} from '@/client/components/epic/epicOval';
import MoonBoard from '@/client/components/moon/MoonBoard.vue';
import {nextTileView, TileView} from '@/client/components/board/TileView';
import PlanetaryTracks from '@/client/components/pathfinders/PlanetaryTracks.vue';
import DeltaProjectBoard from '@/client/components/delta/DeltaProjectBoard.vue';
import LogPanel from '@/client/components/logpanel/LogPanel.vue';
import AppButton from '@/client/components/common/AppButton.vue';
import HomeLink from '@/client/components/common/HomeLink.vue';
import VictoryPointChart, {DataSet} from '@/client/components/gameend/VictoryPointChart.vue';
import PlayerEloBadge from '@/client/components/overview/PlayerEloBadge.vue';
import {playerColorClass} from '@/common/utils/utils';
import {Timer} from '@/common/Timer';
import {Color} from '@/common/Color';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {GlobalParameter} from '@/common/GlobalParameter';
import {getGlobalParameterMaximums} from '@/common/boards/GlobalParameterMaximums';
import {$t, translateTextWithParams, translateMessage} from '@/client/directives/i18n';
import {Message} from '@/common/logs/Message';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {MADetail} from '@/common/game/VictoryPointsBreakdown';
import {AwardName} from '@/common/ma/AwardName';
import {buildEloResultsForPlayers, EloResultRow, ensureEloLoaded, findMatchingEloGame, sharedEloState} from '@/client/utils/elo';
import {compareCompletionRank, isLastActivePlayerFinish} from '@/common/game/CompletionOutcome';

function playerCompletionRank(player: PublicPlayerModel, shareRemainingPlaces = false, vp = player.victoryPointsBreakdown.total) {
  return {
    completionOutcome: player.isSurrendered ? 'surrendered' as const : 'completed' as const,
    vp,
    megacredits: player.megacredits,
    shareRemainingPlaces: shareRemainingPlaces && player.isSurrendered,
  };
}

export default defineComponent({
  name: 'GameEnd',
  props: {
    participant: {
      type: Object as () => ViewModel,
      required: true,
    },
  },
  computed: {
    game(): GameModel {
      return this.participant.game;
    },
    players(): Array<PublicPlayerModel> {
      return this.participant.players;
    },
    lastActivePlayerFinish(): boolean {
      const surrenderedPlayerCount = this.players.filter((player) => player.isSurrendered).length;
      return isLastActivePlayerFinish(this.players.length, surrenderedPlayerCount);
    },
    spectatorUrl(): string | null {
      const sid = this.game.spectatorId;
      if (!sid) {
        return null;
      }
      return window.location.origin + '/spectator?id=' + sid;
    },
    downloadLogUrl() {
      return `${paths.END_GAME_LOG}?id=${this.participant.id}`;
    },
    playersInPlace(): Array<PublicPlayerModel> {
      return [...this.scoredPlayers].sort((a, b) => this.comparePlayerPlaces(a, b));
    },
    winners(): Array<PublicPlayerModel> {
      const firstWinner = this.playersInPlace[0];
      return firstWinner === undefined ? [] : this.playersInPlace.filter((player) => this.comparePlayerPlaces(player, firstWinner) === 0);
    },
    vpDataset(): ReadonlyArray<DataSet> {
      return this.scoredPlayers.map((player) => {
        return {
          label: player.name,
          data: player.victoryPointsByGeneration,
          color: player.color,
        };
      });
    },
    globalsDataset(): ReadonlyArray<DataSet> {
      const dataset: Array<DataSet> = [];

      const gpg = this.game.globalsPerGeneration;
      function getValues(param: GlobalParameter, min: number, max: number): ReadonlyArray<number> {
        return gpg.map((entry) => {
          const val = entry[param] ?? min;
          return 100 * (val - min) / (max - min);
        });
      }

      const max = getGlobalParameterMaximums(this.game.gameOptions.boardName);
      dataset.push({label: $t('Temperature'), color: 'red', data: getValues(GlobalParameter.TEMPERATURE, constants.MIN_TEMPERATURE, max.temperature)});
      dataset.push({label: $t('Oxygen'), color: 'green', data: getValues(GlobalParameter.OXYGEN, constants.MIN_OXYGEN_LEVEL, max.oxygen)});
      dataset.push({label: $t('Oceans'), color: 'blue', data: getValues(GlobalParameter.OCEANS, 0, max.oceans)});
      if (this.game.gameOptions.expansions.venus === true) {
        dataset.push({label: $t('Venus'), color: 'yellow', data: getValues(GlobalParameter.VENUS, constants.MIN_VENUS_SCALE, max.venus)});
      }
      if (this.game.gameOptions.expansions.moon === true) {
        dataset.push({label: $t('L. Habitat'), color: 'orange', data: getValues(GlobalParameter.MOON_HABITAT_RATE, 0, 8)});
        dataset.push({label: $t('L. Mining'), color: 'pink', data: getValues(GlobalParameter.MOON_MINING_RATE, 0, 8)});
        dataset.push({label: $t('L. Logistic'), color: 'purple', data: getValues(GlobalParameter.MOON_LOGISTIC_RATE, 0, 8)});
      }
      return dataset;
    },
    playerContributionsData(): Array<{player: string, color: Color, temp: number, oxygen: number, oceans: number, venus?: number, moonHabitat?: number, moonMining?: number, moonLogistic?: number, total: number}> {
      return this.participant.players.map((player) => {
        const steps = player.globalParameterSteps || {};
        const temp = steps[GlobalParameter.TEMPERATURE] || 0;
        const oxygen = steps[GlobalParameter.OXYGEN] || 0;
        const oceans = steps[GlobalParameter.OCEANS] || 0;
        const venus = steps[GlobalParameter.VENUS] || 0;
        const moonHabitat = steps[GlobalParameter.MOON_HABITAT_RATE] || 0;
        const moonMining = steps[GlobalParameter.MOON_MINING_RATE] || 0;
        const moonLogistic = steps[GlobalParameter.MOON_LOGISTIC_RATE] || 0;

        return {
          player: player.name,
          color: player.color,
          temp,
          oxygen,
          oceans,
          venus,
          moonHabitat,
          moonMining,
          moonLogistic: moonLogistic,
          total: temp + oxygen + oceans + venus + moonHabitat + moonMining + moonLogistic,
        };
      });
    },
    constants(): typeof constants {
      return constants;
    },
    marsBotPlayer(): PublicPlayerModel | undefined {
      return this.participant.players.find((player) => player.marsBot !== undefined);
    },
    /** The players with a score. MarsBot has none after a win at the generation limit (rulebook A, p.10). */
    scoredPlayers(): Array<PublicPlayerModel> {
      return this.participant.players.filter((player) => !player.marsBot?.instantWin);
    },
    /** True when the human outscores MarsBot. MarsBot wins ties. */
    automaHumanWins(): boolean {
      const marsBotPlayer = this.marsBotPlayer;
      return marsBotPlayer !== undefined &&
        this.participant.players[0].victoryPointsBreakdown.total > marsBotPlayer.victoryPointsBreakdown.total;
    },
  },
  data(): {tileView: TileView, eloResults: Array<EloResultRow>} {
    return {
      tileView: 'show',
      eloResults: [] as Array<EloResultRow>,
    };
  },
  components: {
    HomeLink,
    Board,
    LogPanel,
    AppButton,
    MoonBoard,
    PlanetaryTracks,
    PlayerEloBadge,
    DeltaProjectBoard,
    VictoryPointChart,
  },
  mounted() {
    setDocumentTitle('🏁 | ' + this.game.name);
    void this.fetchEloResults();
    if (getPreferences().experimental_ui) {
      setFaviconStatus('ended');
    }
  },
  methods: {
    isEpicOval,
    cycleTileView(): void {
      this.tileView = nextTileView(this.tileView);
    },
    comparePlayerPlaces(a: PublicPlayerModel, b: PublicPlayerModel): number {
      const aIsMarsBot = a.marsBot !== undefined;
      const bIsMarsBot = b.marsBot !== undefined;
      if (aIsMarsBot !== bIsMarsBot) {
        // Automa uses VP only, with ties going to MarsBot regardless of M€.
        return b.victoryPointsBreakdown.total - a.victoryPointsBreakdown.total || (aIsMarsBot ? -1 : 1);
      }
      const shareRemainingPlaces = this.lastActivePlayerFinish;
      return compareCompletionRank(
        playerCompletionRank(a, shareRemainingPlaces, this.playerRankingScore(a)),
        playerCompletionRank(b, shareRemainingPlaces, this.playerRankingScore(b)),
      );
    },
    getPlayerPlaceLabel(player: PublicPlayerModel): string {
      if (this.game.mode !== 'automa' && this.lastActivePlayerFinish && player.isSurrendered) {
        return this.players.length === 2 ? '2' : `2–${this.players.length}`;
      }
      const sortedPlayers = this.playersInPlace;
      const index = sortedPlayers.findIndex((candidate) => candidate === player ||
        (player.id !== undefined && candidate.id === player.id) ||
        candidate.color === player.color);
      if (index < 0) {
        return '—';
      }
      let place = index + 1;
      while (place > 1 && this.comparePlayerPlaces(sortedPlayers[place - 1], sortedPlayers[place - 2]) === 0) {
        place--;
      }
      return String(place);
    },
    async fetchEloResults() {
      if (this.game.mode === 'automa') {
        return;
      }
      await ensureEloLoaded(true);
      if (!sharedEloState.loaded) {
        return;
      }

      const matchedGame = findMatchingEloGame(sharedEloState.games, this.playersInPlace);
      if (!matchedGame) {
        return;
      }
      this.eloResults = buildEloResultsForPlayers(this.playersInPlace, sharedEloState.players, matchedGame);
    },
    formatEloDelta(delta: number): string {
      if (delta > 0) {
        return `+${delta}`;
      }
      return String(delta);
    },
    formatAvgPlaceScore(score: number | undefined): string {
      return typeof score === 'number' ? score.toFixed(2) : '—';
    },
    getEloDeltaClass(delta: number): string {
      if (delta > 0) {
        return 'game-end-elo-delta game-end-elo-up';
      }
      if (delta < 0) {
        return 'game-end-elo-delta game-end-elo-down';
      }
      return 'game-end-elo-delta';
    },
    getEloDeltaForPlayer(player: PublicPlayerModel): number | undefined {
      const result = this.eloResults.find((entry) => entry.color === player.color || entry.name === player.name);
      return result?.delta;
    },
    // Conglomerates: milestone/award VP is team-only and never folded into a player's own
    // victoryPointsBreakdown.total (see ConglomeratesExpansion.calculateTeamVictoryPoints on
    // the server) -- so ranking must compare each player's *team* total, not their own, or a
    // team's shared milestone/award VP would silently vanish from who's declared the winner.
    // Falls back to the player's own total when there's no team (not a Conglomerates game, or
    // this player has no team entry).
    playerRankingScore(player: PublicPlayerModel): number {
      const team = this.game.conglomerates?.teams.find((t) => t.playerColors.includes(player.color));
      return team?.victoryPoints.total ?? player.victoryPointsBreakdown.total;
    },
    getEndGamePlayerRowColorClass(color: Color): string {
      return playerColorClass(color, 'bg_transparent');
    },
    getTimer(p: PublicPlayerModel): string {
      return Timer.toString(p.timer);
    },
    getCorporationName(p: PublicPlayerModel): string[] {
      const cards = p.tableau;
      const corporationCards = cards
        .filter((card) => getCard(card.name)?.type === CardType.CORPORATION)
        .map((card) => card.name);
      return corporationCards.length === 0 ? [''] : corporationCards;
    },
    translateMilestoneDetails(data: MADetail): string {
      const args = (data.messageArgs || []).map($t);
      return translateTextWithParams(data.message, args);
    },
    translateAwardDetails(data: MADetail): string {
      if ( ! data.messageArgs || data.messageArgs.length < 3) {
        console.error( // data.message: ${0} place for ${1} award (funded by ${2})
          `Award detail has not enough data.
          It must contain at least 3 arguments:
          1) a Player's place in the race for the award
          2) translatable Award name
          3) not translatable Player name
          `,
        );
        return this.translateMilestoneDetails(data);
      }
      const message: Message = {
        message: data.message,
        data: [
          {
            type: LogMessageDataType.STRING,
            value: data.messageArgs[0],
          },
          {
            type: LogMessageDataType.AWARD,
            value: data.messageArgs[1] as AwardName,
          },
          {
            type: LogMessageDataType.PLAYER,
            value: data.messageArgs[2] as Color,
          },
        ],
      };
      return translateMessage(message);
    },
    /** What follows the name of one of MarsBot's VP lines: the M€ rate. */
    marsBotVPNote(player: PublicPlayerModel, name: string): string {
      const mcPerVP = player.marsBot?.mcPerVP;
      return name === 'M€ to VP' && mcPerVP !== undefined ? ` (${mcPerVP} M€/VP)` : '';
    },
  },
});

</script>

<style scoped>
.game-end-name-and-elo {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.game-end-elo-table {
  max-width: 560px;
}

.game-end-elo-heading {
  align-items: center;
  display: inline-flex;
  gap: 8px;
}

.game-end-elo-help {
  border: 1px solid currentColor;
  border-radius: 50%;
  color: #aaa;
  display: inline-flex;
  font-size: 12px;
  height: 18px;
  justify-content: center;
  line-height: 18px;
  width: 18px;
}

.game-end-elo-delta {
  font-weight: 700;
}

.game-end-elo-up {
  color: #4caf50;
}

.game-end-elo-down {
  color: #f44336;
}
</style>
