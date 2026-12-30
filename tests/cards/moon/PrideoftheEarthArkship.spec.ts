import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {runAllActions} from '../../TestingUtils';
import {PrideoftheEarthArkship} from '../../../src/server/cards/moon/PrideoftheEarthArkship';
import {TestPlayer} from '../../TestPlayer';

describe('PrideoftheEarthArkship', () => {
  let player: TestPlayer;
  let card: PrideoftheEarthArkship;

  beforeEach(() => {
    [/* game */, player] = testGame(1, {expansions: {moon: true}});
    card = new PrideoftheEarthArkship();
  });

  it('requires three space tags, with no science tag or titanium requirement', () => {
    player.megaCredits = card.cost;
    player.tagsForTest = {science: 7, space: 2};
    expect(player.canPlay(card)).is.false;
    player.tagsForTest = {science: 0, space: 3};
    expect(player.canPlay(card)).is.true;
    card.play(player);
    expect(player.titanium).eq(0);
  });

  for (const [science, resources] of [[0, 0], [5, 0], [6, 0], [7, 1], [8, 1], [13, 1], [14, 2], [21, 3]]) {
    it('adds ' + resources + ' science for ' + science + ' tags, worth 2 VP apiece', () => {
      player.playedCards.push(card);
      player.tagsForTest = {science};
      card.action(player);
      runAllActions(player.game);
      expect(card.resourceCount).eq(resources);
      expect(card.getVictoryPoints(player)).eq(2 * resources);
    });
  }
});
