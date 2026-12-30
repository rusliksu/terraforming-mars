import {expect} from 'chai';
import {churn} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';
import {LunarObservationPost} from '../../../src/server/cards/moon/LunarObservationPost';
import {testGame} from '../../TestGame';

describe('LunarObservationPost', () => {
  let player: TestPlayer;
  let card: LunarObservationPost;

  beforeEach(() => {
    [/* game */, player] = testGame(2, {expansions: {moon: true}});
    card = new LunarObservationPost();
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

    card.play(player);

    expect(player.titanium).eq(3);
  });

  it('act', () => {
    player.playedCards.push(card);

    expect(card.resourceCount).eq(0);

    expect(churn(card.action(player), player)).is.undefined;

    expect(card.resourceCount).eq(1);

    // This could also test that it offers a choice of cards, but I'm leaving
    // that up to the underlying AddResourcesToCard.
  });

  it('getVictoryPoints', () => {
    card.resourceCount = 0;
    expect(card.getVictoryPoints(player)).eq(0);
    card.resourceCount = 1;
    expect(card.getVictoryPoints(player)).eq(0);
    card.resourceCount = 2;
    expect(card.getVictoryPoints(player)).eq(0);

    card.resourceCount = 3;
    expect(card.getVictoryPoints(player)).eq(1);
    card.resourceCount = 4;
    expect(card.getVictoryPoints(player)).eq(1);
    card.resourceCount = 5;
    expect(card.getVictoryPoints(player)).eq(1);

    card.resourceCount = 6;
    expect(card.getVictoryPoints(player)).eq(2);
    card.resourceCount = 7;
    expect(card.getVictoryPoints(player)).eq(2);
    card.resourceCount = 8;
    expect(card.getVictoryPoints(player)).eq(2);
  });
});
