import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {AltSecondaryTag} from '../../../common/cards/render/AltSecondaryTag';

export class TychoRoadNetwork extends Card {
  constructor() {
    super({
      name: CardName.TYCHO_ROAD_NETWORK,
      type: CardType.AUTOMATED,
      tags: [Tag.MOON],
      cost: 17,

      behavior: {
        production: {megacredits: 1},
        moon: {
          roadTile: {},
        },
      },

      metadata: {
        description: 'Increase your M€ production 1 step. ' +
        'Place a road tile on The Moon and raise the logistic rate 1 step.',
        cardNumber: 'M09',
        renderData: CardRenderer.builder((b) => {
          b.production((eb) => eb.megacredits(1)).moonRoad({secondaryTag: AltSecondaryTag.MOON_LOGISTIC_RATE});
        }),
      },
    });
  }
}
