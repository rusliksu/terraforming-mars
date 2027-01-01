<template>
  <div id="player-home" :class="{'with-turmoil': game.turmoil, 'player-home--experimental': experimentalLayout, 'player-home--placing': hasSpaceInput(playerView.waitingFor)}"
    :data-active-panel="layoutPanel" :style="{'--player-layout-board-scale': layoutBoardScale}">
    <div v-if="experimentalLayout" class="player-layout-toolbar">
      <div><strong>{{ thisPlayer.name }}</strong> · {{ thisPlayer.megacredits }} M€ <small v-i18n>Experimental layout</small></div>
      <button type="button" class="btn" data-test="classic-layout" @click="useClassicLayout" v-i18n>Classic layout</button>
    </div>
    <TopBar :playerView="playerView" />
    <div v-if="game.phase === 'end'">
      <div class="player-home-block">
        <DynamicTitle title="This game is over!" :color="thisPlayer.color" />
        <a :href="'the-end?id='+ playerView.id" v-i18n>Go to game results</a>
      </div>
    </div>

    <Sidebar
      :actingPlayer="isPlayerActing(playerView)"
      :playerColor="thisPlayer.color"
      :generation="game.generation"
      :coloniesCount="game.colonies.length"
      :temperature="game.temperature"
      :oxygen="game.oxygenLevel"
      :oceans="game.oceans"
      :venus="game.venusScaleLevel"
      :turmoil="game.turmoil"
      :moonData="game.moon"
      :gameOptions="game.gameOptions"
      :gameMode="game.mode"
      :lastSoloGeneration="game.lastSoloGeneration"
      :deckSize="game.deckSize"
      :discardPileSize="game.discardPileSize"
      :otherDeckSizes="game.otherDeckSizes" />

    <div v-if="thisPlayer.tableau.length > 0" data-player-panels>
      <div class="player-home-block player-layout-board" data-layout-panel="board">
        <GameBoardView
          ref="gameBoardView"
          :game="game"
          :tileView="tileView"
          :players="playerView.players"
          @toggleTileView="cycleTileView()"
        />
      </div>

      <a class="hotkey-target"></a>
      <PlayersOverview class="player-home-block player-home-block--players nofloat" data-layout-panel="players" :playerView="playerView" id="shortkey-playersoverview" />

      <a class="hotkey-target"></a>
      <div class="player-home-block nofloat player-layout-log" data-layout-panel="log" v-if="!isInitialDraftingPhase">
        <LogPanel :viewModel="playerView" :step="game.step" @spaceClicked="onSpaceClicked" />
      </div>

      <a class="hotkey-target"></a>
      <div class="player-home-block player-home-block--actions nofloat" data-layout-panel="actions">
        <a name="actions" class="player-home-anchor"></a>
        <DynamicTitle title="Actions" :color="thisPlayer.color" />
        <InputHost v-if="game.phase !== 'end'">
          <WaitingFor :playerView="playerView" :waitingfor="playerView.waitingFor" :requestId="playerView.requestId" />
        </InputHost>
      </div>

      <div class="player-home-block player-home-block--hand" data-layout-panel="cards" v-if="playerView.draftedCards.length > 0">
        <DynamicTitle title="Drafted cards" :color="thisPlayer.color" />
        <div v-for="card in playerView.draftedCards" :key="card.name" class="cardbox">
          <Card :card="card" />
        </div>
      </div>

      <a name="cards" class="player-home-anchor"></a>
      <div class="player-home-block player-home-block--hand" data-layout-panel="cards" v-if="cardsInHandCount > 0" id="shortkey-hand">
        <div class="hiding-card-button-row">
          <DynamicTitle title="Cards In Hand" :color="thisPlayer.color" />
          <div :class="getHideButtonClass('HAND')" @click.prevent="toggle('HAND')">
            <div class="played-cards-count">{{ cardsInHandCount.toString() }}</div>
            <div class="played-cards-selection" v-i18n>{{ getToggleLabel('HAND') }}</div>
          </div>
          <div class="text-overview" v-i18n>[ toggle cards in hand ]</div>
          <CardSortButtons v-model:sortOrder="handSortOrder" />
        </div>
        <SortableCards v-show="isVisible('HAND')" :playerId="playerView.id"
          :cards="playerView.preludeCardsInHand
            .concat(playerView.ceoCardsInHand)
            .concat(playerView.cardsInHand)" v-model:sortOrder="handSortOrder" />
      </div>

      <div class="player-home-block player-home-block--cards" data-layout-panel="cards">
        <div class="hiding-card-button-row">
          <DynamicTitle title="Played Cards" :color="thisPlayer.color" />
          <div class="played-cards-filters">
            <div :class="getHideButtonClass('ACTIVE')" @click.prevent="toggle('ACTIVE')">
              <div class="played-cards-count">{{ playedCards.active.length }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('ACTIVE') }}</div>
            </div>
            <div :class="getHideButtonClass('AUTOMATED')" @click.prevent="toggle('AUTOMATED')">
              <div class="played-cards-count">{{ playedCards.automated.length }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('AUTOMATED') }}</div>
            </div>
            <div :class="getHideButtonClass('EVENT')" @click.prevent="toggle('EVENT')">
              <div class="played-cards-count">{{ playedCards.events.length }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('EVENT') }}</div>
            </div>
          </div>
          <div class="text-overview" v-i18n>[ toggle cards filters ]</div>
        </div>
        <div v-for="card in playedCards.corporations" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" />
        </div>
        <div v-for="card in playedCards.ceos" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" />
        </div>
        <div v-show="isVisible('ACTIVE')" v-for="card in sortActiveCards(playedCards.active)" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" />
        </div>

        <StackedCards v-show="isVisible('AUTOMATED')" :cards="playedCards.automated" />

        <StackedCards v-show="isVisible('EVENT')" :cards="playedCards.events" />

      </div>

      <div v-if="thisPlayer.selfReplicatingRobotsCards.length > 0" class="player-home-block" data-layout-panel="cards">
        <DynamicTitle title="Self-replicating Robots cards" :color="thisPlayer.color" />
        <div>
          <div v-for="card in thisPlayer.selfReplicatingRobotsCards" :key="card.name" class="cardbox">
            <Card :card="card" />
          </div>
        </div>
      </div>
    </div>

    <div v-if="thisPlayer.underworldData.tokens.length > 0" data-layout-panel="cards">
      <DynamicTitle title="Claimed Underground Resource Tokens" :color="thisPlayer.color" />
      <UndergroundTokens :underworldData="thisPlayer.underworldData" />
    </div>

    <template v-if="thisPlayer.tableau.length === 0">
      <PlayerSetupView :playerView="playerView" :tileView="tileView" @toggleTileView="cycleTileView()" />
    </template>

    <div v-if="game.colonies.length > 0" class="player-home-block" data-layout-panel="board" ref="colonies" id="shortkey-colonies">
      <a name="colonies" class="player-home-anchor hotkey-target"></a>
      <DynamicTitle title="Colonies" :color="thisPlayer.color" />
      <div class="colonies-fleets-cont">
        <div class="colonies-player-fleets" v-for="colonyPlayer in playerView.players" :key="colonyPlayer.color">
          <div :class="'colonies-fleet colonies-fleet-'+ colonyPlayer.color" v-for="idx in getFleetsCountRange(colonyPlayer)" :key="idx"></div>
        </div>
      </div>
      <div class="player-home-colony-cont">
        <div class="player-home-colony" v-for="colony in game.colonies" :key="colony.name">
          <Colony :colony="colony" :active="colony.isActive" />
        </div>
      </div>
    </div>

    <div>
      <a :href="'/spectator?id=' +game.spectatorId" target="_blank" rel="noopener noreferrer" v-i18n>Spectator link</a>
    </div>
    <PurgeWarning :expectedPurgeTimeMs="game.expectedPurgeTimeMs" />
    <ExperimentalPlayerNavigation v-if="experimentalLayout && thisPlayer.tableau.length > 0"
      :activePanel="layoutPanel" :cardCount="cardsInHandCount" @navigate="navigateLayout" />
    <HotkeyHelpDialog :open="keyboardShortcutOpened" :expansions="hotkeyExpansions" @close="keyboardShortcutOpened = false" />
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';

