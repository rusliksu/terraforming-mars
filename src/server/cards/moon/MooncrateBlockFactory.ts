import {TileType} from '../../../common/TileType';
import {Resource} from '../../../common/Resource';
import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {IProjectCard} from '../IProjectCard';
import {IPlayer} from '../../IPlayer';
import {IStandardProjectCard} from '../IStandardProjectCard';

export class MooncrateBlockFactory extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.MOONCRATE_BLOCK_FACTORY,
      type: CardType.ACTIVE,
      tags: [Tag.MOON, Tag.BUILDING],
      cost: 8,
      requirements: {miningTiles: 1},

      metadata: {
        description: 'Requires that you own a mine on the Moon.',
        cardNumber: 'M38',
        renderData: CardRenderer.builder((b) => {
          b.effect('After you pay for a lunar standard project, gain 4 M€.', (eb) => {
            eb.plate('Lunar standard projects').startEffect.megacredits(4);
          });
        }),
      },
    });
  }

  public onStandardProject(player: IPlayer, project: IStandardProjectCard): void {
    if (project.tilesBuilt.some((type) => type === TileType.MOON_MINE || type === TileType.MOON_ROAD || type === TileType.MOON_HABITAT)) {
      player.stock.add(Resource.MEGACREDITS, 4, {log: true});
    }
  }
}
