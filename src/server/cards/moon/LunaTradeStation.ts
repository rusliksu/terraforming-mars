import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {NamedMoonSpaces} from '../../../common/moon/NamedMoonSpaces';
import {TileType} from '../../../common/TileType';
import {CardRenderer} from '../render/CardRenderer';
import {IActionCard} from '../ICard';
import {ActionCard} from '../ActionCard';
import {all} from '../Options';
import {Size} from '@/common/cards/render/Size';

export class LunaTradeStation extends ActionCard implements IActionCard {
  constructor() {
    super({
      name: CardName.LUNA_TRADE_STATION,
      type: CardType.ACTIVE,
      tags: [Tag.MOON, Tag.MOON, Tag.SPACE],
      cost: 16,

      action: {
        stock: {megacredits: {moon: {habitat: {}}, each: 2}},
      },

      behavior: {
        moon: {
          tile: {
            type: TileType.LUNA_TRADE_STATION,
            space: NamedMoonSpaces.LUNA_TRADE_STATION,
          },
        },
      },

      metadata: {
        description: 'Place this tile ON THE RESERVED AREA.',
        cardNumber: 'M13',
        renderData: CardRenderer.builder((b) => {
          b.action('Gain 2 M€ for each habitat tile on The Moon.', (eb) =>
            eb.empty().startAction.megacredits(2).slash().moonHabitat({size: Size.SMALL, all}));
          b.br.tile(TileType.LUNA_TRADE_STATION, true).asterix();
        }),
      },
    });
  }
}
