import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {TestPlayer} from '../../TestPlayer';
import {ImprovedMoonConcrete} from '../../../src/server/cards/moon/ImprovedMoonConcrete';
import {expect} from 'chai';
import {MareSerenitatisMine} from '../../../src/server/cards/moon/MareSerenitatisMine';
import {MoonMineStandardProject} from '../../../src/server/cards/moon/MoonMineStandardProject';

describe('ImprovedMoonConcrete', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: ImprovedMoonConcrete;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new ImprovedMoonConcrete();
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
    player.steel = 12;
    expect(player.terraformRating).eq(14);
    expect(moonData.miningRate).eq(0);

    card.play(player);

    expect(player.steel).eq(12);
    expect(player.terraformRating).eq(15);
    expect(moonData.miningRate).eq(1);
  });

  it('discounts the price of a mine rather than waiving a titanium cost', () => {
    const mine = new MareSerenitatisMine();
    const project = new MoonMineStandardProject();
    expect(player.getCardCost(mine)).eq(mine.cost);
    player.playedCards.push(card);
    expect(player.getCardCost(mine)).eq(mine.cost - 3);
    expect(project.getAdjustedCost(player)).eq(project.cost - 3);
    player.megaCredits = project.cost - 3;
    player.titanium = 0;
    expect(project.canAct(player)).is.false;
    player.titanium = 1;
    expect(project.canAct(player)).is.true;
  });
});
