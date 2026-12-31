import {BoardName} from '@/common/boards/BoardName';
import {SpaceType} from '@/common/boards/SpaceType';
import {GameModel} from '@/common/models/GameModel';
import {SpaceModel} from '@/common/models/SpaceModel';

const widths = [10, 13, 16, 17, 18, 19, 18, 17, 16, 13, 10];

/** In the editor this oval is carved out of a side-ten hexagon, centered on row nine. */
export function isEpicOval(game: GameModel): boolean {
  return game.gameOptions.boardName === BoardName.CUSTOM && hasEpicOutline(game.gameOptions.customBoardRows, game.spaces);
}

export function hasEpicOutline(rows: number | undefined, spaces: ReadonlyArray<Pick<SpaceModel, 'x' | 'y' | 'spaceType'>>): boolean {
  if (rows !== 19) {
    return false;
  }
  // The codec guarantees unique coordinates. Never rely on the board name or the number of off-world spaces.
  let count = 0;
  for (const space of spaces) {
    if (space.spaceType === SpaceType.COLONY) {
      continue;
    }
    const width = widths[space.y - 4];
    if (width === undefined || Math.abs(2 * space.x - Math.abs(9 - space.y) - 18) >= width) {
      return false;
    }
    count++;
  }
  return count === 167;
}

export type World = 'mars' | 'moon' | 'venus';

/** Center each contiguous row, including the Moon’s irregular 6–5–6 middle. */
export function projectHexes(spaces: ReadonlyArray<SpaceModel>, world: World) {
  const mars = world === 'mars';
  const step = mars ? 56 : 38;
  const rows = new Map<number, Array<SpaceModel>>();
  for (const space of spaces) {
    if (space.y < 0 || space.x < 0 || (mars && space.spaceType === SpaceType.COLONY)) {
      continue;
    }
    const row = rows.get(space.y) ?? [];
    row.push(space);
    rows.set(space.y, row);
  }
  return Array.from(rows.entries()).flatMap(([y, row]) => {
    row.sort((a, b) => a.x - b.x);
    return row.map((space, index) => ({
      space,
      x: (index - (row.length - 1) / 2) * step,
      y: (y - (mars ? 9 : 3)) * step * Math.sqrt(3) / 2,
    }));
  });
}
