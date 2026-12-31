import {IPlayer} from '../IPlayer';
import {GlobalParametersConfig, ParameterBonus, ParameterTrack} from '../../common/GlobalParameterConfig';
import {globalParametersOf} from './globalParameters';

// Global-parameter bonuses are read from the game's resolved track profile: the standard game keeps
// the printed rewards, custom boards can move thresholds and change the step size (e.g. EPIC oval:
// 1 °C temperature steps, 0.5 % oxygen steps, heat at −24/−20 °C, ocean at 0 °C, temperature at 6 %).
// The value is the bonus of the next step, weighted by the chance the player can take that step.

const ASTEROID_PROJECT_COST = 14;
const GREENERY_PROJECT_COST = 23;
/** Chance a player raises the parameter without stock or money for a standard project (cards). */
const CARD_CHANCE = 0.3;
/** A player who has passed only gets the bonus in the next generation – if nobody takes it before. */
const PASSED_CHANCE = 0.2;

/** Chance that `player` raises the temperature by one step on the next turn. */
function temperatureReach(player: IPlayer, parameters: GlobalParametersConfig): number {
  if (player.heat >= parameters.heatForTemperature) {
    return 1;
  }
  return player.megaCredits >= ASTEROID_PROJECT_COST ? 0.7 : CARD_CHANCE;
}

/** Chance that `player` raises the oxygen by one step on the next turn. */
function oxygenReach(player: IPlayer): number {
  if (player.plants >= player.plantsNeededForGreenery) {
    return 1;
  }
  return player.megaCredits >= GREENERY_PROJECT_COST ? 0.6 : CARD_CHANCE;
}

/** Bonuses crossed by rising from `from` to `to`, ignoring the chance of taking the raise. */
function bonusReward(player: IPlayer, bonuses: ReadonlyArray<ParameterBonus>, from: number, to: number,
  trValue: number, heatProductionValue: number, allowChainedTemperature = true): number {
  let value = 0;
  for (const bonus of bonuses) {
    if (from >= bonus.value || to < bonus.value) {
      continue;
    }
    switch (bonus.kind) {
    case 'heatProduction':
      value += bonus.amount * heatProductionValue;
      break;
    case 'ocean':
      if (player.game.canAddOcean()) {
        value += trValue + 2;
      }
      break;
    case 'tr':
      value += bonus.amount * trValue;
      break;
    case 'temperature': {
      if (!allowChainedTemperature) {
        break;
      }
      const track = globalParametersOf(player.game).temperature;
      const current = player.game.getTemperature();
      if (current < track.max) {
        value += trValue + bonusReward(player, track.bonuses, current, Math.min(track.max, current + track.step), trValue, heatProductionValue, false);
      }
      break;
    }
    case 'card':
      break;
    }
  }
  return value;
}

/** Value of the deterministic rewards of the next temperature step. */
function temperatureStepReward(player: IPlayer, track: ParameterTrack, trValue: number, heatProductionValue: number): number {
  const current = player.game.getTemperature();
  if (current >= track.max) {
    return 0;
  }
  const next = Math.min(track.max, current + track.step);
  return bonusReward(player, track.bonuses, current, next, trValue, heatProductionValue);
}

/** Value of the deterministic rewards of the next oxygen step. */
function oxygenStepReward(player: IPlayer, track: ParameterTrack, trValue: number, heatProductionValue: number): number {
  const current = player.game.getOxygenLevel();
  if (current >= track.max) {
    return 0;
  }
  const next = Math.min(track.max, current + track.step);
  return bonusReward(player, track.bonuses, current, next, trValue, heatProductionValue);
}

/**
 * Value of the bonus steps the next temperature or oxygen step would give `player`, weighted by
 * the chance that they can take that step on their next turn. `trValue`: value of one terraform
 * rating step, `heatProductionValue`: value of one heat production step for the rest of the game.
 */
export function openBonusValue(player: IPlayer, trValue: number, heatProductionValue: number): number {
  const game = player.game;
  const parameters = globalParametersOf(game);
  const passed = game.hasPassedThisActionPhase(player);
  const temperatureReward = temperatureStepReward(player, parameters.temperature, trValue, heatProductionValue);
  const temperatureChance = passed ? PASSED_CHANCE : temperatureReach(player, parameters);
  const oxygenReward = oxygenStepReward(player, parameters.oxygen, trValue, heatProductionValue);
  const oxygenChance = passed ? PASSED_CHANCE : oxygenReach(player);
  return temperatureReward * temperatureChance + oxygenReward * oxygenChance;
}
