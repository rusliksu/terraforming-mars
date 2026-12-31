import {SpaceBonus} from '@/common/boards/SpaceBonus';
import {SpaceType} from '@/common/boards/SpaceType';
import {CardName} from '@/common/cards/CardName';
import {CardResource} from '@/common/CardResource';
import {Phase} from '@/common/Phase';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {CITY_TILES, GREENERY_TILES, TileType} from '@/common/TileType';
import {Board} from '@/server/boards/Board';
import {MarsBoard} from '@/server/boards/MarsBoard';
import {Space} from '@/server/boards/Space';
import type {MiningCard} from '@/server/cards/base/MiningCard';
import {MoonExpansion} from '@/server/moon/MoonExpansion';
import {UnderworldExpansion} from '@/server/underworld/UnderworldExpansion';
import {VenusPhase2Expansion} from '@/server/venusPhase2/VenusPhase2Expansion';
import {OutcomeAmount, ProjectEffects} from './ProjectEffects';
import {projectSpaceBonus} from './projectSpaceBonus';
import {colonyRewards, greeneryCount} from './projectTracks';

export function oceanRewards(effects: ProjectEffects, count: number) {
  const {player} = effects;
  const {game} = player;
  const on = effects.card.behavior?.ocean?.on;
  const spaces = on && on !== 'ocean' ? game.board.getAvailableSpacesForType(player, on) : game.board.getAvailableSpacesForOcean(player);
  if (effects.owns(CardName.AMPHIBIANS)) {
    effects.tokens(CardResource.ANIMAL, count, CardName.AMPHIBIANS);
  }
  if (effects.owns(CardName.WATER_CLEANING_BACTERIA)) {
    effects.tokens(CardResource.MICROBE, count * 3, CardName.WATER_CLEANING_BACTERIA);
  }
  effects.reward(CardName.ARCTIC_ALGAE, 'plants', 2 * count);
  effects.reward(CardName.WELLNESS_DELUXE, 'heat', 2 * count);
  effects.reward(CardName.NEPTUNE_RESEARCH_VESSEL, 'megacredits', 2 * count);
  if (game.phase !== Phase.SOLAR) {
    effects.reward(CardName.POLDERTECH_DUTCH, 'energy', count);
  }
  for (let i = 0; i < count; i++) {
    if (effects.owns(CardName.WELLNESS_DELUXE)) {
      effects.production('heat', 1);
    }
    const space = spaces[i];
    if (!space) {
      continue;
    }
    for (const card of player.tableau) {
      const gain = card.gainsFromTilePlacement?.(player, space, TileType.OCEAN);
      if (!gain) {
        continue;
      }
      for (const resource of ALL_RESOURCES) {
        effects.add(resource, gain.stock[resource], card.name);
        effects.production(resource, gain.production[resource]);
      }
    }
  }
  if (game.phase !== Phase.SOLAR) {
    projectSpaceBonus(effects, spaces, TileType.OCEAN, count);
  }
}

function tileRewards(effects: ProjectEffects, type: TileType, spaces: ReadonlyArray<Space>, count = 1, offWorld = false) {
  const {player, card} = effects;
  const solar = player.game.phase === Phase.SOLAR;
  const city = CITY_TILES.has(type);
  const greenery = GREENERY_TILES.has(type);
  const onMars = !offWorld && spaces[0]?.spaceType !== SpaceType.COLONY;
  if (city) {
    if (card.name !== CardName.FREE_CITY) {
      const before = player.game.board.getCities(player).length + VenusPhase2Expansion.getCitiesCount(player.game, player);
      effects.record({kind: 'cities', before, amount: count});
    }
    if (effects.owns(CardName.VERMIN)) {
      effects.tokens(CardResource.ANIMAL, count, CardName.VERMIN);
    }
    if (effects.owns(CardName.CATS)) {
      if (player.getResourceCards(CardResource.ANIMAL).some((item) => item.name !== CardName.CATS && item.resourceCount > 0)) {
        effects.record({kind: 'token', resource: CardResource.ANIMAL, amount: -count});
      }
      effects.tokens(CardResource.ANIMAL, count, CardName.CATS);
    }
    effects.reward(CardName.ROVER_CONSTRUCTION, 'megacredits', 2 * count);
    effects.reward(CardName.THARSIS_REPUBLIC, 'megacredits', 3 * count);
    effects.reward(CardName.THARSIS_REPUBLIC_REBALANCED, 'megacredits', 3 * count);
    effects.reward(CardName.ROOFTOP_GARDENS, 'plants', 2 * count);
    if (effects.inPlay(CardName.MARS_HOMESTEAD_ACT)) {
      effects.add('megacredits', 2 * count, CardName.MARS_HOMESTEAD_ACT);
    }
    for (let i = 0; i < count; i++) {
      if (effects.owns(CardName.MARS_HOMESTEAD_ACT)) {
        effects.production('megacredits', 1);
      }
      if (effects.owns(CardName.IMMIGRANT_CITY)) {
        effects.production('megacredits', 1);
      }
      const space = spaces[i];
      if (!space) {
        continue;
      }
      for (const source of player.tableau) {
        const gain = source.getCityPlacementMegaCreditProduction?.(player, player, space);
        if (gain) {
          effects.production('megacredits', gain);
        }
      }
    }
  }
  if (greenery) {
    effects.reward(CardName.WEATHER_CONTROL_TOWER, 'megacredits', 2 * count);
    if (type === TileType.GREENERY && !solar) {
      effects.reward(CardName.POLDERTECH_DUTCH, 'plants', count);
    }
  }
  if (!onMars) {
    return;
  }
  if (!solar && (city || greenery)) {
    effects.reward(CardName.GORDON, 'megacredits', 2 * count);
  }
  if (type !== TileType.GREENERY) {
    effects.reward(CardName.STEELARIS, 'steel', count);
    effects.reward(CardName.STEELARIS, 'plants', count);
  }
  if (!solar) {
    projectSpaceBonus(effects, spaces, type, count);
  }
}

