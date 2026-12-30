import {CardName} from '../../../common/cards/CardName';
import {IPlayer} from '../../IPlayer';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {MoonExpansion} from '../../moon/MoonExpansion';
import {TileType} from '../../../common/TileType';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {Resource} from '../../../common/Resource';
import {all} from '../Options';

export class HeavyDutyRovers extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.HEAVY_DUTY_ROVERS,
      cost: 12,

      behavior: {
        moon: {logisticRate: 1},
      },

      metadata: {
        description: 'Gain 4 M€ for each road adjacent to at least one mine. Raise the logistic rate 1 step.',
        cardNumber: 'M39',
        renderData: CardRenderer.builder((b) => {
          b.megacredits(4).slash().moonRoad({all}).moonMine({all});
          b.br;
          b.moonLogisticRate();
        }),
      },
    });
  }

  public override bespokePlay(player: IPlayer) {
    const moonData = MoonExpansion.getMoonData(player.game);
    const roads = MoonExpansion.spaces(player.game, TileType.MOON_ROAD);
    const count = roads.filter((road) => moonData.moon.getAdjacentSpaces(road)
      .some((space) => MoonExpansion.spaceHasType(space, TileType.MOON_MINE))).length;
    player.stock.add(Resource.MEGACREDITS, count * 4, {log: true});
    return undefined;
  }
}
