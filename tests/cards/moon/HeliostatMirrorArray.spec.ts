import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {HeliostatMirrorArray} from '../../../src/server/cards/moon/HeliostatMirrorArray';
import {TestPlayer} from '../../TestPlayer';

describe('HeliostatMirrorArray', () => {
  let player: TestPlayer;
  let card: HeliostatMirrorArray;

  beforeEach(() => {
    [/* game */, player] = testGame(1, {expansions: {moon: true}});
    card = new HeliostatMirrorArray();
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
    player.production.override({energy: 0});
    player.titanium = 1;
    player.heat = 0;

    card.play(player);

    expect(player.titanium).eq(1);
    expect(player.heat).eq(1);
    expect(player.production.energy).eq(2);
  });
});