const CITY_PROJECTS = new Set([
  CardName.IMMIGRANT_CITY, CardName.URBANIZED_AREA, CardName.KAGUYA_TECH, CardName.LAVA_TUBE_SETTLEMENT,
  CardName.FRONTIER_TOWN, CardName.SPECIALIZED_SETTLEMENT, CardName.GAIA_CITY, CardName.CAVE_CITY,
  CardName.STAR_VEGAS, CardName.SOME_ASSEMBLY_REQUIRED, CardName.SLUMS, CardName.STARTING_TOWN,
  CardName.LONELY_TOWN, CardName.JOINT_VENTURE, CardName.MASS_URBANIZATION, CardName.FREE_CITY,
]);

function placementProduction(effects: ProjectEffects, resource: Resource, amounts: Array<number>, animals = false) {
  const values = [...new Set(amounts)];
  const animalCards = animals ? effects.player.getResourceCards(CardResource.ANIMAL) : [];
  if (values.length === 1) {
    effects.production(resource, values[0]);
    if (animalCards.length) {
      effects.tokens(CardResource.ANIMAL, values[0], animalCards.length === 1 ? animalCards[0].name : undefined);
    }
    return;
  }
  effects.choose('Tile placement', values.map((amount) => {
    const branch = new ProjectEffects(effects.player, effects.card);
    branch.production(resource, amount);
    const amounts: Array<OutcomeAmount> = amount ? [{resource, amount, production: true}, ...branch.changes] : [];
    if (animalCards.length && amount > 0) {
      amounts.push(...effects.tokenOption(CardResource.ANIMAL, amount).amounts);
    }
    return {amounts};
  }));
}

function miningPlacement(effects: ProjectEffects) {
  const {card, player} = effects;
  const placements = (card as MiningCard).placementOptions(player);
  const resources = new Set(placements.flatMap((entry) => entry.resources));
  const type = card.name === CardName.MINING_RIGHTS || card.name === CardName.MINING_RIGHTS_ARES ?
    TileType.MINING_RIGHTS : TileType.MINING_AREA;
  tileRewards(effects, type, placements.map((entry) => entry.space));
  if (resources.size === 1) {
    effects.production(placements[0].resources[0], 1);
    return;
  }
  effects.choose(card.name, [...resources].map((resource) => {
    const branch = new ProjectEffects(player, card);
    branch.production(resource, 1);
    return {amounts: [{resource, amount: 1, production: true}, ...branch.changes]};
  }));
}

