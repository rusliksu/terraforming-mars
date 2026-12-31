import {IGame} from '../IGame';
import {DEFAULT_GLOBAL_PARAMETERS, GlobalParametersConfig, ParameterTrack} from '../../common/GlobalParameterConfig';

/** Resolved track profile of the game; old test doubles fall back to the standard profile. */
export function globalParametersOf(game: IGame): GlobalParametersConfig {
  return game.parameters ?? DEFAULT_GLOBAL_PARAMETERS;
}

/** Number of parameter steps from min to max for a track. */
export function trackSteps(track: Pick<ParameterTrack, 'min' | 'max' | 'step'>): number {
  return Math.max(0, (track.max - track.min) / track.step);
}

/** Whole steps needed to rise from `from` to `to` on a track (never negative). */
export function parameterStepsBetween(from: number, to: number, step: number): number {
  return Math.max(0, (to - from) / step);
}
