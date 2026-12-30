import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {SubterraneanHabitats} from '../../../src/server/cards/moon/SubterraneanHabitats';
import {expect} from 'chai';
import {TestPlayer} from '../../TestPlayer';
import {MoonHabitatStandardProject} from '../../../src/server/cards/moon/MoonHabitatStandardProject';

describe('SubterraneanHabitats', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: SubterraneanHabitats;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new SubterraneanHabitats();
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
    expect(moonData.habitatRate).eq(0);

    card.play(player);

    expect(player.steel).eq(12);
    expect(player.terraformRating).eq(15);
    expect(moonData.habitatRate).eq(1);
  });

  it('pays after own and other players’ placements of the matching tile only', () => {
    const [, owner, opponent] = testGame(2, {expansions: {moon: true}});
    owner.playedCards.push(card);
    MoonExpansion.addRoadTile(opponent, 'm02');
    expect(owner.titanium).eq(0);
    MoonExpansion.addHabitatTile(opponent, 'm03');
    expect(owner.titanium).eq(1);
    MoonExpansion.addHabitatTile(owner, 'm04');
    expect(owner.titanium).eq(2);
  });

  it('still requires the metal before the standard project is paid', () => {
    const project = new MoonHabitatStandardProject();
    player.playedCards.push(card);
    player.megaCredits = project.cost;
    player.titanium = 0;
    expect(project.canAct(player)).is.false;
    player.titanium = 1;
    expect(project.canAct(player)).is.true;
  });
});
