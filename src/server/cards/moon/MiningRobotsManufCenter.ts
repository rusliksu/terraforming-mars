import {PartyName} from '../../../common/turmoil/PartyName';
import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';

export class MiningRobotsManufCenter extends Card {
  constructor() {
    super({
      name: CardName.MINING_ROBOTS_MANUF_CENTER,
      type: CardType.AUTOMATED,
      tags: [Tag.SCIENCE, Tag.BUILDING],
      cost: 13,
      requirements: {party: PartyName.TRANSHUMANISTS},

      behavior: {
        moon: {miningRate: 2},
      },

      metadata: {
        description: 'Requires that Transhumanists are ruling or that you have 2 delegates there. ' +
          'Raise the mining rate 2 steps.',
        cardNumber: 'M23',
        renderData: CardRenderer.builder((b) => {
          b.moonMiningRate({amount: 2});
        }),
      },
    });
  }
}
