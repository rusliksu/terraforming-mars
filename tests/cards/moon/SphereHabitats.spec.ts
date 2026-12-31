import {TestPlayer} from '../../TestPlayer';
import {SphereHabitats} from '../../../src/server/cards/moon/SphereHabitats';
import {expect} from 'chai';
import {PlaceMoonHabitatTile} from '../../../src/server/moon/PlaceMoonHabitatTile';
import {testGame} from '../../TestingUtils';

describe('SphereHabitats', () => {
  let player: TestPlayer;
  let card: SphereHabitats;

  beforeEach(() => {
    [/* game */, player] = testGame(1, {expansions: {moon: true}});
    card = new SphereHabitats();
  });

  it('can pay the printed price without reserving any metal', () => {
    player.cardsInHand = [card];
    player.steel = 0;
    player.titanium = 0;
    player.megaCredits = card.cost - 1;
    expect(player.getPlayableCards()).not.to.include(card);
    player.megaCredits = card.cost;
    expect(player.getPlayableCards()).to.include(card);
  });

  it('play', () => {
    player.titanium = 3;
    expect(player.production.steel).eq(0);
    expect(player.terraformRating).eq(14);

    card.play(player);

    expect(player.titanium).eq(3);
    // PlaceMoonHabitatTile is what's responsible for raising the habitat rate.
    // Currently that path is already tested with existing code.
    // So I won't keep repeating it.
    // That said, PlaceMoonRoadTile could have its own test. :D
    expect(player.game.deferredActions.peek()).instanceOf(PlaceMoonHabitatTile);
  });
});