import Card from '@/client/components/card/Card.vue';
import PlayersOverview from '@/client/components/overview/PlayersOverview.vue';
import WaitingFor from '@/client/components/WaitingFor.vue';
import InputHost from '@/client/wrybit/shell/InputHost.vue';
import Sidebar from '@/client/components/Sidebar.vue';
import Colony from '@/client/components/colonies/Colony.vue';
import LogPanel from '@/client/components/logpanel/LogPanel.vue';
import GameBoardView from '@/client/components/GameBoardView.vue';
import PlayerSetupView from '@/client/components/PlayerSetupView.vue';
import DynamicTitle from '@/client/components/common/DynamicTitle.vue';
import SortableCards from '@/client/components/SortableCards.vue';
import CardSortButtons from '@/client/components/CardSortButtons.vue';
import {SortOrder} from '@/client/utils/SortOrder';
import TopBar from '@/client/components/TopBar.vue';
import StackedCards from '@/client/components/StackedCards.vue';
import PurgeWarning from '@/client/components/common/PurgeWarning.vue';
import UndergroundTokens from '@/client/components/underworld/UndergroundTokens.vue';
import HotkeyHelpDialog from '@/client/components/hotkeys/HotkeyHelpDialog.vue';
import {gameExpansions} from '@/client/hotkeys/hotkeyActions';
import {getPreferences, Preferences, PreferencesManager} from '@/client/utils/PreferencesManager';
import {GameModel} from '@/common/models/GameModel';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {getPlayedCardGroups, isCardActivated} from '@/client/utils/CardUtils';
import {sortActiveCards} from '@/client/utils/ActiveCardsSortingOrder';
import {Phase} from '@/common/Phase';
import {HomeMixin} from '@/client/mixins/HomeMixin';
import {setDocumentTitle} from '@/client/utils/documentTitle';
import ExperimentalPlayerNavigation, {PlayerLayoutPanel} from '@/client/components/ExperimentalPlayerNavigation.vue';
import {PlayerInputModel} from '@/common/models/PlayerInputModel';
import {KeyboardNavigation} from '@/client/components/KeyboardNavigation';
import {SpaceId} from '@/common/Types';
import {enforceClassicViewport, releaseDeviceViewport, requestDeviceViewport} from '@/client/utils/viewport';

