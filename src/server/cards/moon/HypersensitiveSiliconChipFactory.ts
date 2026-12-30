import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {all} from '../Options';

export class HypersensitiveSiliconChipFactory extends Card {
  constructor() {
    super({
      name: CardName.HYPERSENSITIVE_SILICON_CHIP_FACTORY,
      type: CardType.AUTOMATED,
      tags: [Tag.SCIENCE, Tag.BUILDING],
      cost: 21,
      victoryPoints: 1,

      behavior: {
        production: {megacredits: 4},
      },
      requirements: {miningTiles: 2, all},

      metadata: {
        description: 'Requires 2 mining tiles on The Moon. Increase your M€ production 4 steps.',
        cardNumber: 'M43',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(4)).br;
        }),
      },
    });
  }
}
