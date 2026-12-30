import {IProjectCard} from '../IProjectCard';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {Tag} from '../../../common/cards/Tag';
import {PartyName} from '../../../common/turmoil/PartyName';
import {IPlayer} from '../../IPlayer';
import {IStandardProjectCard} from '../IStandardProjectCard';
import {Resource} from '../../../common/Resource';
import {CardRenderer} from '../render/CardRenderer';

export class TerrainLease extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.ACTIVE,
      name: CardName.TERRAIN_LEASE,
      tags: [Tag.BUILDING],
      cost: 15,
      victoryPoints: 1,

      requirements: {party: PartyName.REDS},

      metadata: {
        cardNumber: 'SL33',
        renderData: CardRenderer.builder((b) => {
          b.effect('When any player uses a standard project other than Sell Patents, gain 1 M€.', (eb) => {
            eb.plate('Standard project').startEffect.megacredits(1);
          });
        }),
        description: 'Requires that Reds are ruling or that you have 2 delegates there.',
      },
    });
  }

  public onStandardProjectByAnyPlayer(player: IPlayer, project: IStandardProjectCard): void {
    if (project.name === CardName.SELL_PATENTS_STANDARD_PROJECT) {
      return;
    }
    player.stock.add(Resource.MEGACREDITS, 1, {log: true, from: {card: this}});
  }
}
