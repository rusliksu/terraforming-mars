import {Units} from '../../../common/Units';
import {EPIC_PLANETS} from '@/common/pathfinders/EpicPlanetaryTracks';
import {isPlanetaryTag} from '../../pathfinders/PathfindersData';
import {IProjectCard} from '../IProjectCard';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {Tag} from '../../../common/cards/Tag';
import {PartyName} from '../../../common/turmoil/PartyName';
import {IPlayer} from '../../IPlayer';
import {CardRenderer} from '../render/CardRenderer';

export class WanderingStationHermes extends Card implements IProjectCard {
  constructor() {
    super({
      type: CardType.AUTOMATED,
      name: CardName.WANDERING_STATION_HERMES,
      tags: [Tag.JOVIAN, Tag.SPACE],
      cost: 18,
      victoryPoints: 1,

      requirements: {party: PartyName.SPOME},

      metadata: {
        cardNumber: 'SL35',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(1)).slash().planetaryTrack();
        }),
        description: 'Requires that Spome are ruling or that you have 2 delegates there. Increase your M€ ' +
          'production 1 step per tag you have on the lowest planetary influence track. In a tie, use your best tied track.',
      },
    });
  }

  public productionBox(player: IPlayer): Units {
    const data = player.game.pathfindersData;
    if (data === undefined) {
      return Units.EMPTY;
    }
    const tags = player.game.gameOptions.epicOptions?.planetaryTracks ? EPIC_PLANETS : player.game.tags.filter(isPlanetaryTag);
    const lowest = Math.min(...tags.map((tag) => data[tag]));
    const alreadyPlayed = player.tableau.has(this.name);
    const megacredits = Math.max(0, ...tags.filter((tag) => data[tag] === lowest)
      .map((tag) => player.tags.count(tag) + (!alreadyPlayed && this.tags.includes(tag) ? 1 : 0)));
    return Units.of({megacredits});
  }

  public override bespokePlay(player: IPlayer) {
    player.production.adjust(this.productionBox(player), {log: true});
    return undefined;
  }
}
