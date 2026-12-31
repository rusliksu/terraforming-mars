import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {setOxygenLevel} from '../../TestingUtils';
import {CrescentResearchAssociation} from '../../../src/server/cards/moon/CrescentResearchAssociation';
import {TestPlayer} from '../../TestPlayer';
import {MareNectarisMine} from '../../../src/server/cards/moon/MareNectarisMine';
import {Predators} from '../../../src/server/cards/base/Predators';
import {LunaTradeStation} from '../../../src/server/cards/moon/LunaTradeStation';

describe('CrescentResearchAssociation', () => {
  let player: TestPlayer;
  let game: IGame;
  let card: CrescentResearchAssociation;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    card = new CrescentResearchAssociation();
  });

  it('effect', () => {
    const mine = new MareNectarisMine();
    const predators = new Predators();
    setOxygenLevel(game, 14);
    player.playedCards.push(card);
    player.cardsInHand = [mine, predators];

    for (const moon of [0, 1, 2]) {
      player.tagsForTest = {moon};
      expect(player.getCardCost(mine)).eq(17 - moon);
      expect(player.getCardCost(predators)).eq(14);
      player.megaCredits = 16 - moon;
      expect(player.getPlayableCards()).has.members([predators]);
      player.megaCredits++;
      expect(player.getPlayableCards()).has.members([mine, predators]);
    }
  });

  it('Discount is doubled on cards with two moon tags', () => {
    player.tagsForTest = {moon: 2};
    const mareNectarisMine = new MareNectarisMine();
    expect(card.getCardDiscount(player, mareNectarisMine)).eq(2);
    const lunaTradeStation = new LunaTradeStation();
    expect(card.getCardDiscount(player, lunaTradeStation)).eq(4);
  });

  for (const run of [
    {tags: 0, expected: 0},
    {tags: 1, expected: 0},
    {tags: 2, expected: 0},
    {tags: 3, expected: 1},
    {tags: 4, expected: 1},
    {tags: 5, expected: 1},
    {tags: 6, expected: 2},
    {tags: 7, expected: 2},
    {tags: 8, expected: 2},
  ] as const) {
    it('getVictoryPoints ' + JSON.stringify(run), () => {
      player.playedCards.push(card);
      player.tagsForTest = {moon: run.tags};
      expect(card.getVictoryPoints(player)).eq(run.expected);
    });
  }
});

