import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';

export type SharedTagEffect = {
  tags: ReadonlyArray<Tag>;
  match?: 'space-event' | 'either';
  icon: 'card' | 'megacredit' | 'production' | 'microbe' | 'animal' | 'data' | 'disease' | 'titanium' | 'colony' | 'reveal';
  reward: string;
  note?: string;
  playerBonus?: string;
};

const spaceEvent = {tags: [Tag.SPACE, Tag.EVENT], match: 'space-event'} as const;
const splice: SharedTagEffect = {
  tags: [Tag.MICROBE], icon: 'megacredit', reward: '+2 M€ per tag',
  playerBonus: '2 M€ per tag or 1 microbe on the played card if it can hold microbes.',
};

// Public effects on the owner's tableau. A card may have an additional benefit for the player who played it.
export const sharedTagEffects: Partial<Record<CardName, SharedTagEffect>> = {
  [CardName.SOLAR_LOGISTICS]: {...spaceEvent, icon: 'card', reward: '+1 card'},
  [CardName.SPACE_TELESCOPE]: {...spaceEvent, icon: 'data', reward: '+1 data', note: '2 data = 1 VP'},
  [CardName.SPACEWAYS]: {...spaceEvent, icon: 'megacredit', reward: '+2 M€',
    note: 'For your own space event, also increase M€ production by 1.'},
  [CardName.COMMUNICATION_CENTER]: {tags: [Tag.EVENT], icon: 'data', reward: '+1 data',
    note: 'Automatically spend 3 data to draw 1 card.'},
  [CardName.MARTIAN_STOCK_EXCHANGE]: {tags: [Tag.EVENT], icon: 'colony', reward: '±1 step',
    note: 'You may move one active colony track up or down.'},
  [CardName.PHARMACY_UNION]: {tags: [Tag.MICROBE], icon: 'disease', reward: '+1 disease per tag',
    note: 'Lose up to 4 M€ per microbe tag.'},
  [CardName.SPLICE]: splice,
  [CardName.SPLICE_REBALANCED]: splice,
  [CardName.COPYLEFT]: {tags: [Tag.SCIENCE], icon: 'reveal', reward: 'Reveal 1 card',
    playerBonus: 'First option to buy for 3 M€. If declined, the owner may buy it for 3 M€.'},
  [CardName.SATURN_SYSTEMS]: {tags: [Tag.JOVIAN], icon: 'production', reward: '+1 M€ production per tag'},
  [CardName.MARTIAN_SAFARI]: {tags: [Tag.ANIMAL], icon: 'production', reward: '+1 M€ production per tag'},
  [CardName.RINGCOM]: {tags: [Tag.JOVIAN], icon: 'titanium', reward: '+1 titanium per card'},
  [CardName.URANUS_SEA_CREATURES]: {tags: [Tag.JOVIAN], icon: 'animal', reward: '+1 animal per tag'},
  [CardName.INTRAGEN_SANCTUARY_HEADQUARTERS]: {tags: [Tag.ANIMAL], icon: 'animal', reward: '+1 animal per tag'},
  [CardName.NECROTIC_BLOOM]: {tags: [Tag.PLANT, Tag.MICROBE], match: 'either', icon: 'microbe',
    reward: '+1 microbe per card', note: 'Only once, even with both tags.'},
  [CardName.NEIL]: {tags: [Tag.MOON], icon: 'megacredit', reward: '+1 M€ per tag'},
  [CardName.DETECTIVE_TV_SERIES]: {tags: [Tag.CRIME], icon: 'megacredit', reward: '+2 M€ per tag'},
  [CardName.PHARMACY_ON_LUNA]: {tags: [Tag.MICROBE], icon: 'megacredit', reward: '+2 M€ per tag',
    note: 'On your own microbe card, you may spend 2 M€ to draw 1 card.'},
};
