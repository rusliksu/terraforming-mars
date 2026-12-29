<template>
  <div class="card-container filter-div hover-hide-res" :class="cardClasses">
    <div class="card-content-wrapper" v-i18n @mouseover="hovering = true" @mouseleave="hovering = false">
      <div v-if="!isStandardProject" class="card-cost-and-tags">
        <div><CardCost :amount="cost" :newCost="reducedCost" :titanium="isInfrastructure" /></div>
        <div v-if="showPlayerCube" :class="playerCubeClass"></div>
        <CardHelp v-if="helpText !== undefined" :name="card.name" :helpText="helpText" :hovering="hovering" />
        <CardAssembledInfo v-if="card.assembled !== undefined" :info="card.assembled" :title="cardDisplayTitle ?? card.name" :hovering="hovering" />
        <CardTags :tags="tags" />
      </div>
      <CardTitle :title="card.name" :type="cardType" :displayTitle="cardDisplayTitle" :tags="tags" />
      <CardContent
        :metadata="cardMetadata"
        :requirements="cardRequirements"
        :isCorporation="isCorporationCard"
        :bottomPadding="bottomPadding" />
    </div>
    <CardExpansion :expansion="cardExpansion" :isCorporation="isCorporationCard" :isResourceCard="isResourceCard" :compatibility="cardCompatibility" />
    <CardResourceCounter v-if="hasResourceType" :amount="resourceAmount" :type="resourceType" />
    <CardVictoryPoints
      v-if="cardMetadata.victoryPoints !== undefined"
      :victoryPoints="cardMetadata.victoryPoints" />
    <CardExtraContent :card="card" />
    <slot></slot>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';

import {CardModel} from '@/common/models/CardModel';
import CardTitle from './CardTitle.vue';
import CardResourceCounter from './CardResourceCounter.vue';
import CardCost from './CardCost.vue';
import CardExtraContent from './CardExtraContent.vue';
import CardExpansion from './CardExpansion.vue';
import CardTags from './CardTags.vue';
import CardVictoryPoints from './CardVictoryPoints.vue';
import CardContent from './CardContent.vue';
import CardHelp from './CardHelp.vue';
import CardAssembledInfo from './CardAssembledInfo.vue';
import {CardType} from '@/common/cards/CardType';
import {CardName} from '@/common/cards/CardName';
import {CardMetadata} from '@/common/cards/CardMetadata';
import {isICardRenderCorpBoxAction, isICardRenderRoot} from '@/common/cards/render/Types';
import {Tag} from '@/common/cards/Tag';
import {getPreferences} from '@/client/utils/PreferencesManager';
import {CardResource} from '@/common/CardResource';
import {getCard} from '@/client/cards/ClientCardManifest';
import {buildClientCardFromCustom} from '@/client/cards/CustomCardAdapter';
import {translateAssembledText, translateAssembledTitle} from '@/client/cards/AssembledCardText';
import {ClientCard} from '@/common/cards/ClientCard';
import {Color} from '@/common/Color';
import {CardRequirementDescriptor} from '@/common/cards/CardRequirementDescriptor';
import {GameModule} from '@/common/cards/GameModule';


