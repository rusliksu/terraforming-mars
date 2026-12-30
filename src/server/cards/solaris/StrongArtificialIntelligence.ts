import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {PartyName} from '../../../common/turmoil/PartyName';
import {CardRenderer} from '../render/CardRenderer';

export class StrongArtificialIntelligence extends Card implements IProjectCard {
  constructor() {
    super({
      cost: 11,
      tags: [Tag.WILD, Tag.WILD],
      name: CardName.STRONG_ARTIFICIAL_INTELLIGENCE,
      type: CardType.AUTOMATED,

      requirements: {party: PartyName.TRANSHUMANISTS},

      behavior: {
        stock: {megacredits: 1},
      },

      metadata: {
        cardNumber: 'SOL23',
        renderData: CardRenderer.builder((b) => {
          b.megacredits(1).br;
          b.description('When you perform an action, each wild tag counts as any tag of your choice.');
        }),
        description: 'Requires that Transhumanists are ruling or that you have 2 delegates there. ' +
          'Gain 1 M€.',
      },
    });
  }
}
