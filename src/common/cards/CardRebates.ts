import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {ColonyName} from '@/common/colonies/ColonyName';
import {Resource} from '@/common/Resource';
import {PartyName} from '@/common/turmoil/PartyName';

/** Signed adjustment before the price is clamped at zero. */
export type ProjectPriceChange = {source: CardName | PartyName | ColonyName; amount: number};

export type RebateResource = {resource: Resource; amount: number};

/** A guaranteed return to the player after paying for a project. */
export type ProjectRebate = {
  source: CardName | PartyName;
  resources: ReadonlyArray<RebateResource>;
};

export type RebateTrigger =
  {each: Array<Tag>; printedOnly?: boolean} |
  {once: Tag} |
  {event: Tag} |
  'noTags' | 'oneTag' | 'base20' | 'positiveVP' | 'nonNegativeVP' | 'corporationTag' | 'assembled' | 'twoTags';

type RebateRule = {trigger: RebateTrigger; resources: ReadonlyArray<RebateResource>};

function credits(amount: number): RebateResource {
  return {resource: Resource.MEGACREDITS, amount};
}

const titanium: RebateResource = {resource: Resource.TITANIUM, amount: 1};
const biology = {each: [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]};
const microbe = {each: [Tag.MICROBE]};
const event = {once: Tag.EVENT};
const spaceEvent = {event: Tag.SPACE};

/** Shared by the public tableau legend and the private preview for a particular project. */
const rules: Partial<Record<CardName, ReadonlyArray<RebateRule>>> = {
  [CardName.MEDIA_GROUP]: [{trigger: event, resources: [credits(3)]}],
  [CardName.INTERPLANETARY_CINEMATICS]: [{trigger: event, resources: [credits(2)]}],
  [CardName.INTERPLANETARY_CINEMATICS_REBALANCED]: [{trigger: event, resources: [credits(3)]}],
  [CardName.OPTIMAL_AEROBRAKING]: [{trigger: spaceEvent, resources: [credits(3), {resource: Resource.HEAT, amount: 3}]}],
  [CardName.SPACEWAYS]: [{trigger: spaceEvent, resources: [credits(2)]}],
  [CardName.PALLADIN_SHIPPING]: [{trigger: spaceEvent, resources: [titanium]}],
  [CardName.IMMIGRATION_BUREAU]: [{trigger: {event: Tag.EARTH}, resources: [credits(3)]}],
  [CardName.GMO_CONTRACT]: [{trigger: biology, resources: [credits(2)]}],
  [CardName.GMO_CONTRACT_REBALANCED]: [{trigger: biology, resources: [credits(2)]}],
  [CardName.SPLICE]: [{trigger: microbe, resources: [credits(2)]}],
  [CardName.SPLICE_REBALANCED]: [{trigger: microbe, resources: [credits(2)]}],
  [CardName.PHARMACY_ON_LUNA]: [{trigger: microbe, resources: [credits(2)]}],
  [CardName.SOIL_BACTERIA]: [{trigger: {each: [Tag.PLANT, Tag.MICROBE]}, resources: [{resource: Resource.PLANTS, amount: 1}]}],
  [CardName.ALBEDO_PLANTS]: [{trigger: {each: [Tag.PLANT]}, resources: [{resource: Resource.HEAT, amount: 3}]}],
  [CardName.DETECTIVE_TV_SERIES]: [{trigger: {each: [Tag.CRIME], printedOnly: true}, resources: [credits(2)]}],
  [CardName.NEIL]: [{trigger: {each: [Tag.MOON], printedOnly: true}, resources: [credits(1)]}],
  [CardName.GALAXY_DEFENDERS]: [{trigger: {each: [Tag.JOVIAN]}, resources: [credits(1)]}],
  [CardName.RINGCOM]: [{trigger: {once: Tag.JOVIAN}, resources: [titanium]}],
  [CardName.ISHTAR_ORBITING_ACADEMY]: [{trigger: {each: [Tag.SCIENCE]}, resources: [credits(2)]}],
  [CardName.ORBITAL_SHIPYARD]: [{trigger: {once: Tag.INFRASTRUCTURE}, resources: [credits(2)]}],
  [CardName.CHEUNG_SHING_MARS_REBALANCED]: [{trigger: {once: Tag.BUILDING}, resources: [credits(3)]}],
  [CardName.SAGITTA_FRONTIER_SERVICES]: [
    {trigger: 'noTags', resources: [credits(4)]},
    {trigger: 'oneTag', resources: [credits(1)]},
  ],
  [CardName.CREDICOR]: [{trigger: 'base20', resources: [credits(4)]}],
  [CardName.VITOR]: [{trigger: 'positiveVP', resources: [credits(3)]}],
  [CardName.VITOR_VITALIS]: [{trigger: 'positiveVP', resources: [credits(1)]}],
  [CardName.VITOR_REBALANCED]: [{trigger: 'nonNegativeVP', resources: [credits(2)]}],
  [CardName.ORBITAL_HEADQUARTERS]: [{trigger: 'corporationTag', resources: [credits(1)]}],
  [CardName.SALVAGE_YARD]: [{trigger: 'assembled', resources: [credits(2)]}],
  [CardName.SPIRE_TECH]: [{trigger: 'twoTags', resources: [credits(1), titanium]}],
};

export function rebateRules(source: CardName, resources?: number): ReadonlyArray<RebateRule> {
  if (source === CardName.SPIRE_TECH && !resources) {
    return [];
  }
  return rules[source] ?? [];
}
