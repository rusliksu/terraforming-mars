import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {IPlayer} from '../../IPlayer';
import {CardName} from '../../../common/cards/CardName';
import {CardRenderer} from '../render/CardRenderer';

export class TradeEmbargo extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.EVENT,
      name: CardName.TRADE_EMBARGO,
      tags: [Tag.SPACE],
      cost: 4,

      metadata: {
        cardNumber: 'SW01',
        renderData: CardRenderer.builder((b) => {
          b.trade({all: true, cancelled: true}).br;
          b.plainText('Nobody may trade for the rest of this generation.');
        }),
      },
    });
  }

  public override bespokePlay(player: IPlayer) {
    player.game.tradeEmbargo = true;
    return undefined;
  }
}
