import {Color} from '../Color';
import {TileType} from '../TileType';
import {SpaceBonus} from '../boards/SpaceBonus';
import {SpaceType} from '../boards/SpaceType';
import {SpaceId} from '../Types';
import {UndergroundResourceToken} from '../underworld/UndergroundResourceToken';
import {SpaceCube} from '../boards/SpaceCube';

export type SpaceHighlight = undefined | 'noctis' | 'volcanic' | 'venusReserved';

export type SpaceModel = {
  id: SpaceId;
  x: number;
  y: number;
  a9?: string;
  spaceType: SpaceType;
  bonus: Array<SpaceBonus>;
  adjacency?: {bonus: Array<SpaceBonus | 'callback'>, cost?: number};
  color?: Color;
  tileType?: TileType;
  cube?: SpaceCube;
  highlight?: SpaceHighlight;
  rotated?: true; // Absent or true
  gagarin?: number; // 0 means current
  cathedral?: true; // Absent or true
  nomads?: true; // Absent or true
  coOwner?: Color;
  /** A separate, selectable colony attached to this off-world city. */
  flyingGarden?: SpaceModel;

  undergroundResource?: UndergroundResourceToken;
  excavator?: Color;
}
