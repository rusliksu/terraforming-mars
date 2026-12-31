import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {TestPlayer} from '../../TestPlayer';
import {IronExtractionCenter} from '../../../src/server/cards/moon/IronExtractionCenter';

describe('IronExtractionCenter', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: IronExtractionCenter;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new IronExtractionCenter();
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
    expect(player.production.steel).eq(0);

    player.titanium = 3;
    moonData.miningRate = 3;

    card.play(player);

    expect(player.titanium).eq(3);
    expect(player.production.steel).eq(1);


    // Play a second time. steel rate will go up by 2.
    moonData.miningRate = 4;
    card.play(player);

    expect(player.titanium).eq(3);
    expect(player.production.steel).eq(3);
  });
});
