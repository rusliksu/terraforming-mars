import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {IActionCard} from '../ICard';
import {CardResource} from '../../../common/CardResource';
import {CardRenderer} from '../render/CardRenderer';
import {ActionCard} from '../ActionCard';

export class PrideoftheEarthArkship extends ActionCard implements IActionCard {
  constructor() {
    super({
      name: CardName.PRIDE_OF_THE_EARTH_ARKSHIP,
      type: CardType.ACTIVE,
      tags: [Tag.SCIENCE, Tag.EARTH, Tag.SPACE],
      cost: 27,

      resourceType: CardResource.SCIENCE,
      victoryPoints: {resourcesHere: {}, each: 2},
      requirements: {tag: Tag.SPACE, count: 3},

      action: {
        addResources: {tag: Tag.SCIENCE, per: 7},
      },

      metadata: {
        description: 'Requires 3 space tags. 2 VP per science resource here.',
        cardNumber: 'M24',
        renderData: CardRenderer.builder((b) => {
          b.action('Add 1 science resource here for every 7 science tags you have.', (eb) => {
            eb.empty().startAction.resource(CardResource.SCIENCE).slash().text('7').tag(Tag.SCIENCE);
          });
        }),
      },
    });
  }
}