type PlayerHomeModel = {
  showHand: boolean;
  showActiveCards: boolean;
  showAutomatedCards: boolean;
  showEventCards: boolean;
  /** Current sort order of the hand, or undefined before the player picks one and after they reorder by hand. */
  handSortOrder: SortOrder | undefined;
  layoutPanel: PlayerLayoutPanel;
  layoutWidth: number;
  magnifiedCard: HTMLElement | undefined;
  scrollTimer: number | undefined;
}

type ToggleableCardType = 'HAND' | 'ACTIVE' | 'AUTOMATED' | 'EVENT';

const typeToDataModel: Record<ToggleableCardType, {key: 'showHand' | 'showActiveCards' | 'showAutomatedCards' | 'showEventCards', preference: keyof Preferences}> = {
  HAND: {key: 'showHand', preference: 'hide_hand'},
  ACTIVE: {key: 'showActiveCards', preference: 'hide_active_cards'},
  AUTOMATED: {key: 'showAutomatedCards', preference: 'hide_automated_cards'},
  EVENT: {key: 'showEventCards', preference: 'hide_event_cards'},
} as const;

const EXPERIMENTAL_LAYOUT_VIEWPORT_OWNER = 'classic-experimental-layout';

function hasSpaceInput(input: PlayerInputModel | undefined): boolean {
  return input !== undefined && (input.type === 'space' ||
    ((input.type === 'and' || input.type === 'or') && input.options.some(hasSpaceInput)));
}

