import {SpaceType} from '@/common/boards/SpaceType';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {CardImpactLine} from '@/common/models/CardImpact';
import {ALL_RESOURCES} from '@/common/Resource';
import {TileType} from '@/common/TileType';
import {Board, isSpecialTileSpace} from '@/server/boards/Board';
import {IProjectCard} from '@/server/cards/IProjectCard';
import type {Microbetronics} from '@/server/cards/sillyfication/Microbetronics';
import {CardAction, IPlayer} from '@/server/IPlayer';
import {MoonExpansion} from '@/server/moon/MoonExpansion';
import {VenusPhase2Expansion} from '@/server/venusPhase2/VenusPhase2Expansion';
import {ProjectEffects, isStock} from './ProjectEffects';
import {projectBoard} from './projectBoard';
import {projectChoices} from './projectChoices';
import {projectColonies} from './projectColonies';
import {projectAttacks, canBlock} from './projectAttacks';
import {projectTokens} from './projectTokens';
import {projectPlacement} from './projectPlacement';
import {projectTracks} from './projectTracks';

// These costs can be covered by played-card effects. The payment ledger does not reserve them.
const PLANTS_SPENT_ON_PLAY: Partial<Record<CardName, number>> = {
  [CardName.MOSS]: 1,
  [CardName.NITROPHILIC_MOSS]: 2,
  [CardName.POTATOES]: 2,
  [CardName.MICROBITIC]: 2,
  [CardName.GUERILLA_ECOLOGISTS]: 4,
};

export function projectStock(player: IPlayer, card: IProjectCard, impact: ReadonlyArray<CardImpactLine> = [], action?: CardAction) {
  const effects = new ProjectEffects(player, card, action);
  const behavior = card.behavior;
  const floaters = () => player.getResourceCount(CardResource.FLOATER);
  effects.add('plants', -(PLANTS_SPENT_ON_PLAY[card.name] ?? 0));
  for (const resource of ALL_RESOURCES) {
    const spend = behavior?.spend?.[resource];
    if (spend) {
      effects.add(resource, -spend);
    }
    const loss = effects.count(behavior?.lose?.stock?.[resource]);
    if (loss > 0) {
      effects.add(resource, -loss, card.name, 'limited');
    }
    const stock = behavior?.stock?.[resource];
    const byFloaters = typeof stock === 'object' && stock.floaters;
    effects.add(resource, effects.count(stock), card.name, byFloaters ? {floaters: floaters(), per: stock.per ?? 1} : undefined);
  }
  for (const resource of ALL_RESOURCES) {
    const production = behavior?.production?.[resource];
    const byFloaters = typeof production === 'object' && production.floaters;
    effects.production(resource, effects.count(production), byFloaters ? {floaters: floaters(), per: production.per ?? 1} : undefined);
  }
  for (const {basis, gains} of impact) {
    if (basis.type !== 'threshold') {
      continue;
    }
    for (const {resource, production, amount} of gains) {
      if (production && isStock(resource)) {
        effects.production(resource, amount);
      }
    }
  }
  bespokeStock(effects);
  bespokeProduction(effects);
  triggeredProduction(effects);
  projectTokens(effects);
  projectAttacks(effects);
  projectChoices(effects, impact);
  const oceans = projectTracks(effects);
  projectPlacement(effects, oceans);
  projectColonies(effects);
  projectBoard(effects);
  return effects;
}