export default defineComponent({
  name: 'Card',
  components: {
    CardTitle,
    CardHelp,
    CardAssembledInfo,
    CardResourceCounter,
    CardCost,
    CardExtraContent,
    CardExpansion,
    CardTags,
    CardContent,
    CardVictoryPoints,
  },
  props: {
    card: {
      type: Object as () => CardModel,
      required: true,
    },
    // Both an unplayed corporation and a spent one can arrive with zero resources.
    played: Boolean,
    actionUsed: {
      type: Boolean,
      required: false,
      default: false,
    },
    robotCard: {
      type: Object as () => CardModel | undefined,
      required: false,
    },
    // Cube is only shown when actionUsed is true.
    cubeColor: {
      type: String as () => Color,
      required: false,
      default: 'neutral',
    },
    // When true, the card is automatically sized regardless of hover.
    autoTall: {
      type: Boolean,
      required: false,
      default: false,
    },
  },
  data() {
    return {
      hovering: false,
    };
  },
  computed: {
    cardInstance(): ClientCard {
      const cardName = this.card.name;
      // A card not in the compiled static manifest is always a Custom Card Maker card -- its
      // face-of-card data instead came over the wire in `card.customCard` (see CustomCardModel's
      // doc comment). Fail loudly (matching getCardOrThrow's old behavior) if somehow neither
      // resolves -- that's a server-side bug, not something to silently paper over here.
      const staticCard = getCard(cardName);
      const card = staticCard ?? (this.card.customCard && buildClientCardFromCustom(cardName, this.card.customCard));
      if (card === undefined || card === null) {
        throw new Error(`card not found ${cardName}`);
      }
      return card;
    },
    cardExpansion(): GameModule {
      return this.cardInstance.module;
    },
    cardCompatibility(): Array<GameModule> {
      return this.cardInstance.compatibility;
    },
    isResourceCard(): boolean {
      if (this.cardInstance.resourceType !== undefined) {
        return true;
      } else {
        return false;
      }
    },
    tags(): Array<Tag> {
      const type = this.cardType;
      const tags = [...this.cardInstance.tags || []];
      tags.forEach((tag, idx) => {
        // Clone are changed on card implementations but that's not passed down directly through the
        // model, however, it sends down the `cloneTag` field. So this function does the substitution.
        if (tag === Tag.CLONE && this.card.cloneTag !== undefined) {
          tags[idx] = this.card.cloneTag;
        }
      });
      if (type === CardType.EVENT) {
        tags.push(Tag.EVENT);
      }
      return tags;
    },
    // High Orbit (fan): Infrastructure-tagged "Silver" cards render with a distinct silver
    // header and a Titanium (not M€) cost badge, regardless of CardType. Planetary Outpost is
    // visually a Silver card too (same native-Titanium payment) despite deliberately carrying
    // no Infrastructure tag -- see PlanetaryOutpost.ts.
    isInfrastructure(): boolean {
      return this.tags.includes(Tag.INFRASTRUCTURE) || this.card.name === CardName.PLANETARY_OUTPOST;
    },
    cost(): number | undefined {
      return this.isProjectCard ? this.cardInstance.cost : undefined;
    },
    reducedCost(): number | undefined {
      return this.isProjectCard ? this.card.calculatedCost : undefined;
    },
    cardType(): CardType {
      return this.cardInstance.type;
    },
    cardClasses(): string {
      const classes = [];
      classes.push('card-' + this.card.name.toLowerCase().replaceAll(' ', '-'));
      if (this.isAssembled && this.cardDisplayTitle !== this.card.combinedDisplayName) {
        classes.push('card-assembled-localized');
      }

      if (this.card.isDisabled) {
        classes.push('card-unavailable');
      } else if (this.actionUsed) {
        classes.push('card-unavailable');
      }

      if (this.isStandardProject) {
        classes.push('card-standard-project');
      }
      if (this.autoTall) {
        classes.push('card-auto-tall');
      } else if (getPreferences().experimental_ui) {
        classes.push('card-hover-tall');
      }
      const learnerModeOff = !getPreferences().learner_mode;
      if (learnerModeOff && this.isStandardProject && this.card.isDisabled) {
        classes.push('card-hide');
      }
      return classes.join(' ');
    },
    isAssembled(): boolean {
      return this.card.customCard?.module === 'assembler';
    },
    cardDisplayTitle(): string | undefined {
      const title = this.card.combinedDisplayName ?? this.cardMetadata.displayName;
      return this.isAssembled && title !== undefined ? translateAssembledTitle(title) : title;
    },
    cardMetadata(): CardMetadata {
      const metadata = this.cardInstance.metadata;
      if (this.played && this.card.name === CardName.COLONIAL_ONE && isICardRenderRoot(metadata.renderData)) {
        const rows = metadata.renderData.rows.filter((row) => row.some(isICardRenderCorpBoxAction));
        const renderData = {...metadata.renderData, rows};
        return {...metadata, description: undefined, renderData};
      }
      if (this.isAssembled && typeof metadata.description === 'string') {
        return {...metadata, description: translateAssembledText(metadata.description)};
      }
      return metadata;
    },
    cardRequirements(): ReadonlyArray<CardRequirementDescriptor> | undefined {
      return this.cardInstance.requirements;
    },
    resourceAmount(): number {
      return this.card.resources || this.robotCard?.resources || 0;
    },
    isCorporationCard() : boolean {
      return this.cardType === CardType.CORPORATION;
    },
    isProjectCard(): boolean {
      const type = this.cardType;
      return type === CardType.AUTOMATED || type === CardType.ACTIVE || type === CardType.EVENT;
    },
    isStandardProject() : boolean {
      return this.cardType === CardType.STANDARD_PROJECT || this.cardType === CardType.STANDARD_ACTION;
    },
    hasResourceType(): boolean {
      return this.card.isSelfReplicatingRobotsCard === true || this.cardInstance.resourceType !== undefined || this.robotCard !== undefined;
    },
    resourceType(): CardResource {
      if (this.robotCard !== undefined || this.card.isSelfReplicatingRobotsCard === true) {
        return CardResource.RESOURCE_CUBE;
      }
      // This last RESOURCE_CUBE is functionally unnecessary and serves to satisfy the type contract.
      return this.cardInstance.resourceType ?? CardResource.RESOURCE_CUBE;
    },
    bottomPadding(): string {
      if (this.cardMetadata.victoryPoints !== undefined) {
        return 'long';
      }
      // Corporations show the expansion next to the logo. Other cards show it below the text.
      if (this.hasResourceType || (!this.isCorporationCard && this.cardExpansion !== 'base')) {
        return 'short';
      }
      return '';
    },
    helpText(): string | undefined {
      return this.cardInstance.metadata.helpText;
    },
    showPlayerCube(): boolean {
      return false;
    },
    playerCubeClass(): string {
      return `board-cube board-cube--${this.cubeColor}`;
    },
  },
});

</script>
