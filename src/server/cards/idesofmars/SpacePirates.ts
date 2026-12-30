import {SelectColony} from '../../inputs/SelectColony';
import {NEUTRAL_COLONY_OWNER} from '../../../common/Types';
import {Tag} from '../../../common/cards/Tag';
import {IProjectCard} from '../IProjectCard';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {IPlayer} from '../../IPlayer';
import {ColoniesHandler} from '../../colonies/ColoniesHandler';
import {CardRenderer} from '../render/CardRenderer';

export class SpacePirates extends Card implements IProjectCard {
  /** Only older saves gave the player an extra personal fleet. */
  public data = false;

  constructor() {
    super({
      type: CardType.EVENT,
      name: CardName.SPACE_PIRATES,
      tags: [Tag.SPACE],
      cost: 8,

      metadata: {
        cardNumber: 'IM128',
        renderData: CardRenderer.builder((b) => {
          b.tradeFleet().nbsp.trade();
        }),
        description: 'Trade for free with a neutral fleet. Take the trade income and all colony bonuses yourself. ' +
          'Return the fleet during production.',
      },
    });
  }

  public override bespokeCanPlay(player: IPlayer): boolean {
    const game = player.game;
    return game.gameOptions.expansions.colonies === true &&
      game.tradeEmbargo !== true &&
      ColoniesHandler.tradeableColonies(game).length > 0;
  }

  public override bespokePlay(player: IPlayer) {
    return new SelectColony('Select colony to raid', 'Raid', ColoniesHandler.tradeableColonies(player.game))
      .andThen((colony) => {
        colony.trade(player, {selfishTrade: true, usesTradeFleet: false});
        colony.visitors.push(NEUTRAL_COLONY_OWNER);
        return undefined;
      });
  }

  public onProductionPhase(player: IPlayer): void {
    for (const colony of player.game.colonies) {
      colony.visitors = colony.visitors.filter((visitor) => visitor !== NEUTRAL_COLONY_OWNER);
    }
    if (this.data === true) {
      player.colonies.decreaseFleetSize();
      this.data = false;
      player.game.log('${0} lost the neutral trade fleet granted by ${1}', (b) => b.player(player).card(this));
    }
  }
}
