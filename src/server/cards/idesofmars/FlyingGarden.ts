import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {PartyName} from '../../../common/turmoil/PartyName';
import {IPlayer} from '../../IPlayer';
import {Space} from '../../boards/Space';
import {SelectSpace} from '../../inputs/SelectSpace';
import {CardRenderer} from '../render/CardRenderer';
import {Board} from '../../boards/Board';
import {SpaceName} from '../../../common/boards/SpaceName';

export class FlyingGarden extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.FLYING_GARDEN,
      tags: [Tag.SPACE, Tag.PLANT],
      cost: 20,
      victoryPoints: 2,

      requirements: {party: PartyName.SPOME},

      behavior: {
        production: {energy: -1, plants: 1},
      },

      metadata: {
        cardNumber: '126',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => {
            pb.minus().energy(1).br;
            pb.plus().plants(1);
          }).br;
          b.city({all: true, touchesNext: true}).greenery({withO2: false});
        }),
        description: 'Spome must be ruling or have 2 of your delegates. Place a greenery tile adjacent to any off-world city without raising oxygen. ' +
          'Decrease your energy production 1 step and increase your plant production 1 step. ' +
          'The greenery and the city each score 1 VP for their respective owners.',
      },
    });
  }

  private cities(player: IPlayer): Array<Space> {
    const {board, venusPhase2Data} = player.game;
    if (board.spaces.some((space) => space.id === SpaceName.FLYING_GARDEN)) {
      return [];
    }
    const venusCities = venusPhase2Data?.venusSurface.spaces.filter(Board.isCitySpace) ?? [];
    return [...board.getCitiesOffMars(), ...venusCities];
  }

  public override bespokeCanPlay(player: IPlayer): boolean {
    return this.cities(player).length > 0;
  }

  public override bespokePlay(player: IPlayer) {
    return new SelectSpace('Choose an off-world city to place the greenery next to', this.cities(player))
      .andThen((city) => {
        const {board, venusPhase2Data} = player.game;
        const venus = venusPhase2Data?.venusSurface;
        const cityBoard = venus?.spaces.includes(city) ? venus : board;
        const garden = board.addFlyingGardenSpace(city, cityBoard);
        player.game.addGreenery(player, garden, false);
        return undefined;
      });
  }
}
