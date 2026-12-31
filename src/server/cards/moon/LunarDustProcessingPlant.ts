import {all} from '../Options';
import {Resource} from '../../../common/Resource';
import {TileType} from '../../../common/TileType';
import {MoonExpansion} from '../../moon/MoonExpansion';
import {IPlayer} from '../../IPlayer';
import {Space} from '../../boards/Space';
import {BoardType} from '../../boards/BoardType';
import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';

export class LunarDustProcessingPlant extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.LUNAR_DUST_PROCESSING_PLANT,
      type: CardType.ACTIVE,
      tags: [Tag.BUILDING],
      cost: 9,

      behavior: {
        moon: {logisticRate: 1},
      },

      metadata: {
        description: 'Raise the logistic rate 1 step.',
        cardNumber: 'M17',
        renderData: CardRenderer.builder((b) => {
          b.effect('Whenever any player places a road on the Moon, gain 1 steel.', (eb) => {
            eb.moonRoad({all}).startEffect.steel(1);
          }).br;
          b.moonLogisticRate();
        }),
      },
    });
  }

  public onTilePlaced(owner: IPlayer, _player: IPlayer, space: Space, board: BoardType) {
    if (board === BoardType.MOON && MoonExpansion.spaceHasType(space, TileType.MOON_ROAD)) {
      owner.stock.add(Resource.STEEL, 1, {log: true});
    }
  }
}
