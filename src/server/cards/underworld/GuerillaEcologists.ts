import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {CardName} from '../../../common/cards/CardName';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {Tag} from '../../../common/cards/Tag';
import {digit} from '../Options';
import {CanAffordOptions, IPlayer} from '../../IPlayer';
import {Space} from '../../boards/Space';
import {SelectSpace} from '../../inputs/SelectSpace';
import {getPlantsOnCardPlayed} from '../ICard';
import {LogHelper} from '../../LogHelper';
import {Resource} from '../../../common/Resource';

export class GuerillaEcologists extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.GUERILLA_ECOLOGISTS,
      cost: 9,
      tags: [Tag.PLANT],

      requirements: {corruption: 1},

      metadata: {
        cardNumber: 'U089',
        renderData: CardRenderer.builder((b) => {
          b.plants(-4, {digit}).greenery().asterix();
        }),
        // description: 'Requires 1 corruption and that you lose 4 plants. Place a greenery tile IGNORING ADJACENCY RESTRICTIONS.',
        description: 'Requires 1 corruption. Spend 4 plants to place a greenery tile IGNORING ADJACENCY RESTRICTIONS.',
      },
    });
  }

  private availableSpaces(player: IPlayer, canAffordOptions?: CanAffordOptions): ReadonlyArray<Space> {
    return player.game.board.getAvailableSpacesOnLand(player, canAffordOptions);
  }

  public override bespokeCanPlay(player: IPlayer, canAffordOptions: CanAffordOptions) {
    if (player.plants + getPlantsOnCardPlayed(player, this) >= 4) {
      return this.availableSpaces(player, canAffordOptions).length > 0;
    }
    return false;
  }

  public override bespokePlay(player: IPlayer) {
    const availableSpaces = this.availableSpaces(player);
    if (availableSpaces.length === 0) {
      return undefined;
    }

    LogHelper.logResourceLoss(player, Resource.PLANTS, 4);
    player.plants -= 4; // This temporarily breaks things if the player only has 3, but Viral Enhancers makes up for it.
    return new SelectSpace('Select space for greenery tile', availableSpaces)
      .andThen((space) => {
        player.game.addGreenery(player, space);
        return undefined;
      });
  }
}
