import {SpaceName} from '../../common/boards/SpaceName';
import {SpaceType} from '../../common/boards/SpaceType';
import {Space} from './Space';
import {MarsBoard} from './MarsBoard';
import {GameOptions} from '../game/GameOptions';
import {Random} from '../../common/utils/Random';
import {CustomBoardDefinition, PlacementBonusCosts} from '../../common/boards/CustomBoardDefinition';
import {addExpansionColonySpaces, colonySpace} from './BoardBuilder';
import {SpaceBonus} from '../../common/boards/SpaceBonus';
import {SpaceCosts} from './Board';
import {IPlayer} from '../IPlayer';
import * as constants from '../../common/constants';

/**
 * A board built from a user-authored `CustomBoardDefinition` (see `GameOptions.customBoard`),
 * rather than from a hand-written `MarsBoard` subclass. Supports arbitrary regular-hexagon
 * sizes and carved outlines.
 */
export class CustomBoard extends MarsBoard {
  private readonly placementBonusCosts?: PlacementBonusCosts;

  public static newInstance(gameOptions: GameOptions, rng: Random): CustomBoard {
    const def = gameOptions.customBoard;
    if (def === undefined) {
      throw new Error('Custom board selected but no custom board definition was provided.');
    }
    return new CustomBoard(buildCustomSpaces(def, gameOptions, rng), def.rows, def.placementBonusCosts);
  }

  public constructor(spaces: ReadonlyArray<Space>, rows?: number, placementBonusCosts?: PlacementBonusCosts) {
    // A carved outline can leave the top or bottom row empty, which would move the
    // `computeAdjacentSpaces` middle-row pivot; anchor it to the intended row count.
    const marsSpaces = spaces.filter((s) => s.spaceType !== SpaceType.COLONY);
    const extent = rows !== undefined ?
      {maxX: rows - 1, maxY: rows - 1} :
      {
        maxX: Math.max(...marsSpaces.map((s) => s.x)),
        maxY: Math.max(...marsSpaces.map((s) => s.y)),
      };
    super(spaces, undefined, extent);
    this.placementBonusCosts = placementBonusCosts;
    // A custom outline has no printed edge; a space is on the edge when it is missing neighbours
    // (the same perimeter rule MarsBoard.getEdges uses).
    for (const space of this.spaces) {
      space.edge = space.spaceType !== SpaceType.COLONY && this.getAdjacentSpaces(space).length < 6;
    }
  }

  private oceanBonusCost(): number {
    return this.placementBonusCosts?.ocean ?? constants.HELLAS_BONUS_OCEAN_COST;
  }

  private temperatureBonusCost(): number {
    return this.placementBonusCosts?.temperature ?? constants.VASTITAS_BOREALIS_NOVA_BONUS_TEMPERATURE_COST;
  }

  private colonyBonusCost(): number {
    return this.placementBonusCosts?.colony ?? constants.TERRA_CIMMERIA_COLONY_COST;
  }

  public override spaceCosts(space: Space): SpaceCosts {
    const costs = super.spaceCosts(space);
    if (space.bonus.includes(SpaceBonus.OCEAN)) {
      costs.megacredits += this.oceanBonusCost();
      costs.tr.oceans = (costs.tr.oceans ?? 0) + 1;
    }
    if (space.bonus.includes(SpaceBonus.TEMPERATURE)) {
      costs.megacredits += this.temperatureBonusCost();
      costs.tr.temperature = (costs.tr.temperature ?? 0) + 1;
    }
    if (space.bonus.includes(SpaceBonus.COLONY)) {
      costs.megacredits += this.colonyBonusCost();
    }
    return costs;
  }

  protected override spaceCostsFor(player: IPlayer, space: Space): SpaceCosts {
    const costs = super.spaceCostsFor(player, space);
    if (space.bonus.includes(SpaceBonus.OCEAN) && !player.game.canAddOcean()) {
      costs.megacredits -= this.oceanBonusCost();
      const remaining = (costs.tr.oceans ?? 0) - 1;
      if (remaining > 0) {
        costs.tr.oceans = remaining;
      } else {
        delete costs.tr.oceans;
      }
    }
    if (space.bonus.includes(SpaceBonus.TEMPERATURE) && player.game.getTemperature() >= player.game.max.temperature) {
      costs.megacredits -= this.temperatureBonusCost();
      const remaining = (costs.tr.temperature ?? 0) - 1;
      if (remaining > 0) {
        costs.tr.temperature = remaining;
      } else {
        delete costs.tr.temperature;
      }
    }
    return costs;
  }

  protected override isReservedSpace(space: Space): boolean {
    return space.reserved === true || super.isReservedSpace(space);
  }

  public override getSpaces(spaceType: SpaceType): Array<Space> {
    switch (spaceType) {
    case SpaceType.LAND:
      // Deflection zones count as land (Hollandia); coves count as both land and ocean
      // (Arabia Terra).
      return this.spaces.filter((s) =>
        s.spaceType === SpaceType.LAND ||
        s.spaceType === SpaceType.DEFLECTION_ZONE ||
        s.spaceType === SpaceType.COVE);
    case SpaceType.OCEAN:
      return this.spaces.filter((s) => s.spaceType === SpaceType.OCEAN || s.spaceType === SpaceType.COVE);
    default:
      return this.spaces.filter((s) => s.spaceType === spaceType);
    }
  }
}

function buildCustomSpaces(def: CustomBoardDefinition, gameOptions: GameOptions, _rng: Random): Array<Space> {
  const spaces: Array<Space> = [
    colonySpace(SpaceName.GANYMEDE_COLONY),
    colonySpace(SpaceName.PHOBOS_SPACE_HAVEN),
  ];

  for (const s of def.spaces) {
    const space: Space = {id: s.id, spaceType: s.spaceType, x: s.x, y: s.y, bonus: [...s.bonus], edge: false};
    if (s.volcanic) {
      space.volcanic = true;
    }
    if (s.reserved) {
      space.reserved = true;
    }
    spaces.push(space);
  }

  addExpansionColonySpaces(spaces, gameOptions);
  return spaces;
}
