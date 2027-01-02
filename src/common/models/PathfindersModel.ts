import type {Color} from '../Color';
import type {EpicPlanet} from '../pathfinders/EpicPlanetaryTracks';

export type PathfindersModel = {
  epicLeaders?: Record<EpicPlanet, Array<Color>>;
  venus: number;
  earth: number;
  mars: number;
  jovian: number;
  moon: number;
}