export default defineComponent({
  name: 'PlayerHome',
  mixins: [HomeMixin],
  data(): PlayerHomeModel {
    const preferences = getPreferences();
    return {
      showHand: !preferences.hide_hand,
      showActiveCards: !preferences.hide_active_cards,
      showAutomatedCards: !preferences.hide_automated_cards,
      showEventCards: !preferences.hide_event_cards,
      handSortOrder: undefined,
      layoutPanel: this.playerView.waitingFor === undefined || hasSpaceInput(this.playerView.waitingFor) ? 'board' : 'actions',
      layoutWidth: window.innerWidth,
      magnifiedCard: undefined,
      scrollTimer: undefined,
    };
  },
  watch: {
    experimentalLayout: {
      handler: 'updateLayoutViewport',
      immediate: true,
    },
    'playerView.waitingFor'(input: PlayerInputModel | undefined, previous: PlayerInputModel | undefined) {
      if (this.experimentalLayout && input !== undefined && !input.optional && input.type !== previous?.type) {
        this.navigateLayout(hasSpaceInput(input) ? 'board' : 'actions');
      }
    },
    showHand: function hide_hand() {
      PreferencesManager.INSTANCE.set('hide_hand', !this.showHand);
    },
    showActiveCards: function toggle_active_cards() {
      PreferencesManager.INSTANCE.set('hide_active_cards', !this.showActiveCards);
    },
    showAutomatedCards: function toggle_automated_cards() {
      PreferencesManager.INSTANCE.set('hide_automated_cards', !this.showAutomatedCards);
    },
    showEventCards: function toggle_event_cards() {
      PreferencesManager.INSTANCE.set('hide_event_cards', !this.showEventCards);
    },
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
  },
  computed: {
    experimentalLayout(): boolean {
      return getPreferences().experimental_layout;
    },
    layoutBoardScale(): number {
      return Math.min(1, Math.max(0.3, (this.layoutWidth - 48) / 670));
    },
    thisPlayer(): PublicPlayerModel {
      return this.playerView.thisPlayer;
    },
    game(): GameModel {
      return this.playerView.game;
    },
    hotkeyExpansions(): Array<string> {
      return gameExpansions(this.game.gameOptions.expansions);
    },
    playedCards() {
      return getPlayedCardGroups(this.thisPlayer.tableau);
    },
    cardsInHandCount(): number {
      const playerView = this.playerView;
      return playerView.cardsInHand.length + playerView.preludeCardsInHand.length + playerView.ceoCardsInHand.length;
    },
    isCardActivated(): typeof isCardActivated {
      return isCardActivated;
    },
    sortActiveCards(): typeof sortActiveCards {
      return sortActiveCards;
    },
    isInitialDraftingPhase(): boolean {
      return (this.game.phase === Phase.INITIALDRAFTING) && this.game.gameOptions.initialDraftVariant;
    },
  },

  components: {
    DynamicTitle,
    Card,
    PlayersOverview,
    WaitingFor,
    InputHost,
    Sidebar,
    Colony,
    LogPanel,
    SortableCards,
    CardSortButtons,
    TopBar,
    GameBoardView,
    PlayerSetupView,
    StackedCards,
    PurgeWarning,
    UndergroundTokens,
    HotkeyHelpDialog,
    ExperimentalPlayerNavigation,
  },
  mounted() {
    setDocumentTitle(this.game.name);
    window.addEventListener('resize', this.updateLayoutWidth);
    if (!window.matchMedia?.('(hover: none)').matches) {
      this.$el.addEventListener('transitionrun', this.onCardTransition);
      window.addEventListener('scroll', this.onPageScroll, {passive: true});
    }
    if (this.experimentalLayout && hasSpaceInput(this.playerView.waitingFor)) {
      this.navigateLayout('board');
    }
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.updateLayoutWidth);
    this.$el.removeEventListener('transitionrun', this.onCardTransition);
    window.removeEventListener('scroll', this.onPageScroll);
    window.clearTimeout(this.scrollTimer);
    this.updateLayoutViewport(false);
  },
  methods: {
    hasSpaceInput,
    // A wheel tick can put a different card under the pointer before scroll fires.
    onCardTransition(event: TransitionEvent) {
      const card = event.target;
      if (this.scrollTimer !== undefined || event.propertyName !== 'transform' ||
          !(card instanceof HTMLElement) || !card.classList.contains('filter-div')) {
        return;
      }
      if (card.matches(':hover')) {
        this.magnifiedCard = card;
      } else if (this.magnifiedCard === card) {
        this.magnifiedCard = undefined;
      }
    },
    onPageScroll() {
      if (this.experimentalLayout) {
        return;
      }
      if (this.scrollTimer === undefined) {
        if (getPreferences().magnify_cards) {
          this.magnifiedCard?.setAttribute('data-scroll-origin', '');
        }
        // Hover also raises stacked cards when magnification is off.
        this.$el.setAttribute('data-page-scrolling', '');
      }
      window.clearTimeout(this.scrollTimer);
      // Allow for the gap between individual mouse wheel ticks.
      this.scrollTimer = window.setTimeout(() => {
        this.magnifiedCard?.removeAttribute('data-scroll-origin');
        this.$el.removeAttribute('data-page-scrolling');
        this.scrollTimer = undefined;
      }, 220);
    },
    navigateLayout(panel: PlayerLayoutPanel) {
      this.layoutPanel = panel;
      if (this.layoutWidth < 1400) {
        this.$nextTick(() => this.$el.querySelector(`[data-layout-panel="${panel}"]`)?.scrollIntoView({block: 'start'}));
      }
    },
    navigatePage(event: KeyboardEvent) {
      const panels: Partial<Record<string, PlayerLayoutPanel>> = {
        [KeyboardNavigation.GAMEBOARD]: 'board',
        [KeyboardNavigation.PLAYERSOVERVIEW]: 'players',
        [KeyboardNavigation.HAND]: 'cards',
        [KeyboardNavigation.COLONIES]: 'board',
      };
      const panel = panels[event.code];
      if (this.experimentalLayout && panel !== undefined && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey &&
        event.target instanceof HTMLElement && event.target.tagName !== 'INPUT') {
        this.layoutPanel = panel;
        this.$nextTick(() => HomeMixin.methods?.navigatePage.call(this, event));
      } else {
        HomeMixin.methods?.navigatePage.call(this, event);
      }
    },
    onSpaceClicked(spaceId: SpaceId) {
      if (this.experimentalLayout) {
        this.layoutPanel = 'board';
      }
      this.$nextTick(() => HomeMixin.methods?.onSpaceClicked.call(this, spaceId));
    },
    updateLayoutWidth() {
      this.layoutWidth = window.innerWidth;
    },
    updateLayoutViewport(enabled: boolean) {
      if (enabled) {
        requestDeviceViewport(EXPERIMENTAL_LAYOUT_VIEWPORT_OWNER);
      } else {
        releaseDeviceViewport(EXPERIMENTAL_LAYOUT_VIEWPORT_OWNER);
        // A classic page always lays out for the classic canvas, even if a Wrybit or
        // experimental surface left the tag at the device width.
        enforceClassicViewport();
      }
      this.updateLayoutWidth();
    },
    useClassicLayout() {
      PreferencesManager.INSTANCE.set('experimental_layout', false);
    },
    isPlayerActing(playerView: PlayerViewModel) : boolean {
      return playerView.game.mode === 'multiplayer' && playerView.waitingFor !== undefined;
    },
    getFleetsCountRange(player: PublicPlayerModel): Array<number> {
      const fleetsRange = [];
      for (let i = 0; i < player.fleetSize - player.tradesThisGeneration; i++) {
        fleetsRange.push(i);
      }
      return fleetsRange;
    },
    toggle(type: ToggleableCardType): void {
      this[typeToDataModel[type].key] = !this[typeToDataModel[type].key];
    },
    isVisible(type: ToggleableCardType): boolean {
      return this[typeToDataModel[type].key];
    },
    getToggleLabel(hideType: ToggleableCardType): string {
      const val = this[typeToDataModel[hideType].key];
      return val ? '✔' : '';
    },
    getHideButtonClass(hideType: ToggleableCardType): string {
      const prefix = 'hiding-card-button ';
      switch (hideType) {
      case 'HAND':
        return prefix + (this.showHand ? 'hand-toggle' : 'hand-toggle-transparent');
      case 'ACTIVE':
        return prefix + (this.showActiveCards ? 'active' : 'active-transparent');
      case 'AUTOMATED':
        return prefix + (this.showAutomatedCards ? 'automated' : 'automated-transparent');
      case 'EVENT':
        return prefix + (this.showEventCards ? 'event' : 'event-transparent');
      }
    },
  },
});

</script>
