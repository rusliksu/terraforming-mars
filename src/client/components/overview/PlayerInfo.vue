<template>
  <div class="player-info" :class="colorClass">
    <div class="player-status-and-res">
      <div class="player-status">
        <div class="player-info-details">
          <div class="player-info-name-row">
            <span class="player-info-name" @click="togglePlayerDetails">
              {{ playerSymbol + player.name }}
              <a v-if="discordProfileUrl !== undefined" class="player-info-discord" :href="discordProfileUrl" target="_blank" :title="$t('Discord profile')" @click.stop>
                <DiscordLogo class="player-info-discord-logo" />
              </a>
            </span>
            <span
              v-if="player.isBotControlled"
              class="bot-controlled-marker"
              :title="$t('This player is controlled by a bot')"
              :aria-label="$t('This player is controlled by a bot')"
              role="status">BOT</span>
            <PlayerEloBadge v-if="!readOnly" :playerName="player.name" :playerUser="player.discordId" :tooltipCss="tooltipCss" :compact="true" :eloDelta="eloDelta" />
          </div>
          <span v-if="player.color === 'credicor'" class="player-persona-title">Магистр Кредикора</span>
          <span @click="togglePlayerDetails" v-for="(corporationName, index) in corporationNames" :key="index" v-i18n>
            <div class="player-info-corp" :title="$t(corporationName)">
              {{ corporationName }}
            </div>
          </span>
        </div>
        <div>
          <div class="icon-first-player" v-if="firstForGen && playerView.players.length > 1 && !hasMarsBot" v-i18n>1st</div>
          <PlayerStatus :timer="player.timer" :showTimer="playerView.game.gameOptions.showTimers" :liveTimer="!readOnly && playerView.game.phase !== Phase.END" :firstForGen="firstForGen" :actionLabel="actionLabel" />
        </div>
      </div>
      <PlayerResources :player="player" :conglomeratesExpansion="playerView.game.gameOptions.expansions?.conglomerates ?? false" />
      <div class="player-played-cards">
        <div class="player-played-cards-top">
          <div class="played-cards-elements">
            <div class="played-cards-icon hiding-card-button active"></div>
            <div class="played-cards-icon hiding-card-button automated"></div>
            <div class="played-cards-icon hiding-card-button event"></div>
            <div class="played-cards-count">{{ numberOfPlayedCards }}</div>
          </div>
        </div>
        <AppButton class="played-cards-button player-table-button" size="tiny" @click="togglePlayerDetails" :title="tableButtonLabel()" />
        <AppButton v-if="canViewSpectatorHand()" class="played-cards-button spectator-hand-button" size="tiny" @click="toggleSpectatorHand" :title="spectatorHandButtonLabel()" />
      </div>
      <TagBuffs class="tag-display player-board-blue-action-counter" :buffs="actionDetails"
        :label="player.availableBlueCardActions ? 'Available card actions' : 'Unused actions (availability may vary)'"
        :class="actionDetails.length ? undefined : tooltipCss" :data-tooltip="$t('The number of available actions on active cards')">
        <div class="tag-count tag-action-card">
          <div class="blue-stripe"></div>
          <div class="red-arrow"></div>
        </div>
        <span class="tag-count-display">{{ availableBlueActionCount }}</span>
      </TagBuffs>
    </div>
    <PlayerTags :player="player" :playerView="playerView" :hideZeroTags="hideZeroTags" :isTopBar="isTopBar" />
    <PlayerAlliedParty :player="player" :morePartiesExpansion="playerView.game.gameOptions.expansions?.moreParties ?? false" />
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import {ViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import PlayerResources from '@/client/components/overview/PlayerResources.vue';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {actionText} from '@/client/components/overview/tagBuffs';
import PlayerTags from '@/client/components/overview/PlayerTags.vue';
import PlayerAlliedParty from '@/client/components/overview/PlayerAlliedParty.vue';
import PlayerStatus from '@/client/components/overview/PlayerStatus.vue';
import PlayerEloBadge from '@/client/components/overview/PlayerEloBadge.vue';
import {playerColorClass} from '@/common/utils/utils';
import {vueRoot} from '@/client/components/vueRoot';
import {range} from '@/common/utils/utils';
import AppButton from '@/client/components/common/AppButton.vue';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {Phase} from '@/common/Phase';
import {ActionLabel} from './ActionLabel';
import {playerSymbol} from '@/client/utils/playerSymbol';
import {playerTableauVisibilityKey, spectatorHandVisibilityKey} from './playerVisibilityKeys';
import DiscordLogo from '@/client/components/auth/DiscordLogo.vue';

export default defineComponent({
  name: 'PlayerInfo',
  props: {
    readOnly: {
      type: Boolean,
      default: false,
    },
    player: {
      type: Object as () => PublicPlayerModel,
      required: true,
    },
    playerView: {
      type: Object as () => ViewModel,
      required: true,
    },
    firstForGen: {
      type: Boolean,
      default: false,
    },
    actionLabel: {
      type: String as () => ActionLabel,
      required: true,
    },
    playerIndex: {
      type: Number,
      required: true,
    },
    hideZeroTags: {
      type: Boolean,
      default: false,
    },
    isTopBar: {
      type: Boolean,
      default: false,
    },
    eloDelta: {
      type: Number,
      required: false,
      default: undefined,
    },
  },
  components: {
    DiscordLogo,
    AppButton,
    PlayerResources,
    PlayerTags,
    TagBuffs,
    PlayerAlliedParty,
    PlayerEloBadge,
    PlayerStatus,
  },
  computed: {
    tooltipCss(): string {
      return 'tooltip tooltip-' + (this.isTopBar ? 'bottom' : 'top');
    },
    /** The Discord profile of the user holding this seat, when the viewer may see it. */
    discordProfileUrl(): string | undefined {
      if (this.player.discordId === undefined) {
        return undefined;
      }
      return 'https://discord.com/users/' + encodeURIComponent(this.player.discordId);
    },
    playerSymbol(): string {
      return playerSymbol(this.player.color, ' ');
    },
    Phase(): typeof Phase {
      return Phase;
    },
    buttonLabel(): string {
      return this.isPinned(this.playerIndex) ? 'hide' : 'show';
    },
    colorClass(): string {
      return playerColorClass(this.player.color, 'bg_transparent');
    },
    numberOfPlayedCards(): number {
      return this.player.tableau.length;
    },
    actionDetails() {
      const names = this.player.availableBlueCardActions ?? this.player.tableau
        .map((card) => card.name)
        .filter((name) => {
          const card = getCard(name);
          return card?.hasAction && card.type !== CardType.CEO && !this.player.actionsThisGeneration?.includes(name);
        });
      return names.map((source) => ({source, text: actionText(source)}));
    },
    availableBlueActionCount(): number {
      return this.player.availableBlueCardActionCount;
    },
    corporationNames(): string[] {
      const cards = this.player.tableau;
      const corporationCards = cards
        .filter((card) => getCard(card.name)?.type === CardType.CORPORATION)
        .map((card) => card.name);
      return corporationCards.length === 0 ? [''] : corporationCards;
    },
    // TODO(kberg): Show who is first against MarsBot once the server alternates the first player.
    hasMarsBot(): boolean {
      return this.playerView.players.some((player) => player.marsBot !== undefined);
    },
  },
  methods: {
    isPinned(playerIndex: number): boolean {
      return vueRoot(this).getVisibilityState(playerTableauVisibilityKey(playerIndex));
    },
    pin(playerIndex: number) {
      return vueRoot(this).setVisibilityState(playerTableauVisibilityKey(playerIndex), true);
    },
    unpin(playerIndex: number) {
      return vueRoot(this).setVisibilityState(playerTableauVisibilityKey(playerIndex), false);
    },
    pinPlayer() {
      let hiddenPlayersIndexes = [];
      const playerPinned = this.isPinned(this.playerIndex);

      // if player is already pinned, add to hidden players (toggle)
      hiddenPlayersIndexes = range(this.playerView.players.length - 1);
      if (!playerPinned) {
        this.pin(this.playerIndex);
        hiddenPlayersIndexes = hiddenPlayersIndexes.filter(
          (index) => index !== this.playerIndex,
        );
      }
      for (let i = 0; i < hiddenPlayersIndexes.length; i++) {
        if (hiddenPlayersIndexes.includes(i)) {
          this.unpin(i);
        }
      }
    },
    tableButtonLabel(): string {
      return this.isPinned(this.playerIndex) ? 'hide table' : 'table';
    },
    isSpectatorHandPinned(playerIndex: number): boolean {
      return vueRoot(this).getVisibilityState(spectatorHandVisibilityKey(playerIndex));
    },
    pinSpectatorHand(playerIndex: number) {
      return vueRoot(this).setVisibilityState(spectatorHandVisibilityKey(playerIndex), true);
    },
    unpinSpectatorHand(playerIndex: number) {
      return vueRoot(this).setVisibilityState(spectatorHandVisibilityKey(playerIndex), false);
    },
    spectatorHandButtonLabel(): string {
      return 'hand';
    },
    canViewSpectatorHand(): boolean {
      return false;
    },
    toggleSpectatorHand() {
      const handPinned = this.isSpectatorHandPinned(this.playerIndex);
      const playerCount = this.playerView.players.length;
      for (let i = 0; i < playerCount; i++) {
        this.unpinSpectatorHand(i);
      }
      if (!handPinned) {
        this.pinSpectatorHand(this.playerIndex);
      }
    },
    togglePlayerDetails() {
      // for the player viewing this page => scroll to cards UI
      if (this.player.color === this.playerView.thisPlayer?.color) {
        const el = document.getElementsByClassName(
          'sidebar-icon--cards',
        )[0] as HTMLElement;
        el.click();

        return;
      }
      // any other player show cards container and hide all other
      this.pinPlayer();
    },
    getClasses(): string {
      return `player-info ${playerColorClass(this.player.color, 'bg_transparent')}`;
    },
    spectatorHandCardCount(): number {
      const cards = this.player.spectatorCards;
      if (cards === undefined) {
        return 0;
      }
      return cards.cardsInHand.length + cards.preludeCardsInHand.length + cards.ceoCardsInHand.length;
    },
  },
});
</script>
