import {SelectPaymentDeferred} from '../../deferredActions/SelectPaymentDeferred';
import {IPlayer} from '../../IPlayer';
import {Tag} from '../../../common/cards/Tag';
import {TileType} from '../../../common/TileType';
import {CardName} from '../../../common/cards/CardName';
import {NuclearZone} from '../base/NuclearZone';
import {CardRenderer} from '../render/CardRenderer';

export class NuclearZoneAres extends NuclearZone {
  public override get tags() {
    return [Tag.RADIATION, Tag.RADIATION, Tag.EARTH];
  }

  constructor() {
    super(
      CardName.NUCLEAR_ZONE_ARES,
      11,
      {bonus: [], cost: 2},
      {
        cardNumber: 'A19',
        renderData: CardRenderer.builder((b) => {
          b.tile(TileType.NUCLEAR_ZONE, false, true).temperature(2);
        }),
        description: 'Raise temperature 2 steps. Place the Nuclear Zone. Players pay 2 M€ for each adjacent tile they own now or place later.',
      });
  }
  public override bespokePlay(player: IPlayer) {
    // The usual Ares adjacency cost covers subsequent placements only.
    player.defer(() => {
      const board = player.game.board;
      const zone = board.getSpaceByTileCard(this.name);
      if (zone === undefined) {
        return;
      }
      const adjacent = board.getAdjacentSpaces(zone);
      for (const owner of player.game.players) {
        const tiles = adjacent.filter((space) => space.tile !== undefined && space.player === owner).length;
        if (tiles > 0) {
          const cost = Math.min(owner.spendableMegacredits(), 2 * tiles);
          player.game.defer(new SelectPaymentDeferred(owner, cost, {title: 'Pay for tiles next to the Nuclear Zone'}));
        }
      }
    });
    return undefined;
  }
}
