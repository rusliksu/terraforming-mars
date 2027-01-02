<template>
  <component v-if="initialPresentation !== undefined" :is="initialPresentation" :binding="presentationBinding" v-bind="$attrs" />
  <div v-else data-hotkey-group class="select-initial-cards" v-bind="$attrs">
    <PresentationHost :hosts="initialHosts.corporation" />
    <div v-if="playerCanChooseAridor" class="player-home-colony-cont">
      <div v-i18n>These are the colony tiles Aridor may choose from:</div>
      <div class="discarded-colonies-for-aridor">
        <div class="player-home-colony small-colony" v-for="colonyName in playerView.game.discardedColonies" :key="colonyName">
          <Colony :colony="getColony(colonyName)" :active="getColony(colonyName).isActive" />
        </div>
      </div>
    </div>
    <PresentationHost v-if="hasPrelude" :hosts="initialHosts.prelude" />
    <PresentationHost v-if="hasCeo" :hosts="initialHosts.ceo" />
    <PresentationHost :hosts="initialHosts.projects" />
    <template v-if="selectedCorporations.length === 1">
      <div><span v-i18n>Starting M€:</span> <div class="starting-megacredits">{{ getStartingMegacredits() }}</div></div>
      <div v-if="hasPrelude"><span v-i18n>After Preludes:</span> <div class="starting-megacredits">{{ getStartingMegacredits() + getAfterPreludes() }}</div></div>
    </template>
    <div v-if="warning !== undefined" class="tm-warning">
      <label class="label label-error">{{ $t(warning) }}</label>
    </div>
    <!-- :key=warning is a way of validating that the state of the button should change. If the warning changes, or disappears, that's a signal that the button might change. -->
    <AppButton :disabled="!valid" v-if="showsave" hotkey="confirm" @click="saveIfConfirmed" type="submit" :title="playerinput.buttonLabel" />
  </div>
  <ConfirmDialog message="Continue without buying any project cards?" ref="confirmation" @accept="confirmSelection" />
  <InputPortal :target="initialHosts.corporation.target.value">
    <SelectCard :playerView="playerView" :playerinput="corpCardOption" :showtitle="initialPresentation === undefined" :onsave="noop" @cardschanged="corporationChanged" />
  </InputPortal>
  <InputPortal v-if="hasPrelude" :target="initialHosts.prelude.target.value">
    <SelectCard :playerView="playerView" :playerinput="preludeCardOption" :showtitle="initialPresentation === undefined" :onsave="noop" @cardschanged="preludesChanged" />
  </InputPortal>
  <InputPortal v-if="hasCeo" :target="initialHosts.ceo.target.value">
    <SelectCard :playerView="playerView" :playerinput="ceoCardOption" :showtitle="initialPresentation === undefined" :onsave="noop" @cardschanged="ceosChanged" />
  </InputPortal>
  <InputPortal :target="initialHosts.projects.target.value">
    <SelectCard :playerView="playerView" :playerinput="projectCardOption" :showtitle="initialPresentation === undefined" :onsave="noop" @cardschanged="cardsChanged" />
  </InputPortal>
</template>

<script lang="ts">
import type {SaveAttempt} from '@/client/wrybit/inputs/saveAttempt';


import {defineComponent} from 'vue';
import {createInputHosts} from '@/client/wrybit/shell/inputHosts';
import InputPortal from '@/client/wrybit/shell/InputPortal.vue';
import PresentationHost from '@/client/wrybit/inputs/PresentationHost.vue';
import {InitialCardsBinding, InitialSectionKey, useInputPresentation} from '@/client/wrybit/inputs/presentation';