function bespokeStock(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game, tags} = player;
  const {board, moonData} = game;
  switch (card.name) {
  case CardName.PUBLIC_SPONSORED_GRANT:
    effects.add('megacredits', -2, card.name, 'limited');
    break;
  case CardName.SOIL_ENRICHMENT:
    effects.add('plants', 5);
    break;
  case CardName.RED_TOURISM_WAVE:
  case CardName.HERMETIC_ORDER_OF_MARS:
    effects.add('megacredits', board.getAdjacentEmptySpacesCount(player));
    break;
  case CardName.GAS_TRUST:
    effects.add('heat', (tags.count(Tag.CRIME, 'raw-underworld') + tags.count(Tag.WILD) + 1) * 3);
    break;
  case CardName.HYPERSPACE_DRIVE_PROTOTYPE:
    if (!player.getResourceCards(CardResource.FIGHTER).length) {
      effects.add('titanium', 1);
    }
    break;
  case CardName.HE3_PRODUCTION_QUOTAS: {
    if (!moonData) {
      break;
    }
    const mines = MoonExpansion.spaces(game, TileType.MOON_MINE, {surfaceOnly: true}).length;
    effects.add('steel', -mines);
    effects.add('heat', mines * 4);
    break;
  }
  case CardName.HEAVY_DUTY_ROVERS: {
    if (!moonData) {
      break;
    }
    const roads = MoonExpansion.spaces(game, TileType.MOON_ROAD).filter((road) =>
      moonData.moon.getAdjacentSpaces(road).some((space) => MoonExpansion.spaceHasType(space, TileType.MOON_MINE)));
    effects.add('megacredits', roads.length * 4);
    break;
  }
  case CardName.SMALL_DUTY_ROVERS: {
    if (!moonData) {
      break;
    }
    const spaces = moonData.moon.spaces;
    const occupied = spaces.filter((space) => space.tile && space.spaceType !== SpaceType.COLONY);
    const combined = spaces.some((space) => space.tile?.tileType === TileType.LUNAR_MINE_URBANIZATION);
    effects.add('megacredits', occupied.length + Number(combined));
    break;
  }
  case CardName.PEER_REVIEW:
    effects.add('megacredits', 5);
    break;
  case CardName.ARI_ADORE: {
    const distinct = new Set<Tag>();
    for (const played of player.tableau) {
      if (played.type !== CardType.EVENT) {
        played.tags.forEach((tag) => distinct.add(tag));
      }
    }
    distinct.delete(Tag.WILD);
    effects.add('megacredits', distinct.size * 2);
    break;
  }
  case CardName.COLONY_SALE:
    effects.add('megacredits', 17);
    break;
  case CardName.COLONY_SCRAPPING:
    effects.add('megacredits', 12);
    break;
  case CardName.ENERGY_SHORTCUT:
    effects.add('energy', -player.energy, card.name, 'energy');
    effects.add('heat', player.energy, card.name, 'energy');
    break;
  case CardName.SEED_SHARING:
    effects.add('plants', 2);
    break;
  case CardName.ADVANCED_SCHOOLS:
    effects.add('megacredits', (tags.count(Tag.SCIENCE, 'raw') + 1) * 3);
    break;
  case CardName.ENERGETIC_INFRASTRUCTURES:
    effects.add('megacredits', (tags.count(Tag.POWER) + 1) * 5);
    break;
  case CardName.MARTIAN_HOTELS:
    effects.add('megacredits', Math.floor((tags.count(Tag.BUILDING) + 1) / 2) * 5);
    break;
  case CardName.WEATHER_CONTROL_CB:
    effects.add('megacredits', board.spaces.filter(Board.ownedBy(player)).filter(Board.hasRealTile).length * 2);
    break;
  case CardName.PIPES:
    effects.add('megacredits', board.spaces.filter((space) => space.tile && space.player === player &&
      board.getAdjacentSpaces(space).some((adjacent) => Board.isOceanSpace(adjacent))).length);
    break;
  case CardName.MARTIAN_CENSUS:
    effects.add('megacredits', board.spaces.filter((space) => Board.isCitySpace(space) && Board.spaceOwnedBy(space, player)).length);
    effects.production('megacredits', game.turmoil?.parties.filter((party) => party.partyLeader === player).length ?? 0);
    break;
  case CardName.SHIPMENT_TO_EARTH:
    effects.add('steel', -3);
    effects.add('plants', -3);
    break;
  case CardName.DUST_STORM:
    if (canBlock(player)) {
      if (player.energy) {
        effects.possible(card.name, [{resource: 'energy', amount: -player.energy}]);
      }
    } else {
      effects.add('energy', -player.energy, card.name, 'energy');
    }
    break;
  case CardName.SOLAR_STORM: {
    if (player.plantsAreProtected()) {
      break;
    }
    const plants = Math.min(effects.owns(CardName.BOTANICAL_EXPERIENCE) ? 1 : 2, player.plants);
    if (plants && canBlock(player)) {
      effects.possible(card.name, [{resource: 'plants', amount: -plants}]);
    } else {
      effects.add('plants', -plants, card.name, 'limited');
    }
    break;
  }
  }
}

