import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';

export class HeliostatMirrorArray extends Card {
  constructor() {
    super({
      cost: 17,
      victoryPoints: 1,
      tags: [Tag.BUILDING, Tag.POWER],
      type: CardType.AUTOMATED,
      name: CardName.HELIOSTAT_MIRROR_ARRAY,

      behavior: {
        production: {energy: 2},
        stock: {heat: 1},
      },

      metadata: {
        description: 'Gain 1 heat. Increase your energy production 2 steps.',
        cardNumber: 'M41',
        renderData: CardRenderer.builder((b) => {
          b.heat(1);
          b.br;
          b.production((pb) => pb.energy(2));
        }),
      },
    });
  }
}
