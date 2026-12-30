import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {PartyName} from '../../../common/turmoil/PartyName';
import {Card} from '../Card';
import {all} from '../Options';

export class LunaConference extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.LUNA_CONFERENCE,
      type: CardType.EVENT,
      tags: [Tag.SCIENCE, Tag.MOON],
      cost: 5,
      requirements: {party: PartyName.SCIENTISTS},

      behavior: {
        drawCard: {count: {moon: {habitat: {}}}},
      },

      metadata: {
        description: 'Requires that Scientists are ruling or that you have 2 delegates there. ' +
        'Draw 1 card for each habitat tile on the Moon.',
        cardNumber: 'M58',
        renderData: CardRenderer.builder((b) => {
          b.cards(1).slash().moonHabitat({all});
        }),
      },
    });
  }
}
