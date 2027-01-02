import {SpaceType} from '../../common/boards/SpaceType';
import {CardResource} from '../../common/CardResource';
import {Tag} from '../../common/cards/Tag';
import {EPIC_PLANETS, EPIC_PLANET_NAMES, EPIC_REWARDS, EPIC_TRACK_LIMIT, EpicPlanet, EpicReward} from '../../common/pathfinders/EpicPlanetaryTracks';
import {Phase} from '../../common/Phase';
import {Resource} from '../../common/Resource';
import {isSpecialTile} from '../boards/Board';
import {Space} from '../boards/Space';
import {ColoniesHandler} from '../colonies/ColoniesHandler';
import {AddResourcesToCard} from '../deferredActions/AddResourcesToCard';
import {BuildColony} from '../deferredActions/BuildColony';
import {Priority} from '../deferredActions/Priority';
import {IGame} from '../IGame';
import {OrOptions} from '../inputs/OrOptions';
import {SelectColony} from '../inputs/SelectColony';
import {SelectOption} from '../inputs/SelectOption';
import {IPlayer} from '../IPlayer';
import {PlaceFloaterArrayTile} from '../venusPhase2/PlaceFloaterArrayTile';
import {PlaceGasMineTile} from '../venusPhase2/PlaceGasMineTile';
import {PlanetaryTag} from './PathfindersData';
import {PathfindersExpansion} from './PathfindersExpansion';

export function countsForMars(space: Space): boolean {
  return space.spaceType !== SpaceType.COLONY && isSpecialTile(space.tile?.tileType);
}

function tiles(player: IPlayer, planet: EpicPlanet): number {
  const game = player.game;
  const owned = (space: Space) => space.player === player && space.tile !== undefined;
  switch (planet) {
  case Tag.MOON: return game.moonData?.moon.spaces.filter(owned).length ?? 0;
  case Tag.VENUS: return game.venusPhase2Data?.venusSurface.spaces.filter(owned).length ?? 0;
  case Tag.MARS: return game.board.spaces.filter((space) => owned(space) && countsForMars(space)).length;
  case Tag.JOVIAN: return game.colonies.reduce((sum, colony) => sum + colony.colonies.filter((id) => id === player.id).length, 0);
  }
}

export function epicLeaders(game: IGame, planet: EpicPlanet): Array<IPlayer> {
  const totals = game.players.map((player) => player.tags.count(planet, 'raw') + tiles(player, planet));
  const highest = Math.max(...totals);
  return highest > 0 ? game.players.filter((_, i) => totals[i] === highest) : [];
}

// A card's placements can resolve after its tags. Collect both until the end of
// the action queue, keeping the entry during rewards so their tiles cannot chain.
const pending = new WeakMap<IPlayer, Set<PlanetaryTag>>();

export function requestEpicStep(player: IPlayer, tag: PlanetaryTag): void {
  const game = player.game;
  const data = game.pathfindersData;
  if (!game.gameOptions.epicOptions?.planetaryTracks || !data || game.phase === Phase.SOLAR) {
    return;
  }
  const current = pending.get(player);
  if (current) {
    current.add(tag);
    return;
  }
  const tags = new Set([tag]);
  pending.set(player, tags);
  player.defer(() => {
    const lowest = Math.min(...EPIC_PLANETS.map((planet) => data[planet]));
    const available = EPIC_PLANETS.filter((planet) => data[planet] < EPIC_TRACK_LIMIT);
    const mandatory = available.some((planet) => tags.has(planet));
    const choices = available.filter((planet) => tags.has(planet) || (tags.has(Tag.EARTH) && data[planet] === lowest));
    const options = choices.map((planet) => new SelectOption(EPIC_PLANET_NAMES[planet]).andThen(() => {
      const spot = EPIC_REWARDS[planet][++data[planet]];
      game.log('${0} raised the ${1} planetary track ${2} step(s)', (b) => b.player(player).string(`:tag:${planet}:`).number(1));
      const leaders = epicLeaders(game, planet);
      spot?.top?.forEach((reward) => grant(player, planet, reward));
      leaders.forEach((leader) => spot?.bottom?.forEach((reward) => grant(leader, planet, reward)));
      player.defer(() => {
        pending.delete(player);
        return undefined;
      }, Priority.BACK_OF_THE_LINE);
      return undefined;
    }));
    if (!mandatory) {
      options.push(new SelectOption('Skip').andThen(() => {
        pending.delete(player);
        return undefined;
      }));
    }
    return new OrOptions(...options).setTitle('Raise a planetary track 1 step').reduce();
  }, Priority.BACK_OF_THE_LINE);
}

function grant(player: IPlayer, planet: EpicPlanet, reward: EpicReward): void {
  const game = player.game;
  const expansions = game.gameOptions.expansions;
  switch (reward) {
  case '5mc':
    player.stock.add(Resource.MEGACREDITS, 5, {log: true});
    return;
  case 'trade':
    if (expansions.colonies && player.colonies.canTrade()) {
      player.defer(new SelectColony('Select colony tile to trade with for free', 'Select', ColoniesHandler.tradeableColonies(game))
        .andThen((colony) => {
          colony.trade(player);
          return undefined;
        }));
    }
    return;
  case 'fleet':
    if (expansions.colonies) {
      player.colonies.increaseFleetSize();
    }
    return;
  case 'colony':
    if (expansions.colonies) {
      game.defer(new BuildColony(player));
    }
    return;
  case 'science':
  case 'data':
  case 'card_resource':
    game.defer(new AddResourcesToCard(player, reward === 'science' ? CardResource.SCIENCE : reward === 'data' ? CardResource.DATA : undefined));
    return;
  case 'floater_array':
  case 'gas_mine':
    if (game.venusPhase2Data) {
      const placement = reward === 'gas_mine' ? new PlaceGasMineTile(player) : new PlaceFloaterArrayTile(player);
      game.defer(placement).andThen(() => game.increaseVenusScaleLevel(player, 1));
    }
    return;
  case 'moon_mine':
  case 'moon_road':
    if (!game.moonData) {
      return;
    }
    break;
  case 'delegate':
    if (!game.turmoil) {
      return;
    }
    break;
  case 'venus_scale':
    if (!expansions.venus) {
      return;
    }
    break;
  }
  PathfindersExpansion.grant(reward, player, planet);
}
