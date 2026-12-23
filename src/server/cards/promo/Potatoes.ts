import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {IPlayer} from '../../IPlayer';
import {CardName} from '../../../common/cards/CardName';
import {CardRenderer} from '../render/CardRenderer';
import {getPlantsOnCardPlayed} from '../ICard';
import {LogHelper} from '../../LogHelper';
import {Resource} from '../../../common/Resource';

export class Potatoes extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.POTATOES,
      tags: [Tag.PLANT],
      cost: 2,

      behavior: {
        production: {megacredits: 2},
      },

      metadata: {
        cardNumber: 'X28',
        renderData: CardRenderer.builder((b) => {
          b.plants(-2).nbsp.production((pb) => pb.megacredits(2));
        }),
        description: 'Lose 2 plants. Increase your M€ production 2 steps.',
      },
    });
  }

  public override bespokeCanPlay(player: IPlayer): boolean {
    const hasEnoughPlants = player.plants + getPlantsOnCardPlayed(player, this) >= 2;

    return hasEnoughPlants;
  }

  public override bespokePlay(player: IPlayer) {
    LogHelper.logResourceLoss(player, Resource.PLANTS, 2);
    player.plants -= 2;
    return undefined;
  }
}
