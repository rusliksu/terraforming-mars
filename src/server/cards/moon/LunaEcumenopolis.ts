import {MAXIMUM_HABITAT_RATE} from '../../../common/constants';
import {CardName} from '../../../common/cards/CardName';
import {IPlayer} from '../../IPlayer';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {CardRenderer} from '../render/CardRenderer';
import {AltSecondaryTag} from '../../../common/cards/render/AltSecondaryTag';
import {Card} from '../Card';
import {TileType} from '../../../common/TileType';
import {MoonExpansion} from '../../moon/MoonExpansion';
import {PlaceMoonHabitatTile} from '../../moon/PlaceMoonHabitatTile';
import {Space} from '../../boards/Space';
import {MoonData} from '../../moon/MoonData';

const HELP_TEXT = `
This is a tricky card to understand, but it goes like this: you'll wind up placing two habitat tiles. The first one has to be next to two habitat tiles _already on The Moon._ The second one has to be next to two habitat tiles, one of which could be the one you already placed.
` as const;

export class LunaEcumenopolis extends Card {
  constructor() {
    super({
      name: CardName.LUNA_ECUMENOPOLIS,
      type: CardType.AUTOMATED,
      tags: [Tag.CITY, Tag.CITY, Tag.MOON],
      cost: 41,

      metadata: {
        cardNumber: 'M84',
        description: 'Place 2 habitat tiles adjacent to at least 2 other habitat tiles and raise habitat rate 2 steps. ' +
        'Increase your TR 1 step for each step of the resulting habitat rate.',
        renderData: CardRenderer.builder((b) => {
          b.text('2').moonHabitat({secondaryTag: AltSecondaryTag.MOON_HABITAT_RATE}).asterix().br;
          b.tr(1).slash().moonHabitatRate();
        }),
        helpText: HELP_TEXT,
      },
      tilesBuilt: [TileType.MOON_HABITAT, TileType.MOON_HABITAT],
    });
  }

  public computeTr(player: IPlayer) {
    // Both placements happen before the bonus. The rate itself cannot exceed 8.
    const {habitatRate} = MoonExpansion.moonData(player.game);
    return {moonHabitat: 2, tr: Math.min(habitatRate + 2, MAXIMUM_HABITAT_RATE)};
  }

  public override bespokeCanPlay(player: IPlayer) {
    const {moon} = MoonExpansion.moonData(player.game);
    const spaces = moon.getAvailableSpacesOnLand(player);
    const nextToTwo = (space: Space, placed?: Space) =>
      moon.getAdjacentSpaces(space).filter((neighbor) =>
        neighbor === placed || MoonExpansion.spaceHasType(neighbor, TileType.MOON_HABITAT)).length >= 2;

    return spaces.some((first) => nextToTwo(first) &&
      spaces.some((second) => second !== first && nextToTwo(second, first)));
  }

  public override bespokePlay(player: IPlayer) {
    // These all have the same priority: Default.
    player.game.defer(new CustomPlaceMoonTile(player));
    player.game.defer(new CustomPlaceMoonTile(player));
    player.defer(() => {
      const habitatRate = MoonExpansion.moonData(player.game).habitatRate;
      player.increaseTerraformRating(habitatRate, {log: habitatRate > 0, from: {card: this}});
    });
    return undefined;
  }
}

class CustomPlaceMoonTile extends PlaceMoonHabitatTile {
  protected override getSpaces(moonData: MoonData) {
    const spaces = moonData.moon.getAvailableSpacesOnLand(this.player);
    const filtered = spaces.filter((space) => {
      const adjacentSpaces = moonData.moon.getAdjacentSpaces(space).filter((adjacentSpace) => {
        return MoonExpansion.spaceHasType(adjacentSpace, TileType.MOON_HABITAT);
      });
      return adjacentSpaces.length >= 2;
    });
    return filtered;
  }
}
