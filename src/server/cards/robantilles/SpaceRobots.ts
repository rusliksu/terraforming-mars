import {RoboticWorkforceBase} from '../base/RoboticWorkforceBase';
import {IProjectCard} from '../IProjectCard';
import {Tag} from '../../../common/cards/Tag';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {IPlayer} from '../../IPlayer';
import {CardRenderer} from '../render/CardRenderer';
import {Size} from '../../../common/cards/render/Size';

export class SpaceRobots extends RoboticWorkforceBase implements IProjectCard {
  protected override readonly productionTag = Tag.SPACE;

  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.SPACE_ROBOTS,
      tags: [Tag.SCIENCE],
      cost: 10,

      metadata: {
        cardNumber: 'H60',
        renderData: CardRenderer.builder((b) => {
          b.text('Copy A', {size: Size.SMALL}).nbsp.production((pb) => pb.tag(Tag.SPACE));
        }),
        description: 'Copy the entire production box of one of your space cards, including any decreases.',
      },
    });
  }

  public override bespokeCanPlay(player: IPlayer): boolean {
    return this.getPlayableBuildingCards(player).length > 0;
  }

  public override bespokePlay(player: IPlayer) {
    return this.selectBuildingCard(player, this.getPlayableBuildingCards(player), 'Select a space card to copy production from');
  }
}
