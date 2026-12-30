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
          <div v-if="!isGenericIntroTitle" class="select-card-intro-question"><MessageText :message="introTitle" :playerView="playerView" /></div>
        </div>
      </div>
      <div v-else class="nofloat wf-component-title"><MessageText :message="introTitle" :playerView="playerView" /></div>
    </template>
    <label v-for="card in orderedCards" :key="card.name" :data-card-name="card.name" :class="[getCardBoxClass(card), pickClass(card)]" @click="keepCurrentPick(card)">
      <input v-if="!card.isDisabled" type="checkbox" v-model="selection" :value="card" :disabled="selectionFull && !proposed(card)">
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
      <AppButton v-if="showSelectAll" @click="toggleSelectAll" type="submit" :title="allSelected ? $t('Deselect All') : $t('Select All')" />
      <AppButton :disabled="!canSave() || (showSkip && cardsSelected() === 0)" type="submit" hotkey="confirm" @click="saveData()" :title="buttonLabel()" />
      <AppButton v-if="showSkip" :disabled="cardsSelected() > 0" hotkey="cancel" @click="skip()" type="submit" :title="$t('Skip this action')" />
    </div>
  </div>
</template>

<script lang="ts">
import type {SaveAttempt} from '@/client/wrybit/inputs/saveAttempt';

import {defineComponent} from 'vue';
import AppButton from '@/client/components/common/AppButton.vue';
import WarningsComponent from '@/client/components/WarningsComponent.vue';
import MessageText from '@/client/components/common/MessageText.vue';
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
import {SelectCardResponse} from '@/common/inputs/InputResponse';
import {Warning} from '@/common/cards/Warning';
import {CardSelectionBinding, useInputPresentation} from '@/client/wrybit/inputs/presentation';
import {partition} from '@/common/utils/utils';
import {cardDescriptionText, inputSourceCard, isGenericTitle} from '@/client/wrybit/inputs/inputSourceCard';
import {fullTabTitle} from '@/client/wrybit/inputs/orOptionsShortLabels';
import {currentDraftPicks, isDraftInput, keepDraftCardOrder, rememberDraftSelection, restoreDraftSelection} from '@/client/wrybit/inputs/draftCards';

type Owner = {
  name: string;
  color: Color;
}

type WidgetDataModel = {
  // The selected items
  cards: Array<CardModel>;
  selectionExpired: boolean;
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
      selectionExpired: false,
      warning: undefined,
      owners: new Map(),
      warnings: undefined,
    };
  },
  components: {
    Card,
    WarningsComponent,
    AppButton,
    MessageText,
  },
  watch: {
    draftStep: {
      immediate: true,
      handler(step: string | undefined) {
        const hadSelection = this.cards.length > 0;
        if (step !== undefined) {
          this.cards = restoreDraftSelection(this.playerView, step, this.playerinput);
        } else if (this.cards.length > 0) {
          this.cards = [];
        }
        this.selectionExpired = hadSelection && this.cards.length === 0;
      },
    },
    selectableCards(available: Array<CardModel>) {
      if (this.cards.length === 0) {
        return;
      }
      const current = this.cards.map(({name}) => available.find((card) => card.name === name))
        .filter((card) => card !== undefined);
      // Losing the last pick must not turn a pending confirmation into a skip.
      this.selectionExpired = current.length === 0;
      this.cards = current;
    },
    cards() {
      if (this.draftStep !== undefined) {
        rememberDraftSelection(this.playerView.id, this.draftStep, this.getData());
      }
      this.$emit('cardschanged', this.getData());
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
      const names = this.getData();
      return !this.selectionExpired && names.length >= this.playerinput.min && names.length <= this.playerinput.max &&
        new Set(names).size === names.length && names.every((name) => this.selectableCards.some((card) => card.name === name));
    },
    skip() {
      if (this.cards.length === 0 && this.playerinput.min === 0) {
        this.selectionExpired = false;
        this.saveData();
      }
    },
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectCardResponse) => void): 'invalid' | void {
      if (!this.canSave()) {
        return 'invalid';
      }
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
      const buttonLabel = this.playerinput.buttonLabel;
      if (this.singlePick || typeof buttonLabel !== 'string') {
        return buttonLabel;
      }
      return {
        message: buttonLabel + ' ${0}',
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
      this.selection = this.allSelected ? [] : this.selectableCards.slice();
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
        this.selection = [];
      }
    },
  },
  computed: {
    draftStep(): string | undefined {
      if (!this.isDraft) {
        return undefined;
      }
      // Restoring a saved game creates a fresh requestId for the same draft hand.
      const {id, gameId, game, draftedCards} = this.playerView;
      const {cards, optional, min, max} = this.playerinput;
      return JSON.stringify({
        id, gameId, generation: game.generation, phase: game.phase, optional: !!optional, min, max,
        offered: cards.map((card) => card.name).sort(),
        disabled: cards.filter((card) => card.isDisabled).map((card) => card.name).sort(),
        kept: draftedCards.map((card) => card.name).sort(),
      });
    },
    singlePick(): boolean {
      return this.playerinput.max === 1;
    },
    selectionFull(): boolean {
      return !this.singlePick && this.cards.length >= this.playerinput.max;
    },
    selection: {
      get(): Array<CardModel> {
        return this.cards;
      },
      set(cards: Array<CardModel>) {
        this.selectionExpired = false;
        this.cards = this.singlePick ? cards.slice(-1) : cards;
      },
    },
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
    orderedCards(): ReadonlyArray<CardModel> {
      let cards: ReadonlyArray<CardModel> = [];
      if (this.playerinput.cards !== undefined) {
        if (this.isDraft) {
          cards = keepDraftCardOrder(this.playerView.id, this.playerinput.cards);
        } else if (this.playerinput.selectBlueCardAction) {
          cards = sortActiveCards(this.playerinput.cards);
        } else {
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
    presentationBinding(): CardSelectionBinding {
      const orderedCards = this.orderedCards;
      this.hasCardWarning();
      return {
        playerView: this.playerView, playerinput: this.playerinput, showtitle: this.showtitle, showsave: this.showsave,
        orderedCards, selected: this.cards, count: this.cardsSelected(),
        showSkip: this.showSkip, showSelectAll: this.showSelectAll, allSelected: this.allSelected,
        buttonLabel: this.buttonLabel(), warning: this.warning, warnings: this.warnings,
        owner: (card) => this.getOwner(card), robotCard: (card) => this.robotCard(card),
        canSave: this.canSave(), selectionFull: this.selectionFull, select: (cards) => {
          this.selection = cards;
        },
        toggleAll: () => this.toggleSelectAll(), save: () => this.saveData(), skip: () => this.skip(),
      };
    },
    showSkip(): boolean {
      return this.playerinput.min === 0 && (this.playerinput.max > 1 || this.selectionExpired);
    },
    selectableCards(): Array<CardModel> {
      return (this.playerinput.cards ?? []).filter((card) => !card.isDisabled);
    },
    showSelectAll(): boolean {
      return this.playerinput.showSelectAll === true &&
             !this.singlePick &&
             this.selectableCards.length > 1;
    },
    allSelected(): boolean {
      return Array.isArray(this.cards) && this.cards.length === this.selectableCards.length;
    },

  },
});

</script>