function specializedPlacement(effects: ProjectEffects) {
  const {player, card} = effects;
  const {board} = player.game;
  switch (card.name) {
  case CardName.MINING_RIGHTS:
  case CardName.MINING_RIGHTS_ARES:
  case CardName.MINING_AREA:
  case CardName.MINING_AREA_ARES:
    miningPlacement(effects);
    break;
  case CardName.MARTIAN_NATURE_WONDERS:
    projectSpaceBonus(effects, board.getAvailableSpacesOnLand(player), undefined);
    break;
  case CardName.CRASHLANDING: {
    const spaces = board.getAvailableSpacesOnLand(player).filter((space) => board.getAdjacentSpaces(space).filter(Board.isCitySpace).length <= 1);
    tileRewards(effects, TileType.CRASHLANDING, spaces);
    break;
  }
  case CardName.OUTSKIRTS: {
    const spaces = board.getAvailableSpacesOnLand(player).filter((space) => board.getAdjacentSpaces(space).some(Board.isCitySpace));
    tileRewards(effects, TileType.CITY, spaces);
    effects.production('megacredits', 2);
    placementProduction(effects, 'energy', spaces.map((space) => {
      const first = board.getAdjacentSpaces(space).find(Board.isCitySpace);
      return first?.player === player && player.production.energy > 0 ? -1 : 0;
    }));
    break;
  }
  case CardName.GARBAGE_DUMPS:
    tileRewards(effects, TileType.GARBAGE_DUMP, board.getAvailableSpacesOnLand(player));
    break;
  case CardName.SOLAR_FARM: {
    const spaces = board.getAvailableSpacesOnLand(player);
    tileRewards(effects, TileType.SOLAR_FARM, spaces);
    placementProduction(effects, 'energy', spaces.map((space) => space.bonus.filter((bonus) => bonus === SpaceBonus.PLANT).length));
    break;
  }
  case CardName.MENAGERIE: {
    const spaces = board.spaces.filter((space) => Board.ownedBy(player)(space) && Board.isGreenerySpace(space) &&
      MarsBoard.canCover(space, {tileType: TileType.MENAGERIE}));
    tileRewards(effects, TileType.MENAGERIE, spaces);
    placementProduction(effects, 'megacredits', spaces.map((space) => board.getAdjacentSpaces(space).filter(Board.isGreenerySpace).length), true);
    break;
  }
  }
}

function marsPlacement(effects: ProjectEffects) {
  const {player, card} = effects;
  const {board} = player.game;
  const {city, tile, greenery} = card.behavior ?? {};
  if (city) {
    const spaces = city.space ? board.spaces.filter((space) => space.id === city.space) : board.getAvailableSpacesForType(player, city.on ?? 'city');
    tileRewards(effects, TileType.CITY, spaces, 1, city.space !== undefined && !spaces.length);
  } else if (tile) {
    const spaces = board.getAvailableSpacesForType(player, tile.on);
    tileRewards(effects, tile.type, spaces);
    if (card.name === CardName.NUCLEAR_ZONE_ARES) {
      // The exact fee is capped by the player's spending power when the space is chosen.
      const adjacent = spaces.map((space) => board.getAdjacentSpaces(space).filter((other) => other.tile && other.player === player).length);
      const maximum = 2 * Math.max(0, ...adjacent);
      if (maximum > 0) {
        effects.possible(card.name, [{resource: 'payment', amount: maximum, upTo: true}]);
      }
    }
  } else if (greenery) {
    tileRewards(effects, TileType.GREENERY, board.getAvailableSpacesForType(player, greenery.on ?? 'greenery'));
  } else if (card.name === CardName.NOCTIS_CITY || card.name === CardName.NOCTIS_CITY_BETTER_MARS) {
    const id = board.noctisCitySpaceId;
    const spaces = id ? [board.getSpaceOrThrow(id)] : MarsBoard.filterForEnergy(player, board.getAvailableSpacesForCity(player));
    tileRewards(effects, TileType.CITY, spaces);
  } else if (card.name === CardName.MAXWELL_BASE || card.name === CardName.STRATOPOLIS || card.name === CardName.STRATOPOLIS_REBALANCED) {
    tileRewards(effects, TileType.CITY, [], 1, true);
  } else if (CITY_PROJECTS.has(card.name)) {
    const spaces = board.getAvailableSpacesForCity(player);
    tileRewards(effects, TileType.CITY, spaces, card.name === CardName.MASS_URBANIZATION ? 3 : 1);
  } else if (greeneryCount(card.name)) {
    const spaces = card.name === CardName.GUERILLA_ECOLOGISTS ? board.getAvailableSpacesOnLand(player) : board.getAvailableSpacesForGreenery(player);
    tileRewards(effects, TileType.GREENERY, spaces, greeneryCount(card.name));
  } else {
    specializedPlacement(effects);
  }
}

function moonTileRewards(effects: ProjectEffects, spaces: ReadonlyArray<Space>, type: TileType) {
  const upgrade = type === TileType.LUNAR_MINE_URBANIZATION;
  if (effects.owns(CardName.MOON_COW)) {
    effects.tokens(CardResource.ANIMAL, 1, CardName.MOON_COW);
  }
  if (type === TileType.MOON_ROAD) {
    effects.reward(CardName.LUNAR_DUST_PROCESSING_PLANT, 'steel', 1);
  }
  if (type === TileType.MOON_HABITAT || upgrade) {
    effects.reward(CardName.SUBTERRANEAN_HABITATS, 'titanium', 1);
  }
  if ((type === TileType.MOON_MINE || upgrade) && effects.owns(CardName.LUNA_TRADE_FEDERATION)) {
    effects.production('titanium', 1);
  }
  projectSpaceBonus(effects, spaces, type, 1, true);
}

