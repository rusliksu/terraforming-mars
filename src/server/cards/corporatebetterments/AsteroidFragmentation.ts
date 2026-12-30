import {Tag} from '../../../common/cards/Tag';
import {IProjectCard} from '@/server/cards/IProjectCard';
import {Card} from '@/server/cards/Card';
import {CardType} from '@/common/cards/CardType';
import {IPlayer} from '@/server/IPlayer';
import {CardName} from '@/common/cards/CardName';
import {CardRenderer} from '@/server/cards/render/CardRenderer';

export class AsteroidFragmentation extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.EVENT,
      name: CardName.ASTEROID_FRAGMENTATION,
      tags: [Tag.SPACE],
      cost: 3,
      // Hold back the conversion inputs before paying for the event with titanium or heat.
      reserveUnits: {heat: 6, steel: 3, titanium: 3},

      behavior: {
        tr: 3,
      },

      metadata: {
        cardNumber: 'CB06',
        renderData: CardRenderer.builder((b) => {
          b.heat(6).nbsp.steel(3, {digit: true}).nbsp.titanium(3, {digit: true}).br;
          b.arrow().tr(3, {digit: true});
        }),
        description: 'Spend 6 heat, 3 steel and 3 titanium to raise your TR 3 steps.',
      },
    });
  }

  public override bespokeCanPlay(player: IPlayer): boolean {
    return player.stock.has(this.reserveUnits);
  }
}
