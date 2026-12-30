import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {PartyName} from '../../../common/turmoil/PartyName';
import {CardRenderer} from '../render/CardRenderer';

export class Cyborgs extends Card implements IProjectCard {
  constructor() {
    super({
      cost: 14,
      tags: [Tag.WILD],
      name: CardName.CYBORGS,
      type: CardType.AUTOMATED,
      victoryPoints: 1,

      requirements: {party: PartyName.TRANSHUMANISTS},

      behavior: {
        production: {megacredits: 1},
      },

      metadata: {
        cardNumber: 'SOL22',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(1)).br;
          b.description('When you perform an action, each wild tag counts as any tag of your choice.');
        }),
        description: 'Requires that Transhumanists are ruling or that you have 2 delegates there. ' +
          'Increase your M€ production 1 step.',
      },
    });
  }
}
