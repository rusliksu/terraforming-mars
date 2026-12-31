import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {TileType} from '../../../common/TileType';
import {moonRoadTile} from '../render/DynamicVictoryPoints';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';

export class LunaTrainStation extends Card {
  constructor() {
    super({
      name: CardName.LUNA_TRAIN_STATION,
      type: CardType.AUTOMATED,
      tags: [Tag.MOON, Tag.BUILDING],
      cost: 28,
      victoryPoints: {moon: {road: {}}, nextToThis: {}, each: 2},

      behavior: {
        production: {megacredits: 4},
        moon: {
          tile: {type: TileType.LUNA_TRAIN_STATION},
          logisticRate: 1,
        },
      },

      requirements: {logisticRate: 5},

      metadata: {
        description: 'Requires a logistic rate of 5 or higher. ' +
        'Increase your M€ production 4 steps. Place the station on the Moon and raise the logistic rate 1 step. ' +
        'Anyone placing a tile next to the station gains 1 steel. 2 VP FOR EACH ADJACENT ROAD.',
        cardNumber: 'M15',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(4));
          b.tile(TileType.LUNA_TRAIN_STATION, true).moonLogisticRate();
        }),
        victoryPoints: moonRoadTile(2, true),
      },
    });
  }
}
