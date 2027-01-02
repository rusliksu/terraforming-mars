import {PathfindersModel} from '../../common/models/PathfindersModel';
import {Tag} from '../../common/cards/Tag';
import {epicLeaders} from '../pathfinders/EpicPlanetaryTracks';
import {IGame} from '../IGame';

export function createPathfindersModel(game: IGame): PathfindersModel | undefined {
  if (game.pathfindersData === undefined) {
    return undefined;
  }
  const pathfindersData = game.pathfindersData;
  return {
    ...(game.gameOptions.epicOptions?.planetaryTracks && {epicLeaders: {
      moon: epicLeaders(game, Tag.MOON).map((player) => player.color),
      venus: epicLeaders(game, Tag.VENUS).map((player) => player.color),
      mars: epicLeaders(game, Tag.MARS).map((player) => player.color),
      jovian: epicLeaders(game, Tag.JOVIAN).map((player) => player.color),
    }}),
    venus: pathfindersData.venus,
    earth: pathfindersData.earth,
    mars: pathfindersData.mars,
    jovian: pathfindersData.jovian,
    moon: pathfindersData.moon,
  };
}
