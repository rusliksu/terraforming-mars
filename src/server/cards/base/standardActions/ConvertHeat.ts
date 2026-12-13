import {StandardActionCard} from '../../StandardActionCard';
import {CardName} from '../../../../common/cards/CardName';
import {CardRenderer} from '../../render/CardRenderer';
import {IPlayer} from '../../../IPlayer';
import {Units} from '../../../../common/Units';
import {Resource} from '../../../../common/Resource';


export class ConvertHeat extends StandardActionCard {
  constructor() {
    super({
      name: CardName.CONVERT_HEAT,
      metadata: {
        cardNumber: 'SA2',
        renderData: CardRenderer.builder((b) =>
          b.standardProject('Spend 8 heat to raise temperature 1 step.', (eb) => {
            eb.heat(8).startAction.temperature(1);
          }),
        ),
      },
    });
  }

  public canAct(player: IPlayer): boolean {
    const heatForTemperature = this.getHeatCost(player);
    if (player.game.getTemperature() === player.game.max.temperature) {
      this.addWarning('maxtemp');
    }

    // Strictly speaking, this conditional is not necessary, because canAfford manages reserveUnits.
    if (player.availableHeat() < heatForTemperature) {
      return false;
    }

    return player.canAfford({
      cost: 0,
      tr: {temperature: 1},
      reserveUnits: Units.of({heat: heatForTemperature}),
    });
  }

  public action(player: IPlayer) {
    const heatBefore = player.heat;
    return player.spendHeat(this.getHeatCost(player), () => {
      this.actionUsed(player);
      // Heat actually removed: Stormcraft floaters or Sistemas Seebeck can pay part of the cost.
      const spentHeat = heatBefore - player.heat;
      if (spentHeat > 0) {
        player.game.log('${0} spent ${1}:r:heat: to raise :i:temperature: 1 step', (b) =>
          b.player(player).number(spentHeat),
        {effect: {kind: 'resource', resource: Resource.HEAT, production: false, amount: -spentHeat, player: player.color}});
      }
      player.game.increaseTemperature(player, 1);
      return undefined;
    });
  }

  public getHeatCost(player: IPlayer): number {
    let cost = player.game.parameters.heatForTemperature;
    for (const card of player.tableau) {
      cost = Math.min(cost, card.getHeatConversionCost?.(player) ?? cost);
    }
    return cost;
  }
}
