<template>
  <component v-if="cardPresentation !== undefined" :is="cardPresentation" :binding="presentationBinding" />
  <div v-else data-hotkey-group class="wf-component wf-component--select-card select-card-tools">
    <template v-if="showtitle === true">
      <div v-if="introSourceCard !== undefined" class="nofloat select-card-intro">
        <div class="select-card-intro-card">
          <Card :card="{name: introSourceCard}" />
        </div>
        <div class="select-card-intro-text">
          <div class="select-card-intro-name">{{ $t(introSourceCard) }}</div>
          <div v-if="introDescription !== undefined" class="select-card-intro-hint">{{ $t(introDescription) }}</div>
          <div v-if="!isGenericIntroTitle" class="select-card-intro-question">{{ $t(introTitle) }}</div>
        </div>
      </div>
      <div v-else class="nofloat wf-component-title">{{ $t(introTitle) }}</div>
    </template>
    <CardFilterBar v-if="showsFilterBar" :cards="orderedCards" :filter="filter" :context="filterContext" :show-zoom="false">
      <template #sort="{compact}">
        <HandSortControl v-if="isHandSelection" :playerView="playerView" :compact="compact" :allowManual="true" />
        <CardSortMenu v-else v-model="playedSortOrder" :compact="compact" :allowManual="false" />
      </template>
    </CardFilterBar>
    <CardFilterEmptyHint v-if="nothingShown" @reset="resetFilter" />
    <label v-for="card in orderedCards" :key="card.name" :data-card-name="card.name" :class="[getCardBoxClass(card), visibilityClass(card), pickClass(card)]" @click="keepCurrentPick(card)">
      <input v-if="!card.isDisabled" type="checkbox" v-model="cards" :value="card" :disabled="playerinput.max !== undefined && cards.length >= playerinput.max && !cards.some((selected) => selected.name === card.name)">
      <Card :card="card" :actionUsed="isCardActivated(card)" :robotCard="robotCard(card)">
        <span v-if="currentPicks.has(card.name) && !proposed(card)" class="current-pick-tab"
          :role="card.isDisabled ? 'button' : undefined" :tabindex="card.isDisabled ? 0 : undefined"
          :aria-label="card.isDisabled ? $t('Keep current pick') : undefined"
          @keydown.enter.prevent="keepCurrentPick(card)" @keydown.space.prevent="keepCurrentPick(card)">
          {{ (cardsSelected() === 0 ? '✓ ' : '') + $t(cardsSelected() === 0 ? 'Your pick – can be changed' : 'Previous pick') }}
        </span>
        <template v-if="playerinput.showOwner">
          <div :class="'card-owner-label player-translucent-bg-color-'+ getOwner(card).color">
            {{ getOwner(card).name }}
          </div>
        </template>
      </Card>
    </label>
    <div v-if="hasCardWarning()" class="card-warning" v-i18n>{{ warning }}</div>
    <WarningsComponent :warnings="warnings" />
    <div v-if="showsave === true" class="nofloat select-card-actions">
      <span v-if="hiddenSelectedCount > 0" class="card-filter-hidden-note">{{ $t('Selected cards hidden by filters') }}: {{ hiddenSelectedCount }}</span>
      <AppButton v-if="showSelectAll" @click="toggleSelectAll" type="submit" :title="allSelected ? $t('Deselect All') : $t('Select All')" />
      <AppButton :disabled="!canSave() || (isOptionalToManyCards && cardsSelected() === 0)" type="submit" hotkey="confirm" @click="saveData()" :title="buttonLabel()" />
      <AppButton :disabled="isOptionalToManyCards && cardsSelected() > 0" v-if="isOptionalToManyCards" hotkey="cancel" @click="saveData()" type="submit" :title="$t('Skip this action')" />
    </div>
  </div>
</template>

