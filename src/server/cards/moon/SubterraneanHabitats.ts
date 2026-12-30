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
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {Tag} from '../../../common/cards/Tag';

export class SubterraneanHabitats extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.SUBTERRANEAN_HABITATS,
      type: CardType.ACTIVE,
      tags: [Tag.MOON],
      cost: 17,

      behavior: {
        moon: {habitatRate: 1},
      },

      metadata: {
        description: 'Raise the habitat rate 1 step.',
        cardNumber: 'M36',
        renderData: CardRenderer.builder((b) => {
          b.effect('Whenever any player places a habitat on the Moon, gain 1 titanium.', (eb) => {
            eb.moonHabitat({all}).startEffect.titanium(1);
          });
          b.br;
          b.moonHabitatRate();
        }),
      },
    });
  }

  public onTilePlaced(owner: IPlayer, _player: IPlayer, space: Space, board: BoardType) {
    if (board === BoardType.MOON && MoonExpansion.spaceHasType(space, TileType.MOON_HABITAT)) {
      owner.stock.add(Resource.TITANIUM, 1, {log: true});
    }
  }
}