function triggeredProduction(effects: ProjectEffects) {
  const {player, card} = effects;
  const {tags} = player;
  const event = card.type === CardType.EVENT;
  if (effects.triggered(CardName.SATURN_SYSTEMS)) {
    effects.production('megacredits', tags.cardTagCount(card, Tag.JOVIAN));
  }
  if (effects.triggered(CardName.ADVERTISING) && card.cost >= 20) {
    effects.production('megacredits', 1);
  }
  if (effects.triggered(CardName.SPACEWAYS) && event && card.tags.includes(Tag.SPACE)) {
    effects.production('megacredits', 1);
  }
  if (effects.triggered(CardName.MICROBIOLOGY_PATENTS) && tags.cardHasTag(card, Tag.MICROBE)) {
    effects.production('megacredits', 1);
  }
  if (effects.triggered(CardName.AMBIENT) && card.tags.includes(Tag.VENUS)) {
    effects.production('heat', 1);
  }
  if (effects.triggered(CardName.MARTIAN_INSURANCE_GROUP) && event) {
    effects.production('megacredits', 1);
  }
  if (effects.triggered(CardName.GLOBAL_ENERGY_INFRASTRUCTURE) && card.tags.includes(Tag.POWER)) {
    effects.production('energy', 1);
  }
  if (effects.triggered(CardName.MARTIAN_SAFARI)) {
    effects.production('megacredits', tags.cardTagCount(card, Tag.ANIMAL));
  }
  if (effects.triggered(CardName.GREAT_OCEAN_LABORATORY)) {
    effects.production('megacredits', tags.cardTagCount(card, Tag.MICROBE));
  }
  if (effects.triggered(CardName.ARKLIGHT_REBALANCED)) {
    effects.production('megacredits', card.tags.filter((tag) => tag === Tag.ANIMAL || tag === Tag.PLANT).length);
  }
  if (effects.triggered(CardName.MICROBETRONICS)) {
    const current = player.tableau.get(CardName.MICROBETRONICS) as Microbetronics | undefined;
    const added = effects.action === 'add' && (!event || effects.owns(CardName.ODYSSEY)) ?
      card.tags.filter((tag) => tag === Tag.MICROBE || tag === Tag.WILD).length : 0;
    const steps = Math.floor((tags.count(Tag.MICROBE) + added) / 2);
    effects.production('energy', Math.max(0, steps - (current?.data ?? 0)));
  }
}

