import {TileType} from '../../../common/TileType';
import {IPlayer} from '../../IPlayer';
import {IStandardProjectCard} from '../IStandardProjectCard';
import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {Tag} from '../../../common/cards/Tag';

export class ImprovedMoonConcrete extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.IMPROVED_MOON_CONCRETE,
      type: CardType.ACTIVE,
      tags: [Tag.SCIENCE, Tag.MOON],
      cost: 16,

      behavior: {
        moon: {miningRate: 1},
      },

      metadata: {
        description: 'Raise the mining rate 1 step.',
        cardNumber: 'M37',
        renderData: CardRenderer.builder((b) => {
          b.effect('Pay 3 M€ less per lunar mine you build, including standard projects.', (eb) => {
            eb.moonMine().startEffect.megacredits(-3);
          }).br;
          b.moonMiningRate();
        }),
      },
    });
  }

  public override getCardDiscount(_player: IPlayer, card: IProjectCard): number {
    return card.tilesBuilt.filter((type) => type === TileType.MOON_MINE).length * 3;
  }

  public getStandardProjectDiscount(_player: IPlayer, card: IStandardProjectCard): number {
    return card.tilesBuilt.includes(TileType.MOON_MINE) ? 3 : 0;
  }
}
