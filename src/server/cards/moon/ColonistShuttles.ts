import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {Size} from '../../../common/cards/render/Size';
import {all} from '../Options';

export class ColonistShuttles extends Card {
  constructor() {
    super({
      name: CardName.COLONIST_SHUTTLES,
      type: CardType.AUTOMATED,
      tags: [Tag.SPACE],
      cost: 15,

      behavior: {
        moon: {habitatRate: 1},
        stock: {megacredits: {moon: {habitat: {}}, each: 2}},
      },

      metadata: {
        description: 'Raise the habitat rate 1 step. Gain 2M€ for each habitat tile on The Moon.',
        cardNumber: 'M16',
        renderData: CardRenderer.builder((b) => {
          b.moonHabitatRate().br;
          b.megacredits(2).slash().moonHabitat({size: Size.SMALL, all});
        }),
      },
    });
  }
}