import AppButton from '@/client/components/common/AppButton.vue';
import {getCard, getCardOrThrow} from '@/client/cards/ClientCardManifest';
import {resolveCardModel} from '@/client/cards/CardModelMetadata';
import {CardName} from '@/common/cards/CardName';
import * as constants from '@/common/constants';
import {PlayerInputModel, SelectCardModel, SelectInitialCardsModel} from '@/common/models/PlayerInputModel';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import SelectCard from '@/client/components/SelectCard.vue';
import ConfirmDialog from '@/client/components/common/ConfirmDialog.vue';
import {getPreferences, Preferences, PreferencesManager} from '@/client/utils/PreferencesManager';
import {Tag} from '@/common/cards/Tag';
import {SelectInitialCardsResponse} from '@/common/inputs/InputResponse';
import {CardType} from '@/common/cards/CardType';
import Colony from '@/client/components/colonies/Colony.vue';
import {ColonyName} from '@/common/colonies/ColonyName';
import {ColonyModel, simpleColonyModel} from '@/common/models/ColonyModel';
import * as titles from '@/common/inputs/SelectInitialCards';
import {sum} from '@/common/utils/utils';
import {CardModel} from '@/common/models/CardModel';
import {ClientCard} from '@/common/cards/ClientCard';
import {CardDiscount} from '@/common/cards/Types';


type DataModel = {
  selectedCards: Array<CardName>,
  // End result will be a single CEO, but the player may select multiple while deciding what to keep.
  selectedCeos: Array<CardName>,
  // End result will be a single corporation, but the player may select multiple while deciding what to keep.
  selectedCorporations: Array<CardName>,
  selectedPreludes: Array<CardName>,
  projectCards: Array<CardModel>,
  projectBaseCosts: Partial<Record<CardName, number | undefined>>,
  valid: boolean,
  warning: string | undefined,
}

type Refs = {
  confirmation: InstanceType<typeof ConfirmDialog>;
};

// Project 10 refunds the entire starting hand when the first corporation resolves.
function initialCardCost(corporation: ClientCard): number {
  return corporation.name === CardName.PROJECT_TEN ? 0 : corporation.cardCost ?? constants.CARD_COST;
}