function bespokeProduction(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game, tags} = player;
  switch (card.name) {
  case CardName.BRIBERY:
    effects.production('megacredits', 1);
    break;
  case CardName.GALAXY_EXPRESS:
    effects.production('megacredits', game.board.getCitiesOffMars().length + VenusPhase2Expansion.getCitiesCount(game) +
      game.colonies.filter((colony) => colony.colonies.length > 0).length);
    break;
  case CardName.ENERGY_TAPPING:
  case CardName.POWER_SUPPLY_CONSORTIUM:
    effects.production('energy', 1);
    break;
  case CardName.GREAT_ESCARPMENT_CONSORTIUM:
    effects.production('steel', 1);
    break;
  case CardName.ASTEROID_MINING_CONSORTIUM:
    effects.production('titanium', 1);
    break;
  case CardName.INTERPLANETARY_TRADE:
    effects.production('megacredits', tags.distinctCount('default', Tag.SPACE));
    break;
  case CardName.COMMUNITY_SERVICES:
  case CardName.COMMUNITY_SERVICES_REBALANCED:
    effects.production('megacredits', tags.numberOfCardsWithNoTags() + 1);
    break;
  case CardName.CLOUD_TOURISM: {
    const earth = tags.count(Tag.EARTH, 'raw') + (effects.owns(CardName.EARTH_EMBASSY) ? tags.count(Tag.MOON, 'raw') : 0);
    const venus = tags.count(Tag.VENUS, 'raw') + 1;
    const wild = tags.count(Tag.WILD, 'raw');
    effects.production('megacredits', Math.min(earth + wild, venus + wild, Math.floor((earth + venus + wild) / 2)));
    break;
  }
  case CardName.DARKSIDE_MINING_SYNDICATE:
    if (game.moonData) {
      effects.production('titanium', game.moonData.miningRate >= 2 ? 1 : 2);
    }
    break;
  case CardName.LANDFILL:
  case CardName.PLANETARY_MUSEUM:
  case CardName.HACKERS_REBALANCED:
  case CardName.IMMIGRANT_CITY:
  case CardName.FRONTIER_TOWN:
  case CardName.MUSEUM_OF_EARLY_COLONISATION:
  case CardName.COMMUNICATION_CENTER:
  case CardName.MARTIAN_REPOSITORY:
  case CardName.MARTIAN_DUST_PROCESSING_PLANT:
  case CardName.SLUMS:
  case CardName.STARTING_TOWN:
  case CardName.WANDERING_STATION_HERMES:
  case CardName.LONELY_TOWN: {
    const production = card.productionBox?.(player);
    if (production) {
      for (const resource of ALL_RESOURCES) {
        effects.production(resource, production[resource]);
      }
    }
    break;
  }
  case CardName.NOCTIS_CITY:
  case CardName.NOCTIS_CITY_BETTER_MARS:
  case CardName.URBANIZED_AREA:
    effects.production('energy', -1);
    break;
  case CardName.RARE_EARTH_ELEMENTS:
    effects.production('megacredits', game.board.spaces.filter(Board.ownedBy(player)).filter(isSpecialTileSpace).length);
    break;
  case CardName.ORBIT_DUMPING:
    effects.production('megacredits', -3);
    break;
  case CardName.VENUSIAN_BEES: {
    const microbes = tags.count(Tag.MICROBE, 'raw') + 1;
    const plants = tags.count(Tag.PLANT, 'raw');
    const wild = tags.count(Tag.WILD, 'raw');
    effects.production('plants', Math.min(microbes + wild, plants + wild, Math.floor((microbes + plants + wild) / 2)));
    break;
  }
  case CardName.FLAT_MARS_THEORY:
    effects.production('megacredits', game.generation);
    break;
  case CardName.QUANTUM_COMMUNICATIONS:
    effects.production('megacredits', game.colonies.reduce((total, colony) => total + colony.colonies.length, 0));
    break;
  case CardName.RACKETEERING:
    effects.production('megacredits', tags.count(Tag.CRIME, 'raw-underworld') + tags.count(Tag.WILD) + 1);
    break;
  case CardName.ROVER_DRIVERS_UNION:
    effects.production('megacredits', game.moonData?.logisticRate ?? 0);
    break;
  case CardName.GREENERY_EMBELLISHMENT: {
    const cities = game.board.getGreeneries().flatMap((space) => game.board.getAdjacentSpaces(space).filter(Board.isCitySpace));
    effects.production('megacredits', new Set(cities).size * 2);
    break;
  }
  case CardName.INSURANCE:
    effects.production('megacredits', Math.max(0, 20 - player.terraformRating));
    break;
  case CardName.PLOT_CONTAMINATION:
    if (player.opponents.some((other) => other.production.plants > player.production.plants)) {
      effects.production('plants', 1);
    }
    break;
  case CardName.DARK_VEGETATION: {
    const plants = tags.count(Tag.PLANT) + 1 >= 3 ? 2 : 1;
    effects.production('plants', plants);
    effects.production('heat', 2 - plants);
    break;
  }
  case CardName.TEMPLE_OF_GAIA_AT_ELYSIUM:
    effects.production('plants', game.board.getGreeneries(player).length);
    break;
  case CardName.GAS_TURBINES:
    effects.production('energy', Math.floor(game.getVenusScaleLevel() / 10));
    break;
  case CardName.FLOATER_LEASING_REBALANCED: {
    const floaters = player.getResourceCount(CardResource.FLOATER);
    effects.production('megacredits', Math.min(Math.floor(floaters / 2), 10), {floaters, per: 2, cap: 10});
    break;
  }
  case CardName.TOLL_STATION_REBALANCED:
    effects.production('megacredits', Math.max(0, ...player.opponents.map((opponent) => opponent.tags.count(Tag.SPACE, 'raw'))));
    break;
  }
}
