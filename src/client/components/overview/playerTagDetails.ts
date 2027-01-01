import {ViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {GameModel} from '@/common/models/GameModel';
import {ColonyTradeContextModel, TradeFleetModel} from '@/common/models/ColonyTradeContextModel';
import {Tag} from '@/common/cards/Tag';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {buildTagScores, TagScore} from '@/client/components/overview/tagScores';
import {fleetActions, FleetAction} from '@/client/components/overview/tradeFleetActions';
import {Phase} from '@/common/Phase';
import {CardName} from '@/common/cards/CardName';
import {ColonyName} from '@/common/colonies/ColonyName';
import {cardDiscounts, cardRebates, PublicDiscount, Rebate} from '@/client/components/overview/discounts';
import {Resource} from '@/common/Resource';
import {sum} from '@/common/utils/utils';

export type InterfaceTagsType = Tag | SpecialTags | 'separator' | 'all';
export type TradeFleetDetails = TradeFleetModel & {
  unspent: number;
  inFlight: number;
  destinations: ReadonlyArray<ColonyName>;
  payments?: ColonyTradeContextModel['payments'];
  actions?: ReadonlyArray<FleetAction>;
  showPoints?: boolean;
};
export type TagDetail = {
  name: InterfaceTagsType;
  discount: number;
  rebate?: number;
  score?: TagScore;
  fleet?: TradeFleetDetails;
  count: number | `${number}/${number}`;
  substitution?: Tag;
};

export type TagDetails = {
  all: TagDetail;
  discounts: ReadonlyArray<PublicDiscount>;
  rebates: ReadonlyArray<Rebate>;
  tagsInOrder: Array<TagDetail>;
};

const ORDER: Array<InterfaceTagsType> = [
  Tag.BUILDING,
  Tag.SPACE,
  Tag.SCIENCE,
  Tag.POWER,
  Tag.EARTH,
  Tag.JOVIAN,
  Tag.VENUS,
  Tag.PLANT,
  Tag.MICROBE,
  Tag.ANIMAL,
  Tag.CITY,
  Tag.MOON,
  Tag.MARS,
  Tag.CRIME,
  Tag.GALACTIC,
  Tag.RADIATION,
  Tag.INFRASTRUCTURE,
  'separator',
  Tag.EVENT,
  SpecialTags.NONE,
  Tag.WILD,
  SpecialTags.INFLUENCE,
  SpecialTags.CITY_COUNT,
  SpecialTags.COLONY_COUNT,
  SpecialTags.FLEET_COUNT,
  SpecialTags.UNDERGROUND_TOKEN_COUNT,
  SpecialTags.CORRUPTION,
  SpecialTags.NEGATIVE_VP,
];

const isInGame = (tag: InterfaceTagsType, game: GameModel): boolean => {
  const gameOptions = game.gameOptions;
  if (game.turmoil === undefined && tag === SpecialTags.INFLUENCE) {
    return false;
  }
  switch (tag) {
  case SpecialTags.COLONY_COUNT:
  case SpecialTags.FLEET_COUNT:
    return gameOptions.expansions.colonies !== false;
  case SpecialTags.INFLUENCE:
    return game.turmoil !== undefined;
  case SpecialTags.UNDERGROUND_TOKEN_COUNT:
  case SpecialTags.CORRUPTION:
  case SpecialTags.NEGATIVE_VP:
    return gameOptions.expansions.underworld !== false;
  case Tag.VENUS:
  case Tag.MOON:
  case Tag.MARS:
  case Tag.CRIME:
  case Tag.GALACTIC:
  case Tag.RADIATION:
  case Tag.INFRASTRUCTURE:
    return game.tags.includes(tag);
  }
  return true;
};

const getTagCount = (tagName: InterfaceTagsType, player: PublicPlayerModel): number => {
  switch (tagName) {
  case SpecialTags.COLONY_COUNT:
    return player.coloniesCount || 0;
  case SpecialTags.FLEET_COUNT:
    return player.fleetSize || 0;
  case SpecialTags.INFLUENCE:
    return player.influence || 0;
  case SpecialTags.CITY_COUNT:
    return player.citiesCount || 0;
  case SpecialTags.NONE:
    return player.noTagsCount || 0;
  case SpecialTags.UNDERGROUND_TOKEN_COUNT:
    return player.underworldData.tokens.length;
  case SpecialTags.CORRUPTION:
    return player.underworldData.corruption;
  case SpecialTags.NEGATIVE_VP:
    return player.victoryPointsBreakdown.negativeVP;
  case 'separator':
  case 'all':
    return -1;
  default:
    return player.tags[tagName];
  }
};

export const TAG_ORDER = ORDER;
export const isTagInGame = isInGame;

export function isVictoryPointCountHidden(player: PublicPlayerModel, view: ViewModel): boolean {
  const {gameOptions, phase, mode} = view.game;
  if (phase === Phase.END || gameOptions.showVP === 'all') {
    return false;
  }
  return gameOptions.showVP === 'none' || (mode !== 'solo' && player.color !== view.thisPlayer?.color);
}

export function buildTagDetails(player: PublicPlayerModel, view: ViewModel): TagDetails {
  type TagDetails = Record<InterfaceTagsType | 'all', TagDetail>;

  const hidden = isVictoryPointCountHidden(player, view);
  const scores = buildTagScores(player, view, hidden);
  const interim = ORDER.map((key) => [
    key,
    {name: key, discount: 0, count: getTagCount(key, player), score: scores.get(key)},
  ]);
  const details: TagDetails = Object.fromEntries(interim);

  const owner = view.thisPlayer?.color === player.color ? view.thisPlayer : undefined;
  const trading = owner?.colonyTradeContext;
  const actions = owner && trading ? fleetActions(owner, trading) : undefined;
  if (view.game.gameOptions.expansions.colonies || player.tradeFleet || trading) {
    const tag = details[SpecialTags.FLEET_COUNT];
    const size = player.fleetSize ?? 0;
    // Huan marks the whole fleet as blocked with a sentinel, not a number of flights.
    const inFlight = player.tradeFleet?.blockedBy === CardName.HUAN ? 0 : player.tradesThisGeneration ?? 0;
    // The Einstein-Rosen Gateway can visit another colony after the last regular flight.
    const unspent = Math.max(0, size - inFlight);
    const destinations = (view.game.colonies ?? []).flatMap((colony) =>
      colony.visitors.filter((color) => color === player.color).map(() => colony.name));
    tag.count = `${player.tradeFleet?.blockedBy ? 0 : unspent}/${size}`;
    tag.fleet = {
      effects: [],
      ...player.tradeFleet,
      unspent,
      inFlight,
      destinations: destinations.slice(0, inFlight),
      payments: trading?.payments,
      actions,
      showPoints: !hidden,
    };
  }

  // Initialize all's card discount.
  details['all'] = {
    name: 'all',
    discount: 0,
    count: 0,
  };

  const discounts = cardDiscounts(player, view);
  for (const discount of discounts) {
    details[discount.tag ?? 'all'].discount += discount.amount;
  }

  // Tag substitutions
  for (const card of player.tableau) {
    if (card.name === CardName.EARTH_EMBASSY) {
      details[Tag.EARTH].substitution = Tag.MOON;
    }
    if (card.name === CardName.HABITAT_MARTE) {
      details[Tag.SCIENCE].substitution = Tag.MARS;
    }
  }

  const rebates = cardRebates(player, view);
  for (const {tag, resources} of rebates) {
    const megacredits = sum(resources
      .filter((entry) => entry.resource === Resource.MEGACREDITS)
      .map((entry) => entry.amount));
    if (tag && details[tag] && megacredits > 0) {
      details[tag].rebate = (details[tag].rebate ?? 0) + megacredits;
    }
  }

  // Put them in order.
  const tagsInOrder = [];
  for (const tag of ORDER) {
    const entry = details[tag];
    tagsInOrder.push(entry);
  }

  return {
    all: details['all'],
    discounts,
    rebates,
    tagsInOrder,
  };
}
