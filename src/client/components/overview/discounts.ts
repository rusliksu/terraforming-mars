import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {Tag} from '@/common/cards/Tag';
import {PartyName} from '@/common/turmoil/PartyName';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {CardName} from '@/common/cards/CardName';
import {ConditionalDiscountModel} from '@/common/models/ConditionalDiscountModel';
import {Resource} from '@/common/Resource';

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

export type RebateResource = {resource: Resource; amount: number};
export type Rebate = {
  source: CardName | PartyName;
  resources: ReadonlyArray<RebateResource>;
  tag?: Tag | typeof SpecialTags.NONE;
  conditionTags?: ReadonlyArray<Tag>;
  condition?: string;
};

const bioTags = [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL];
const spaceEventRebates = new Map<string, ReadonlyArray<RebateResource>>([
  [CardName.OPTIMAL_AEROBRAKING, [
    {resource: Resource.MEGACREDITS, amount: 3},
    {resource: Resource.HEAT, amount: 3},
  ]],
  [CardName.SPACEWAYS, [{resource: Resource.MEGACREDITS, amount: 2}]],
]);

function megacredits(amount: number): Array<RebateResource> {
  return [{resource: Resource.MEGACREDITS, amount}];
}

/** Only guaranteed payments for a single tag contribute to its badge. */
export function cardRebates(player: PublicPlayerModel, view: ViewModel): Array<Rebate> {
  const rebates: Array<Rebate> = [];
  function perTag(source: CardName | PartyName, amount: number, ...tags: Array<Tag | typeof SpecialTags.NONE>) {
    for (const tag of tags) {
      rebates.push({source, resources: megacredits(amount), tag});
    }
  }
  for (const {name: source, resources} of player.tableau) {
    const spaceEvent = spaceEventRebates.get(source);
    if (spaceEvent) {
      rebates.push({source, resources: spaceEvent, conditionTags: [Tag.SPACE, Tag.EVENT]});
    }
    switch (source) {
    case CardName.MEDIA_GROUP:
    case CardName.INTERPLANETARY_CINEMATICS_REBALANCED:
      perTag(source, 3, Tag.EVENT);
      break;
    case CardName.INTERPLANETARY_CINEMATICS:
      perTag(source, 2, Tag.EVENT);
      break;
    case CardName.GMO_CONTRACT:
    case CardName.GMO_CONTRACT_REBALANCED:
      perTag(source, 2, ...bioTags);
      break;
    case CardName.SPLICE:
    case CardName.SPLICE_REBALANCED:
    case CardName.PHARMACY_ON_LUNA:
      perTag(source, 2, Tag.MICROBE);
      break;
    case CardName.DETECTIVE_TV_SERIES:
      perTag(source, 2, Tag.CRIME);
      break;
    case CardName.NEIL:
      perTag(source, 1, Tag.MOON);
      break;
    case CardName.GALAXY_DEFENDERS:
      perTag(source, 1, Tag.JOVIAN);
      break;
    case CardName.ISHTAR_ORBITING_ACADEMY:
      perTag(source, 2, Tag.SCIENCE);
      break;
    case CardName.ORBITAL_SHIPYARD:
      perTag(source, 2, Tag.INFRASTRUCTURE);
      break;
    case CardName.SAGITTA_FRONTIER_SERVICES:
      perTag(source, 4, SpecialTags.NONE);
      rebates.push({source, resources: megacredits(1), condition: 'Exactly one tag'});
      break;
    case CardName.CREDICOR:
      rebates.push({source, resources: megacredits(4), condition: 'Base cost ≥ 20 M€'});
      break;
    case CardName.IMMIGRATION_BUREAU:
      rebates.push({source, resources: megacredits(3), conditionTags: [Tag.EARTH, Tag.EVENT]});
      break;
    case CardName.VITOR:
    case CardName.VITOR_VITALIS:
      rebates.push({source, resources: megacredits(source === CardName.VITOR ? 3 : 1), condition: 'Positive VP icon'});
      break;
    case CardName.VITOR_REBALANCED:
      rebates.push({source, resources: megacredits(2), condition: 'Non-negative VP icon'});
      break;
    case CardName.ORBITAL_HEADQUARTERS:
      rebates.push({source, resources: megacredits(1), condition: 'Matches a corporation tag'});
      break;
    case CardName.SALVAGE_YARD:
      rebates.push({source, resources: megacredits(2), condition: 'Assembled card'});
      break;
    case CardName.SPIRE_TECH:
      if (resources) {
        rebates.push({source, resources: [
          {resource: Resource.MEGACREDITS, amount: 1},
          {resource: Resource.TITANIUM, amount: 1},
        ], condition: 'At least two tags'});
      }
      break;
    }
  }
  for (const owner of view.players) {
    for (const {name: source} of owner.tableau) {
      if (source === CardName.SPLICE || source === CardName.SPLICE_REBALANCED) {
        rebates.push({source, resources: megacredits(2), condition: 'Per microbe tag or add a microbe'});
      }
    }
  }
  const turmoil = view.game.turmoil;
  if (turmoil?.ruling === PartyName.MARS) {
    const policy = turmoil.politicalAgendas?.marsFirst?.policyId;
    if (policy === 'mp02') {
      perTag(PartyName.MARS, 2, Tag.BUILDING);
    } else if (policy === 'mp03') {
      rebates.push({source: PartyName.MARS, resources: megacredits(2), condition: 'Building or Mars (once)'});
    }
  }
  if (turmoil?.ruling === PartyName.GREENS && turmoil.politicalAgendas?.greens?.policyId === 'gp03') {
    perTag(PartyName.GREENS, 2, ...bioTags);
  }
  return rebates;
}