function moonPlacement(effects: ProjectEffects) {
  const {player, card} = effects;
  const data = player.game.moonData;
  if (!data || player.game.phase === Phase.SOLAR) {
    return;
  }
  if (card.name === CardName.LUNAR_MINE_URBANIZATION) {
    const mines = MoonExpansion.spaces(player.game, TileType.MOON_MINE, {ownedBy: player, upgradedTiles: false});
    moonTileRewards(effects, mines, TileType.LUNAR_MINE_URBANIZATION);
    return;
  }
  const behavior = card.behavior?.moon;
  if (!behavior) {
    return;
  }
  const board = data.moon;
  for (const [placement, type] of [
    [behavior.habitatTile, TileType.MOON_HABITAT], [behavior.mineTile, TileType.MOON_MINE],
    [behavior.roadTile, TileType.MOON_ROAD], [behavior.tile, behavior.tile?.type],
  ] as const) {
    if (!placement || type === undefined) {
      continue;
    }
    const spaces = placement.space ? [board.getSpaceOrThrow(placement.space)] :
      type === TileType.MOON_MINE ? board.getAvailableSpacesForMine(player) : board.getAvailableSpacesOnLand(player);
    moonTileRewards(effects, spaces, type);
  }
}

function excavation(effects: ProjectEffects) {
  const {player, card} = effects;
  const underground = card.name === CardName.INDUCED_TREMOR ? {excavate: 1} : card.behavior?.underworld;
  if (!underground || !player.game.gameOptions.expansions.underworld) {
    return;
  }
  const {excavate, identify} = underground;
  const count = typeof excavate === 'number' ? excavate : effects.count(excavate?.count);
  const claims = typeof identify === 'object' ? identify.claim ?? 0 : 0;
  effects.record({kind: 'underground', before: player.underworldData.tokens.length, amount: count + claims});
  if (effects.owns(CardName.UNDERGROUND_WORMS)) {
    effects.tokens(CardResource.MICROBE, count, CardName.UNDERGROUND_WORMS);
  }
  effects.reward(CardName.VOLTAGON, 'energy', 2 * (count + claims));
  if (count && effects.owns(CardName.DEEPWATER_DOME)) {
    const spaces = UnderworldExpansion.excavatableSpaces(player, typeof excavate === 'object' ? excavate : undefined);
    const wet = spaces.filter((space) => player.game.board.getAdjacentSpaces(space).some(Board.isOceanSpace));
    if (wet.length && wet.length === spaces.length && count === 1) {
      effects.add('megacredits', 2, CardName.DEEPWATER_DOME);
    } else if (wet.length) {
      effects.possible(CardName.DEEPWATER_DOME, [{resource: 'megacredits', amount: count * 2, upTo: true}]);
    }
  }
}

export function projectPlacement(effects: ProjectEffects, oceans: number) {
  const {card, player} = effects;
  const build = card.behavior?.colonies?.buildColony;
  if (build && player.colonies.getPlayableColonies(build.allowDuplicates).length) {
    colonyRewards(effects);
  }
  if ((card.name === CardName.MINORITY_REFUGE || card.name === CardName.PIONEER_SETTLEMENT) &&
      player.colonies.getPlayableColonies(false, 0, 2).length) {
    colonyRewards(effects);
    effects.production('megacredits', -2);
  }
  const delegates = card.behavior?.turmoil?.sendDelegates;
  if (delegates && player.game.turmoil) {
    effects.reward(CardName.NEPOTISM, 'megacredits', Math.min(effects.count(delegates.count), player.game.turmoil.delegateReserve.get(player)));
  }
  if (oceans) {
    oceanRewards(effects, oceans);
  }
  if (card.name === CardName.CYANOBACTERIA) {
    const cards = player.getResourceCards(CardResource.MICROBE);
    if (cards.length) {
      const current = player.game.board.getOceanSpaces({upgradedOceans: true, wetlands: true}).length;
      effects.tokens(CardResource.MICROBE, current + oceans, cards.length === 1 ? cards[0].name : undefined);
    }
  }
  marsPlacement(effects);
  if (effects.bonusGreenery) {
    tileRewards(effects, TileType.GREENERY, player.game.board.getAvailableSpacesForGreenery(player));
  }
  if (effects.bonusCity) {
    tileRewards(effects, TileType.CITY, player.game.board.getAvailableSpacesForCity(player));
  }
  moonPlacement(effects);
  excavation(effects);
}
