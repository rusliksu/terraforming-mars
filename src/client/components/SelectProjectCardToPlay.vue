<template>
  <component v-if="projectPresentation !== undefined" :is="projectPresentation" :binding="presentationBinding" v-bind="$attrs" />
  <div v-else data-hotkey-group class="payments-cont" v-bind="$attrs">
    <div v-if="showtitle === true">{{ $t(playerinput.title) }}</div>
    <template v-for="c in cards" :key="c.name">
      <label v-if="isVisible(c)" class="payments_cards">
        <input v-if="!c.isDisabled" class="hidden" type="radio" v-model="cardName" :value="c.name">
        <Card class="cardbox" :card="c">
          <template #beforeTags>
            <ProjectSynergies v-if="c.playCost && !c.isDisabled" :preview="c.playCost" />
          </template>
        </Card>
        <div v-if="c.additionalProjectCosts?.conglomeratesCost !== undefined" class="card-warning"
          v-i18n="[c.additionalProjectCosts.conglomeratesCost]"
          data-test="conglomerates-cost"
        >
          This currently costs ${0} Coordination
        </div>
      </label>
    </template>
    <template v-if="card !== undefined && card.additionalProjectCosts">
      <div v-if="card.additionalProjectCosts.aeronGenomicsResources" class="card-warning"
        v-i18n="[$t(card.name), card.additionalProjectCosts.aeronGenomicsResources, 'animals', $t(CardName.AERON_GENOMICS)]"
      >
        Playing ${0} consumes ${1} ${2} from ${3}
      </div>
      <div v-if="card.additionalProjectCosts.thinkTankResources" class="card-warning"
        v-i18n="[$t(card.name), card.additionalProjectCosts.thinkTankResources, 'data', $t(CardName.THINK_TANK)]">
        Playing ${0} consumes ${1} ${2} from ${3}
      </div>
      <div v-if="card.additionalProjectCosts.redsCost" class="card-warning" v-i18n="[$t(card.name), card.additionalProjectCosts.redsCost, $t('Reds')]">
        Playing ${0} will cost ${1} M€ more because ${2} are in power
      </div>
    </template>
    <WarningsComponent v-if="card !== undefined" :warnings="card.warnings" />

    <div :class="{'project-checkout': isProjectCard}">
      <CardImpactPanel v-if="showPaymentSection && card" :card="card" />
      <PresentationHost :hosts="paymentHost" />
    </div>
  </div>
  <InputPortal :target="paymentHost.target.value">
    <PaymentForm
      v-if="showPaymentSection"
      ref="paymentForm"
      :key="cardName"
      :project="isProjectCard"
      :cost="cost"
      :order="order"
      :ledger="ledger"
      :showsave="showsave"
      :buttonLabel="playerinput.buttonLabel"
      :itemName="cardName"
      @change="(p) => payment = p"
      @save="doSave" />
  </InputPortal>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import {SpendableResource} from '@/common/inputs/Spendable';
import Card from '@/client/components/card/Card.vue';
import {getClientCard} from '@/client/cards/CustomCardAdapter';
import {CardModel} from '@/common/models/CardModel';
import {CardOrderStorage} from '@/client/utils/CardOrderStorage';
import {PaymentWidgetMixin} from '@/client/mixins/PaymentWidgetMixin';
import {SelectProjectCardToPlayModel} from '@/common/models/PlayerInputModel';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {Tag} from '@/common/cards/Tag';
import {Units} from '@/common/Units';
import {CardName} from '@/common/cards/CardName';
import {SelectProjectCardToPlayResponse} from '@/common/inputs/InputResponse';
import WarningsComponent from '@/client/components/WarningsComponent.vue';
import CardImpactPanel from '@/client/components/cardImpact/CardImpactPanel.vue';
import ProjectSynergies from '@/client/components/cardImpact/ProjectSynergies.vue';
import PaymentForm from '@/client/components/PaymentForm.vue';
import {Ledger} from '@/client/components/PaymentLedger';
import {createInputHosts} from '@/client/wrybit/shell/inputHosts';
import InputPortal from '@/client/wrybit/shell/InputPortal.vue';
import PresentationHost from '@/client/wrybit/inputs/PresentationHost.vue';
import {ProjectCardBinding, useInputPresentation} from '@/client/wrybit/inputs/presentation';
import {Payment} from '@/common/inputs/Payment';
import {useSaveSession, withSaveAttempt} from '@/client/wrybit/inputs/saveAttempt';
import type {MaybePromise, SaveAttempt, SaveOutcome} from '@/client/wrybit/inputs/saveAttempt';
import {getPreferences} from '@/client/utils/PreferencesManager';