<script lang="ts">
import type {SaveAttempt} from '@/client/wrybit/inputs/saveAttempt';
import type {CardVisibility} from '@/client/wrybit/visuals/common/cardVisibility';
import type {CardFilter, CardFilterContext} from '@/client/wrybit/visuals/cardfilter/cardFilter';

import {defineComponent} from 'vue';
import AppButton from '@/client/components/common/AppButton.vue';
import WarningsComponent from '@/client/components/WarningsComponent.vue';
import {Color} from '@/common/Color';
import {Message} from '@/common/logs/Message';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {CardOrderStorage} from '@/client/utils/CardOrderStorage';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import Card from '@/client/components/card/Card.vue';
import {CardModel} from '@/common/models/CardModel';
import {CardName} from '@/common/cards/CardName';
import {SelectCardModel} from '@/common/models/PlayerInputModel';
import {sortActiveCards} from '@/client/utils/ActiveCardsSortingOrder';
import {SortOrder, sortCards} from '@/client/utils/SortOrder';
import {SelectCardResponse} from '@/common/inputs/InputResponse';
import {Warning} from '@/common/cards/Warning';
import {CardSelectionBinding, useInputPresentation} from '@/client/wrybit/inputs/presentation';
import {partition} from '@/common/utils/utils';
import {cardDescriptionText, inputSourceCard, isGenericTitle} from '@/client/wrybit/inputs/inputSourceCard';
import {fullTabTitle} from '@/client/wrybit/inputs/orOptionsShortLabels';
import {currentDraftPicks, isDraftInput, keepDraftCardOrder} from '@/client/wrybit/inputs/draftCards';
import CardFilterBar from '@/client/wrybit/visuals/cardfilter/CardFilterBar.vue';
import CardFilterEmptyHint from '@/client/wrybit/visuals/cardfilter/CardFilterEmptyHint.vue';
import CardSortMenu from '@/client/wrybit/visuals/cardfilter/CardSortMenu.vue';
import HandSortControl from '@/client/wrybit/visuals/HandSortControl.vue';
import {emptyCardFilter, resetCardFilter} from '@/client/wrybit/visuals/cardfilter/cardFilter';
import {activateCardFilterOwner, cardVisibility, handCardFilter, playedCardFilter, playedCardsSortOrder} from '@/client/wrybit/visuals/cardfilter/cardFilterState';
import {handSortState} from '@/client/wrybit/visuals/cardfilter/handSort';

type Owner = {
  name: string;
  color: Color;
}

type WidgetDataModel = {
  // The selected items
  cards: Array<CardModel>;
  warning: string | Message | undefined;
  warnings: ReadonlyArray<Warning> | undefined;
  owners: Map<CardName, Owner>,
}

