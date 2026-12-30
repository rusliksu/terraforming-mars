import {PartyName} from '../../../common/turmoil/PartyName';
import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {Card} from '../Card';
import {all} from '../Options';

export class OrbitalPowerGrid extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.ORBITAL_POWER_GRID,
      type: CardType.AUTOMATED,
      tags: [Tag.POWER, Tag.SPACE],
      cost: 15,
      victoryPoints: 1,
      requirements: {party: PartyName.EMPOWER},

      behavior: {
        production: {energy: {cities: {where: 'offmars'}}},
      },

      metadata: {
        description: 'Requires that Empower is ruling or that you have 2 delegates there. ' +
          'Increase your energy production 1 step per city tile NOT ON MARS.',
        cardNumber: 'M85',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.energy(1)).slash().city({all, secondaryTag: Tag.SPACE});
        }),
      },
    });
  }
}