export default defineComponent({
  name: 'SelectProjectCardToPlay',
  inheritAttrs: false,
  setup() {
    return {projectPresentation: useInputPresentation('projectCard'), paymentHost: createInputHosts(), saveSession: useSaveSession()};
  },
  mixins: [PaymentWidgetMixin],
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectProjectCardToPlayModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectProjectCardToPlayResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
    },
    showtitle: {
      type: Boolean,
    },
  },
  computed: {
    presentationBinding(): ProjectCardBinding {
      return {
        playerView: this.playerView, playerinput: this.playerinput, showtitle: this.showtitle,
        cards: this.cards, card: this.card, cardName: this.cardName, paymentHost: this.paymentHost,
        select: (name) => {
          this.cardName = name;
        },
        clearSelection: () => {
          this.cardName = undefined;
          this.card = undefined;
        },
      };
    },
    order(): ReadonlyArray<SpendableResource> {
      return ([
        'steel',
        'titanium',
        'heat',
        'energy',
        'plants',
        'microbes',
        'nereidMicrobes',
        'floaters',
        'anyFloaters',
        'lunaArchivesScience',
        'seeds',
        'graphene',
        'kuiperAsteroids',
        'auroraiData',
        'spireScience',
        'megacredits',
      ] as const).filter(this.canUse);
    },
    ledger(): Ledger {
      return this.buildLedger(this.order, this.reserveUnits);
    },
    tags(): ReadonlyArray<Tag> {
      return this.card !== undefined ? (getClientCard(this.card)?.tags ?? []) : [];
    },
    reserveUnits(): Units {
      return this.card?.reserveUnits ?? Units.EMPTY;
    },
    CardName(): typeof CardName {
      return CardName;
    },
    showPaymentSection(): boolean {
      return this.card !== undefined && this.card.isDisabled !== true;
    },
    isProjectCard(): boolean {
      return this.showPaymentSection && this.card?.standardProjectCanPayWith === undefined;
    },
    canUseTitaniumRegularly(): boolean {
      return this.tags.includes(Tag.SPACE) ||
          this.playerView.thisPlayer.lastCardPlayed === CardName.LAST_RESORT_INGENUITY;
    },
    experimentalUI(): boolean {
      return getPreferences().experimental_ui;
    },
  },
  watch: {
    // Vue runs watchers before re-rendering the component that owns them, so
    // available units are updated before PaymentForm remounts via :key and reads them.
    cardName(newVal: string | undefined) {
      if (newVal === undefined) {
        return;
      }
      this.card = this.getCard();
      this.cost = this.card.calculatedCost ?? 0;
      this.updateAvailableUnits();
    },
  },
  data() {
    let card: CardModel | undefined;
    let cards: ReadonlyArray<CardModel> = [];
    if ((this.playerinput?.cards?.length ?? 0) > 0) {
      cards = CardOrderStorage.getOrdered(
        CardOrderStorage.getCardOrder(this.playerView.id),
        this.playerinput.cards,
      );
      card = cards[0];
    }
    return {
      cardName: card?.name,
      card: card,
      cards: cards,
      cost: card?.calculatedCost ?? 0,
      available: Units.of({}),
    };
  },
  components: {
    PresentationHost,
    InputPortal,
    Card,
    PaymentForm,
    CardImpactPanel,
    ProjectSynergies,
    WarningsComponent,
  },
  created() {
    if (this.cards.length === 0) {
      return;
    }
    this.updateAvailableUnits();
  },
  methods: {
    /* Disabled hand cards are shown only in the experimental UI. Standard projects are always shown. */
    isVisible(card: CardModel): boolean {
      return this.experimentalUI || !card.isDisabled || card.standardProjectCanPayWith !== undefined;
    },
    getCard() {
      const card = this.cards.find((c) => c.name === this.cardName);
      if (card === undefined) {
        throw new Error(`card not found ${this.cardName}`);
      }
      return card;
    },
    updateAvailableUnits() {
      const thisPlayer = this.playerView.thisPlayer;
      this.available.steel = Math.max(thisPlayer.steel - this.reserveUnits.steel, 0);
      this.available.titanium = Math.max(thisPlayer.titanium - this.reserveUnits.titanium, 0);
      this.available.heat = Math.max(this.availableHeat() - this.reserveUnits.heat, 0);
      this.available.energy = Math.max(thisPlayer.energy - this.reserveUnits.energy, 0);
      this.available.plants = Math.max(thisPlayer.plants - this.reserveUnits.plants, 0);
    },
    canUse(unit: SpendableResource): boolean {
      if (this.card === undefined) {
        return false;
      }
      const canPayWith = this.card.standardProjectCanPayWith;
      if (canPayWith !== undefined) {
        // Standard project: use explicit payment rules from the server
        switch (unit) {
        case 'megacredits':
          return true;
        // auroraiData and spireScience are always accepted by standard projects
        // (see StandardProjectCard.canPlayOptions.)
        case 'auroraiData':
        case 'spireScience':
          return true;
        case 'heat':
          return this.playerinput.paymentOptions.heat === true;
        case 'energy':
          return this.playerinput.paymentOptions.energy === true;
        case 'steel':
          return canPayWith.steel === true;
        case 'titanium':
          return canPayWith.titanium === true ||
              this.playerinput.paymentOptions.lunaTradeFederationTitanium === true;
        case 'seeds':
          return canPayWith.seeds === true;
        case 'kuiperAsteroids':
          return canPayWith.kuiperAsteroids === true;
        case 'anyFloaters':
          return canPayWith.anyFloaters === true;
        case 'plants':
        case 'microbes':
        case 'nereidMicrobes':
        case 'floaters':
        case 'lunaArchivesScience':
        case 'graphene':
          return false;
        default: throw new Error('Unknown unit ' + unit);
        }
      } else {
        // Regular project card: tag-based payment rules
        switch (unit) {
        case 'megacredits':
          return true;
        case 'heat':
          return this.playerinput.paymentOptions.heat === true;
        case 'energy':
          return this.playerinput.paymentOptions.energy === true;
        case 'steel':
          return this.tags.includes(Tag.BUILDING) ||
          this.playerView.thisPlayer.lastCardPlayed === CardName.LAST_RESORT_INGENUITY ||
          (this.tags.includes(Tag.CITY) && this.playerView.thisPlayer.tableau.some((c) => c.name === CardName.BLOCKHOUSE));
        case 'titanium':
          return this.canUseTitaniumRegularly ||
          this.playerinput.paymentOptions.lunaTradeFederationTitanium === true;
        case 'plants':
          return this.tags.includes(Tag.BUILDING) && this.playerinput.paymentOptions.plants === true;
        case 'microbes':
          return this.tags.includes(Tag.PLANT);
        case 'nereidMicrobes':
          return this.tags.includes(Tag.JOVIAN);
        case 'floaters':
          return this.tags.includes(Tag.VENUS);
        case 'lunaArchivesScience':
          return this.tags.includes(Tag.MOON);
        case 'seeds':
          return this.tags.includes(Tag.PLANT);
        case 'graphene':
          return this.tags.includes(Tag.SPACE) ||
            this.tags.includes(Tag.CITY);
        case 'kuiperAsteroids':
        case 'auroraiData':
        case 'spireScience':
        case 'anyFloaters':
          return false;
        default:
          throw new Error('Unknown unit ' + unit);
        }
      }
    },
    /** @override */
    getTitaniumResourceRate(): number {
      const titaniumValue = this.playerView.thisPlayer.titaniumValue;
      if (this.canUseTitaniumRegularly || this.card?.standardProjectCanPayWith?.titanium === true) {
        return titaniumValue;
      }
      return titaniumValue - 1;
    },
    saveData(attempt?: SaveAttempt, respond?: (response: SelectProjectCardToPlayResponse) => void): MaybePromise<SaveOutcome> {
      const reply = respond ?? this.onsave;
      return withSaveAttempt(this.saveSession, attempt, (current) => {
        const card = this.card;
        if (card === undefined) {
          return 'invalid';
        }
        const publish = (payment: Payment) => {
          if (current.isCurrent() && this.card?.name === card.name) {
            reply({type: 'projectCard', card: card.name, payment});
          }
        };
        const paymentForm = this.$refs.paymentForm as InstanceType<typeof PaymentForm> | undefined;
        if (paymentForm !== undefined) {
          return paymentForm.handleSave(current, publish);
        }
        publish(this.payment);
        return 'saved';
      });
    },
    doSave(payment?: Payment) {
      if (this.card === undefined) {
        return;
      }
      this.onsave({type: 'projectCard', card: this.card.name, payment: payment ?? this.payment});
    },
  },
});
</script>