export default defineComponent({
  name: 'SelectCard',
  emits: ['cardschanged'],
  setup() {
    return {cardPresentation: useInputPresentation('card')};
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectCardModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectCardResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
      required: false,
      default: false,
    },
    showtitle: {
      type: Boolean,
    },
  },
  data(): WidgetDataModel {
    return {
      cards: [],
      warning: undefined,
      owners: new Map(),
      warnings: undefined,
    };
  },
  components: {
    Card,
    WarningsComponent,
    AppButton,
    CardFilterBar,
    CardFilterEmptyHint,
    CardSortMenu,
    HandSortControl,
  },
  watch: {
    cards() {
      this.$emit('cardschanged', this.getData());
    },
    'playerView.id': {
      handler(id: string) {
        activateCardFilterOwner(id);
      },
      immediate: true,
    },
  },
  methods: {
    cardsSelected(): number {
      return this.cards.length;
    },
    getData(): Array<CardName> {
      return this.cards.map((card) => card.name);
    },
    hasCardWarning() {
      // This is pretty clunky, to be honest.
      if (this.cards.length === 1) {
        this.warnings = this.cards[0].warnings;
      }
      return false;
    },

    canSave() {
      const len = this.getData().length;
      if (len < this.playerinput.min) {
        return false;
      }
      if (len > this.playerinput.max) {
        return false;
      }
      return true;
    },
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectCardResponse) => void) {
      const reply = respond ?? this.onsave;
      reply({type: 'card', cards: this.getData()});
    },
    getCardBoxClass(card: CardModel): string {
      if (this.playerinput.showOwner && this.getOwner(card) !== undefined) {
        return 'cardbox cardbox-with-owner-label';
      }
      return 'cardbox';
    },
    findOwner(card: CardModel): Owner | undefined {
      for (const player of this.playerView.players) {
        if (player.tableau.find((c) => c.name === card.name)) {
          return {name: player.name, color: player.color};
        }
      }
      return undefined;
    },
    getOwner(card: CardModel): Owner {
      return this.owners.get(card.name) ?? {name: 'unknown', color: 'neutral'};
    },
    isOwnCard(card: CardModel): boolean {
      return this.getOwner(card).color === this.playerView.thisPlayer.color;
    },
    isCardActivated(card: CardModel): boolean {
      // Copied from PlayerMixin.
      return this.playerView.thisPlayer.actionsThisGeneration.includes(card.name);
    },
    buttonLabel(): string | Message {
      if (this.playerinput.max === 1) {
        return this.playerinput.buttonLabel;
      }
      return {
        message: this.playerinput.buttonLabel + ' ${0}',
        data: [{
          type: LogMessageDataType.RAW_STRING,
          value: String(this.cardsSelected()),
        }],
      };
    },
    robotCard(card: CardModel): CardModel | undefined {
      return this.playerView.thisPlayer.selfReplicatingRobotsCards?.find((r) => r.name === card.name);
    },
    toggleSelectAll() {
      if (this.allSelected) {
        this.cards = [];
      } else {
        this.cards = this.selectableCards.slice();
      }
    },
    visibilityOf(card: CardModel): CardVisibility {
      return cardVisibility(card, this.filter, this.filterContext);
    },
    visibilityClass(card: CardModel): string | undefined {
      const visibility = this.visibilityOf(card);
      return visibility === 'shown' ? undefined : 'card-filter-' + visibility;
    },
    proposed(card: CardModel): boolean {
      return this.cards.some((selected) => selected.name === card.name);
    },
    pickClass(card: CardModel): string | undefined {
      if (!this.currentPicks.has(card.name) || this.proposed(card)) {
        return undefined;
      }
      return this.cardsSelected() === 0 ? 'cardbox--current-pick' : 'cardbox--current-pick-replaced';
    },
    keepCurrentPick(card: CardModel) {
      if (card.isDisabled && this.currentPicks.has(card.name)) {
        this.cards = [];
      }
    },
    resetFilter() {
      resetCardFilter(this.filter);
    },
  },
  computed: {
    introSourceCard(): CardName | undefined {
      return inputSourceCard(this.playerinput);
    },
    introDescription(): string | undefined {
      return this.introSourceCard === undefined ? undefined : cardDescriptionText(this.introSourceCard);
    },
    introTitle(): string | Message {
      return fullTabTitle(this.playerinput.title);
    },
    isGenericIntroTitle(): boolean {
      return isGenericTitle(this.introTitle);
    },
    isDraft(): boolean {
      if (this.playerView.thisPlayer === undefined || this.playerView.waitingFor === undefined) {
        return false;
      }
      return isDraftInput(this.playerView, this.playerinput);
    },
    isHandSelection(): boolean {
      if (this.playerinput.cards === undefined) {
        return false;
      }
      const hand = [
        ...(this.playerView.preludeCardsInHand ?? []),
        ...(this.playerView.ceoCardsInHand ?? []),
        ...(this.playerView.cardsInHand ?? []),
      ];
      const inHand = new Set(hand.map((card) => card.name));
      return this.playerinput.cards.some((card) => inHand.has(card.name));
    },
    showsFilterBar(): boolean {
      return this.isHandSelection || this.playerinput.selectBlueCardAction;
    },
    filter(): CardFilter {
      if (this.isHandSelection) {
        return handCardFilter;
      }
      if (this.playerinput.selectBlueCardAction) {
        return playedCardFilter;
      }
      return emptyCardFilter();
    },
    filterContext(): CardFilterContext {
      return {withCost: this.isHandSelection};
    },
    playedSortOrder: {
      get(): SortOrder | undefined {
        return playedCardsSortOrder.value;
      },
      set(value: SortOrder | undefined) {
        playedCardsSortOrder.value = value;
      },
    },
    orderedCards(): ReadonlyArray<CardModel> {
      let cards: ReadonlyArray<CardModel> = [];
      if (this.playerinput.cards !== undefined) {
        if (this.isDraft) {
          cards = keepDraftCardOrder(this.playerView.id, this.playerinput.cards);
        } else if (this.playerinput.selectBlueCardAction) {
          cards = sortActiveCards(this.playerinput.cards);
          if (this.playedSortOrder !== undefined) {
            cards = sortCards(cards, this.playedSortOrder);
          }
        } else {
          handSortState(this.playerView.id).revision;
          cards = CardOrderStorage.getOrdered(
            CardOrderStorage.getCardOrder(this.playerView.id),
            this.playerinput.cards,
          );
        }
      }

      if (this.playerinput.showOwner) {
        // Optimization so getOwners isn't repeatedly called.
        this.owners.clear();
        this.playerinput.cards.forEach((card) => {
          const owner = this.findOwner(card);
          if (owner !== undefined) {
            this.owners.set(card.name, owner);
          }
        });
        // A player rarely wants to remove resources from their own cards, so those come last.
        cards = partition(cards, (card) => !this.isOwnCard(card)).flat();
      }
      return cards;
    },
    currentPicks(): ReadonlySet<CardName> {
      if (this.playerinput.cards === undefined || this.playerView.draftedCards === undefined ||
          this.playerView.thisPlayer === undefined || this.playerView.waitingFor === undefined) {
        return new Set();
      }
      return currentDraftPicks(this.playerView, this.playerinput);
    },
    nothingShown(): boolean {
      return this.orderedCards.length > 0 && this.orderedCards.every((card) => this.visibilityOf(card) === 'hidden');
    },
    hiddenSelectedCount(): number {
      return this.cards.filter((card) => this.visibilityOf(card) === 'hidden').length;
    },
    presentationBinding(): CardSelectionBinding {
      const orderedCards = this.orderedCards;
      this.hasCardWarning();
      return {
        playerView: this.playerView, playerinput: this.playerinput, showtitle: this.showtitle, showsave: this.showsave,
        orderedCards, selected: this.cards, count: this.cardsSelected(),
        optionalMany: this.isOptionalToManyCards, showSelectAll: this.showSelectAll, allSelected: this.allSelected,
        buttonLabel: this.buttonLabel(), warning: this.warning, warnings: this.warnings,
        owner: (card) => this.getOwner(card), robotCard: (card) => this.robotCard(card),
        canSave: this.canSave(), select: (cards) => {
          this.cards = cards;
        },
        toggleAll: () => this.toggleSelectAll(), save: () => this.saveData(),
      };
    },
    selectOnlyOneCard() : boolean {
      return this.playerinput.max === 1 && this.playerinput.min === 1;
    },
    isOptionalToManyCards(): boolean {
      return this.playerinput.max !== undefined &&
             this.playerinput.max > 1 &&
             this.playerinput.min === 0;
    },
    selectableCards(): Array<CardModel> {
      return this.playerinput.cards.filter((card) => !card.isDisabled);
    },
    showSelectAll(): boolean {
      return this.playerinput.showSelectAll === true &&
             !this.selectOnlyOneCard &&
             this.selectableCards.length > 1;
    },
    allSelected(): boolean {
      return Array.isArray(this.cards) && this.cards.length === this.selectableCards.length;
    },
  },
});

</script>
