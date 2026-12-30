import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';

export class LunaProjectOffice extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.LUNA_PROJECT_OFFICE,
      type: CardType.AUTOMATED,
      tags: [Tag.SCIENCE],
      cost: 10,
      victoryPoints: 1,
      requirements: {tag: Tag.SCIENCE, count: 2},

      behavior: {drawCard: 3},

      metadata: {
        description: 'Requires 2 science tags. Draw 3 cards.',
        cardNumber: 'M20',
        renderData: CardRenderer.builder((b) => b.cards(3)),
      },
    });
  }
}
