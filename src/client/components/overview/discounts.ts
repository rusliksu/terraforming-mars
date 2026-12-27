import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {Tag} from '@/common/cards/Tag';
import {PartyName} from '@/common/turmoil/PartyName';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {CardName} from '@/common/cards/CardName';
import {ConditionalDiscountModel} from '@/common/models/ConditionalDiscountModel';
import {Resource} from '@/common/Resource';
import {ProjectRebate, rebateRules, RebateTrigger} from '@/common/cards/CardRebates';

export type DiscountSource = {source: CardName; amount: number; appliesTo: string};

const CONDITION_LABELS: Record<ConditionalDiscountModel['condition'], string> = {
  requirements: 'cards with requirements',
  spaceWithoutPlanetaryTags: 'space cards without planetary tags',
};

/** Formats the server's public discounts independently of the player's hand. */
export function getConditionalDiscounts(player: PublicPlayerModel): Array<DiscountSource> {
  return (player.conditionalDiscounts ?? []).map(({source, amount, condition}) => ({
    source, amount, appliesTo: CONDITION_LABELS[condition],
  }));
}

export type Rebate = ProjectRebate & {
  tag?: Tag | typeof SpecialTags.NONE;
  conditionTags?: ReadonlyArray<Tag>;
  condition?: string;
};

const bioTags = [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL];
const conditions: Record<Exclude<RebateTrigger, object | 'noTags'>, string> = {
  oneTag: 'Exactly one tag',
  base20: 'Base cost ≥ 20 M€',
  positiveVP: 'Positive VP icon',
  nonNegativeVP: 'Non-negative VP icon',
  corporationTag: 'Matches a corporation tag',
  assembled: 'Assembled card',
  twoTags: 'At least two tags',
};

/** Only guaranteed payments for a single tag contribute to its badge. */
export function cardRebates(player: PublicPlayerModel, view: ViewModel): Array<Rebate> {
  const rebates: Array<Rebate> = [];
  for (const card of player.tableau) {
    const source = card.name;
    for (const {trigger, resources} of rebateRules(source, card.resources)) {
      if (trigger === 'noTags') {
        rebates.push({source, resources, tag: SpecialTags.NONE});
      } else if (typeof trigger === 'string') {
        rebates.push({source, resources, condition: conditions[trigger]});
      } else if ('event' in trigger) {
        rebates.push({source, resources, conditionTags: [trigger.event, Tag.EVENT]});
      } else {
        for (const tag of 'each' in trigger ? trigger.each : [trigger.once]) {
          rebates.push({source, resources, tag});
        }
      }
    }
  }
  const twoCredits = [{resource: Resource.MEGACREDITS, amount: 2}];
  for (const owner of view.players) {
    for (const {name: source} of owner.tableau) {
      if (source === CardName.SPLICE || source === CardName.SPLICE_REBALANCED) {
        rebates.push({source, resources: twoCredits, condition: 'Per microbe tag or add a microbe'});
      }
    }
  }
  const turmoil = view.game.turmoil;
  const moreParties = view.game.gameOptions.expansions?.moreParties;
  if (turmoil?.ruling === PartyName.MARS) {
    const policy = turmoil.politicalAgendas?.marsFirst?.policyId;
    if (!moreParties && policy === 'mp02') {
      rebates.push({source: PartyName.MARS, resources: twoCredits, tag: Tag.BUILDING});
    } else if (moreParties && policy === 'mp03') {
      rebates.push({source: PartyName.MARS, resources: twoCredits, condition: 'Building or Mars (once)'});
    }
  }
  if (!moreParties && turmoil?.ruling === PartyName.GREENS && turmoil.politicalAgendas?.greens?.policyId === 'gp03') {
    for (const tag of bioTags) {
      rebates.push({source: PartyName.GREENS, resources: twoCredits, tag});
    }
  }
  return rebates;
}
