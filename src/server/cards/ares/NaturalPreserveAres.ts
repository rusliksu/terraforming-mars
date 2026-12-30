import {Tag} from '../../../common/cards/Tag';
import {SpaceBonus} from '../../../common/boards/SpaceBonus';
import {TileType} from '../../../common/TileType';
import {CardName} from '../../../common/cards/CardName';
import {NaturalPreserve} from '../base/NaturalPreserve';
import {CardRenderer} from '../render/CardRenderer';

export class NaturalPreserveAres extends NaturalPreserve {
  public override get tags() {
    return [Tag.MARS, Tag.SCIENCE, Tag.BUILDING];
  }

  constructor() {
    super(
      CardName.NATURAL_PRESERVE_ARES,
      {bonus: [SpaceBonus.MEGACREDITS]},
      {
        cardNumber: 'A18',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(1)).nbsp.tile(TileType.NATURAL_PRESERVE, false, true).asterix();
        }),
        description: 'Requires oxygen of 4% or lower. Place this tile away from all other tiles. Adjacency bonus: 1 M€. Increase your M€ production 1 step.',
      });
  }
}