export default defineComponent({
  name: 'SelectInitialCards',
  inheritAttrs: false,
  setup() {
    return {initialPresentation: useInputPresentation('initialCards'), initialHosts: {
      corporation: createInputHosts(), prelude: createInputHosts(), ceo: createInputHosts(), projects: createInputHosts(),
    }};
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectInitialCardsModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectInitialCardsResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
      required: true,
    },
    showtitle: {
      type: Boolean,
      default: true,
    },
    preferences: {
      type: Object as () => Readonly<Preferences>,
      default: () => PreferencesManager.INSTANCE.values(),
    },
  },
  components: {
    InputPortal,
    PresentationHost,
    AppButton,
    SelectCard,
    ConfirmDialog,
    Colony,
  },
  data(): DataModel {
    return {
      selectedCards: [],
      selectedCeos: [],
      selectedCorporations: [],
      selectedPreludes: [],
      projectCards: [],
      projectBaseCosts: {},
      valid: false,
      warning: undefined,
    };
  },
  methods: {
    noop() {
      throw new Error('should not be called');
    },
    getAfterPreludes() {
      return sum(this.selectedPreludes.map((prelude) => {
        const card = getCardOrThrow(prelude);
        const base = card.startingMegaCredits ?? 0;
        // Head Start: gain 2 M€ for each project card in hand.
        const headStart = prelude === CardName.HEAD_START ? this.selectedCards.length * 2 : 0;
        return base + headStart + this.extra(prelude);
      }));
    },
    initializeProjectCards() {
      const option = getOption(this.playerinput.options, titles.SELECT_PROJECTS_TITLE);
      const projectBaseCosts: Partial<Record<CardName, number | undefined>> = {};
      this.projectCards = (option.cards ?? []).map((card) => {
        projectBaseCosts[card.name] = card.calculatedCost;
        return {...card};
      });
      this.projectBaseCosts = projectBaseCosts;
      this.refreshProjectCardCosts();
    },
    countCardTags(card: Pick<ClientCard, 'tags'>, tag: Tag): number {
      return card.tags.filter((cardTag) => cardTag === tag).length;
    },
    selectedSetupCards(): Array<ClientCard> {
      const cards: Array<ClientCard> = [];
      if (this.selectedCorporations.length === 1) {
        cards.push(getCardOrThrow(this.selectedCorporations[0]));
      }
      for (const prelude of this.selectedPreludes) {
        cards.push(getCardOrThrow(prelude));
      }
      return cards;
    },
    countSelectedSetupTags(tag: Tag): number {
      const existingTagCount = this.playerView.thisPlayer?.tags?.[tag] ?? 0;
      return existingTagCount + sum(this.selectedSetupCards().map((card) => this.countCardTags(card, tag)));
    },
    discountFromMetadata(discount: CardDiscount, projectCard: ClientCard): number {
      if (discount.tag === undefined) {
        return discount.amount;
      }
      const tagCount = this.countCardTags(projectCard, discount.tag);
      if (discount.per === 'card') {
        return tagCount > 0 ? discount.amount : 0;
      }
      return discount.amount * tagCount;
    },
    discountFromSpecialSetupCard(setupCard: ClientCard, projectCard: ClientCard): number {
      switch (setupCard.name) {
      case CardName.MARS_DIRECT:
        return this.countCardTags(projectCard, Tag.MARS) > 0 ? this.countSelectedSetupTags(Tag.MARS) : 0;
      default:
        return 0;
      }
    },
    getSetupDrivenDiscount(projectCard: ClientCard): number {
      return sum(this.selectedSetupCards().map((setupCard) => {
        const metadataDiscount = toArray(setupCard.cardDiscount).reduce((discountSum, discount) => {
          return discountSum + this.discountFromMetadata(discount, projectCard);
        }, 0);
        return metadataDiscount + this.discountFromSpecialSetupCard(setupCard, projectCard);
      }));
    },
    refreshProjectCardCosts() {
      for (const projectCardModel of this.projectCards) {
        const projectCard = resolveCardModel(projectCardModel);
        const baseCost = this.projectBaseCosts[projectCardModel.name] ?? projectCard.cost;
        if (baseCost === undefined) {
          projectCardModel.calculatedCost = undefined;
          continue;
        }
        projectCardModel.calculatedCost = Math.max(baseCost - this.getSetupDrivenDiscount(projectCard), 0);
      }
    },
    extra(prelude: CardName): number {
      const card = getCardOrThrow(prelude);
      switch (this.selectedCorporations.length === 1 ? this.selectedCorporations[0] : undefined) {
      // For each step you increase the production of a resource ... you also gain that resource.
      case CardName.MANUTECH:
        return card.productionBox?.megacredits ?? 0;

      // When you place a city tile, gain 3 M€.
      case CardName.THARSIS_REPUBLIC:
        switch (prelude) {
        case CardName.SELF_SUFFICIENT_SETTLEMENT:
        case CardName.EARLY_SETTLEMENT:
        case CardName.STRATEGIC_BASE_PLANNING:
          return 3;
        }
        return 0;

      // When ANY microbe tag is played ... lose 4 M€ or as much as possible.
      case CardName.PHARMACY_UNION:
        const tags = card.tags.filter((tag) => tag === Tag.MICROBE).length;
        return (-4 * tags);

      // When a microbe tag is played, incl. this, THAT PLAYER gains 2 M€,
      case CardName.SPLICE:
        const microbeTags = card.tags.filter((tag) => tag === Tag.MICROBE).length;
        return (2 * microbeTags);

      // Whenever Venus is terraformed 1 step, you gain 2 M€
      case CardName.APHRODITE:
        switch (prelude) {
        case CardName.VENUS_FIRST:
          return 4;
        case CardName.HYDROGEN_BOMBARDMENT:
          return 2;
        }
        return 0;

      // When any player raises any Moon Rate, gain 1M€ per step.
      case CardName.LUNA_FIRST_INCORPORATED:
        switch (prelude) {
        case CardName.FIRST_LUNAR_SETTLEMENT:
        case CardName.CORE_MINE:
        case CardName.BASIC_INFRASTRUCTURE:
          return 1;
        case CardName.MINING_COMPLEX:
          return 2;
        }
        return 0;

      // When you place an ocean tile, gain 4MC
      case CardName.POLARIS:
        switch (prelude) {
        case CardName.AQUIFER_TURBINES:
        case CardName.POLAR_INDUSTRIES:
          return 4;
        case CardName.GREAT_AQUIFER:
          return 8;
        }
        return 0;

      // Gain 4MC for playing a card with no tags.
      // Gain 1MC for playing a card with 1 tag.
      case CardName.SAGITTA_FRONTIER_SERVICES:
        const count = card.tags.filter((tag) => tag !== Tag.WILD).length;
        return count === 0 ? 4 : count === 1 ? 1 : 0;

      default:
        return 0;
      }
    },
    getStartingMegacredits() {
      if (this.selectedCorporations.length !== 1) {
        return NaN;
      }
      const corpName = this.selectedCorporations[0];
      const corporation = getCardOrThrow(corpName);
      // The ?? 0 is only because ClientCard applies to _all_ cards.

      let starting = corporation.startingMegaCredits ?? 0;
      starting -= this.selectedCards.length * initialCardCost(corporation);

      if (corpName === CardName.SAGITTA_FRONTIER_SERVICES) {
        // Effect for playing itself.
        starting += 4;
      }

      return starting;
    },
    saveIfConfirmed() {
      const projectCards = this.selectedCards.filter((name) => getCard(name)?.type !== CardType.PRELUDE);
      let showAlert = false;
      if (this.preferences.show_alerts && projectCards.length === 0) {
        showAlert = true;
      }
      if (showAlert) {
        this.typedRefs.confirmation.show();
      } else {
        this.saveData();
      }
    },
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectInitialCardsResponse) => void) {
      const reply = respond ?? this.onsave;
      const result: SelectInitialCardsResponse = {
        type: 'initialCards',
        responses: [],
      };

      if (this.selectedCorporations.length === 1) {
        result.responses.push({
          type: 'card',
          cards: [this.selectedCorporations[0]],
        });
      }
      if (this.hasPrelude) {
        result.responses.push({
          type: 'card',
          cards: this.selectedPreludes,
        });
      }
      if (this.hasCeo) {
        result.responses.push({
          type: 'card',
          cards: this.selectedCeos,
        });
      }
      result.responses.push({
        type: 'card',
        cards: this.selectedCards,
      });
      reply(result);
    },

    cardsChanged(cards: Array<CardName>) {
      this.selectedCards = cards;
      this.validate();
    },
    ceosChanged(cards: Array<CardName>) {
      this.selectedCeos = cards;
      this.validate();
    },
    corporationChanged(cards: Array<CardName>) {
      this.selectedCorporations = cards;
      this.refreshProjectCardCosts();
      this.validate();
    },
    preludesChanged(cards: Array<CardName>) {
      this.selectedPreludes = cards;
      this.refreshProjectCardCosts();
      this.validate();
    },

    calcuateWarning(): boolean {
      // Start with warning being empty.
      this.warning = undefined;
      if (this.selectedCorporations.length === 0) {
        this.warning = 'Select a corporation';
        return false;
      }
      if (this.selectedCorporations.length > 1) {
        this.warning = 'You selected too many corporations';
        return false;
      }
      if (this.hasPrelude) {
        const option = getOption(this.playerinput.options, titles.SELECT_PRELUDE_TITLE);
        if (this.selectedPreludes.length < option.min) {
          this.warning = option.min === 1 ? 'Select 1 prelude' : `Select ${option.min} preludes`;
          return false;
        }
        if (this.selectedPreludes.length > option.max) {
          this.warning = 'You selected too many preludes';
          return false;
        }
      }
      if (this.hasCeo) {
        if (this.selectedCeos.length < 1) {
          this.warning = 'Select 1 CEO';
          return false;
        }
        if (this.selectedCeos.length > 1) {
          this.warning = 'You selected too many CEOs';
          return false;
        }
      }
      if (this.selectedCards.length === 0) {
        this.warning = 'You haven\'t selected any project cards';
        return true;
      }
      return true;
    },
    validate() {
      this.valid = this.calcuateWarning();
    },
    confirmSelection() {
      this.saveData();
    },
    getColony(colonyName: ColonyName): ColonyModel {
      return simpleColonyModel(colonyName);
    },
  },
  computed: {
    presentationBinding(): InitialCardsBinding {
      const section = (key: InitialSectionKey, input: SelectCardModel, count: number, done: boolean) =>
        ({key, title: input.title, badge: input.min > 0 ? count + '/' + input.min : String(count), done, host: this.initialHosts[key]});
      const sections = [section('corporation', this.corpCardOption, this.selectedCorporations.length, this.selectedCorporations.length === 1)];
      if (this.hasPrelude) {
        sections.push(section('prelude', this.preludeCardOption, this.selectedPreludes.length,
          this.selectedPreludes.length >= this.preludeCardOption.min && this.selectedPreludes.length <= this.preludeCardOption.max));
      }
      if (this.hasCeo) {
        sections.push(section('ceo', this.ceoCardOption, this.selectedCeos.length, this.selectedCeos.length === 1));
      }
      sections.push(section('projects', this.projectCardOption, this.selectedCards.length, false));
      const corporation = this.selectedCorporations.length === 1 ? getCardOrThrow(this.selectedCorporations[0]) : undefined;
      const cardCost = corporation === undefined ? undefined : initialCardCost(corporation);
      const purchase = cardCost === undefined ? undefined : this.selectedCards.length * cardCost;
      const afterPurchase = corporation === undefined ? undefined : this.getStartingMegacredits();
      const preludes = this.hasPrelude ? this.getAfterPreludes() : undefined;
      return {playerView: this.playerView, playerinput: this.playerinput, showtitle: this.showtitle, showsave: this.showsave,
        sections, aridorColonies: this.playerCanChooseAridor ? this.playerView.game.discardedColonies.map(this.getColony) : undefined,
        starting: afterPurchase === undefined ? undefined : afterPurchase + (purchase ?? 0), preludes, purchase,
        remaining: afterPurchase === undefined ? undefined : afterPurchase + (preludes ?? 0), cardCost, purchasedCount: this.selectedCards.length,
        valid: this.valid, warning: this.warning, save: () => this.saveIfConfirmed()};
    },
    typedRefs(): Refs {
      return this.$refs as Refs;
    },
    playerCanChooseAridor() {
      return this.playerView.dealtCorporationCards.some((card) => card.name === CardName.ARIDOR);
    },
    hasPrelude() {
      return hasOption(this.playerinput.options, titles.SELECT_PRELUDE_TITLE);
    },
    hasCeo() {
      return hasOption(this.playerinput.options, titles.SELECT_CEO_TITLE);
    },
    corpCardOption() {
      const option = getOption(this.playerinput.options, titles.SELECT_CORPORATION_TITLE);
      if (getPreferences().experimental_ui) {
        option.min = 1;
        option.max = option.cards.length;
      }
      return option;
    },
    preludeCardOption() {
      const option = getOption(this.playerinput.options, titles.SELECT_PRELUDE_TITLE);
      return {
        ...option,
        title: option.min === 1 ? 'Select 1 Prelude card' : option.title,
        max: getPreferences().experimental_ui ? option.cards.length : option.max,
      };
    },
    ceoCardOption() {
      const option = getOption(this.playerinput.options, titles.SELECT_CEO_TITLE);
      if (getPreferences().experimental_ui) {
        option.max = option.cards.length;
      }
      return option;
    },
    projectCardOption() {
      const option = getOption(this.playerinput.options, titles.SELECT_PROJECTS_TITLE);
      return {
        ...option,
        cards: this.projectCards.length > 0 ? this.projectCards : option.cards,
      };
    },
  },
  created() {
    this.initializeProjectCards();
  },
  mounted() {
    this.validate();
  },
});

function toArray<T>(value: ReadonlyArray<T> | T | undefined): Array<T> {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? Array.from(value) : [value as T];
}

function getOption(options: Array<PlayerInputModel>, title: string): SelectCardModel {
  const option = options.find((option) => option.title === title);
  if (option === undefined) {
    throw new Error('invalid input, missing option');
  }
  if (option.type !== 'card') {
    throw new Error('invalid input, Not a SelectCard option');
  }
  return option;
}

function hasOption(options: Array<PlayerInputModel>, title: string): boolean {
  const option = options.find((option) => option.title === title);
  return option !== undefined;
}
</script>
