import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {TestPlayer} from '../../TestPlayer';
import {LunarDustProcessingPlant} from '../../../src/server/cards/moon/LunarDustProcessingPlant';
import {MoonRoadStandardProject} from '../../../src/server/cards/moon/MoonRoadStandardProject';

describe('LunarDustProcessingPlant', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: LunarDustProcessingPlant;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new LunarDustProcessingPlant();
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
    expect(player.terraformRating).eq(14);
    expect(moonData.logisticRate).eq(0);

    card.play(player);

    expect(player.titanium).eq(3);
    expect(player.terraformRating).eq(15);
    expect(moonData.logisticRate).eq(1);
  });

  it('pays after own and other players’ placements of the matching tile only', () => {
    const [, owner, opponent] = testGame(2, {expansions: {moon: true}});
    owner.playedCards.push(card);
    MoonExpansion.addHabitatTile(opponent, 'm02');
    expect(owner.steel).eq(0);
    MoonExpansion.addRoadTile(opponent, 'm03');
    expect(owner.steel).eq(1);
    MoonExpansion.addRoadTile(owner, 'm04');
    expect(owner.steel).eq(2);
  });

  it('still requires the metal before the standard project is paid', () => {
    const project = new MoonRoadStandardProject();
    player.playedCards.push(card);
    player.megaCredits = project.cost;
    player.steel = 0;
    expect(project.canAct(player)).is.false;
    player.steel = 1;
    expect(project.canAct(player)).is.true;
  });
});
