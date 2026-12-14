import {Resource} from '../../common/Resource';
import {IPlayer} from '../IPlayer';
import {PlayerInput} from '../PlayerInput';

/** Logs the actual payment and any temperature step together for standard and Kelvinist conversions. */
export function convertHeatToTemperature(player: IPlayer, cost: number, logAction: () => void): PlayerInput | undefined {
  const heatBefore = player.heat;
  return player.spendHeat(cost, () => {
    const game = player.game;
    // Stormcraft floaters or Sistemas Seebeck energy can cover some or all of the cost.
    const spentHeat = heatBefore - player.heat;
    logAction();
    if (spentHeat > 0) {
      const message = game.getTemperature() >= game.max.temperature ?
        '${0} spent ${1}:r:heat:' :
        '${0} spent ${1}:r:heat: to raise :i:temperature: 1 step';
      game.log(message, (b) => b.player(player).number(spentHeat),
        {effect: {kind: 'resource', resource: Resource.HEAT, production: false, amount: -spentHeat, player: player.color}});
    }
    return game.increaseTemperature(player, 1, {log: spentHeat <= 0});
  });
}
