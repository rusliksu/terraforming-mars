import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {runAllActions, testRedsCosts} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';
import {LunaEcumenopolis} from '../../../src/server/cards/moon/LunaEcumenopolis';
import {TileType} from '../../../src/common/TileType';
import {SelectSpace} from '../../../src/server/inputs/SelectSpace';
import {SubterraneanHabitats} from '../../../src/server/cards/moon/SubterraneanHabitats';
import {toID} from '../../../src/common/utils/utils';
import {cast} from '../../../src/common/utils/utils';

describe('LunaEcumenopolis', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: LunaEcumenopolis;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new LunaEcumenopolis();
  });

  // The part of the moon map being used for this test
  // x   12  13  x   x  ...
  //   17  18  19  x   x ...
  // 22  x   x   25
  //
  // x is not a valid space (it's reserved for mines.)

  it('can play', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    const moon = moonData.moon;
    moon.getSpaceOrThrow('m12').tile = {tileType: TileType.MOON_HABITAT};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};

    player.titanium = 2;
    expect(player.getPlayableCards()).does.include(card);

    player.titanium = 0;
    expect(player.getPlayableCards()).does.include(card);
  });

  it('can play when 1st placement enables 2nd placement', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    const moon = moonData.moon;
    moon.getSpaceOrThrow('m18').tile = {tileType: TileType.MOON_HABITAT};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};

    // This test works because space 13 is the only available colony space, but after
    // playing it, space 12 can take a colony.
    player.titanium = 2;
    expect(player.getPlayableCards()).does.include(card);
  });

  it('Cannot play: not enough adjacent colony tiles', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;
    moonData.moon.getSpaceOrThrow('m09').tile = {tileType: TileType.MOON_HABITAT};
    moonData.moon.getSpaceOrThrow('m18').tile = {tileType: TileType.MOON_HABITAT};
    expect(player.getPlayableCards()).does.not.include(card);
  });

  it('Place 2 colony tiles', () => {
    moonData.habitatRate = 2;
    const moon = moonData.moon;
    expect(player.terraformRating).eq(14);

    moon.getSpaceOrThrow('m12').tile = {tileType: TileType.MOON_HABITAT};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};
    card.play(player);

    const input1 = cast(game.deferredActions.pop()!.execute(), SelectSpace);
    expect(input1.spaces.map(toID)).deep.eq(['m13', 'm18']);
    input1.cb(moon.getSpaceOrThrow('m18'));
    expect(moonData.habitatRate).eq(3);
    expect(player.terraformRating).eq(15);

    const input2 = cast(game.deferredActions.pop()!.execute(), SelectSpace);
    expect(input2.spaces.map(toID)).deep.eq(['m13', 'm17']);
    input2.cb(moon.getSpaceOrThrow('m13'));
    expect(moonData.habitatRate).eq(4);
    runAllActions(game);
    expect(player.terraformRating).eq(20);
  });

  it('can play next to Lunar Mine Urbanization', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    const moon = moonData.moon;
    moon.getSpaceOrThrow('m12').tile = {tileType: TileType.LUNAR_MINE_URBANIZATION};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};

    player.titanium = 2;
    expect(player.getPlayableCards()).does.include(card);

    player.titanium = 0;
    expect(player.getPlayableCards()).does.include(card);
  });

  it('Place 2 colony tiles next to Lunar Mine Urbanization', () => {
    moonData.habitatRate = 2;
    const moon = moonData.moon;
    expect(player.terraformRating).eq(14);

    moon.getSpaceOrThrow('m12').tile = {tileType: TileType.LUNAR_MINE_URBANIZATION};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};
    card.play(player);

    const input1 = cast(game.deferredActions.pop()!.execute(), SelectSpace);
    expect(input1.spaces.map(toID)).deep.eq(['m13', 'm18']);
    input1.cb(moon.getSpaceOrThrow('m18'));
    expect(moonData.habitatRate).eq(3);
    expect(player.terraformRating).eq(15);

    const input2 = cast(game.deferredActions.pop()!.execute(), SelectSpace);
    expect(input2.spaces.map(toID)).deep.eq(['m13', 'm17']);
    input2.cb(moon.getSpaceOrThrow('m13'));
    expect(moonData.habitatRate).eq(4);
    runAllActions(game);
    expect(player.terraformRating).eq(20);
  });

  it('Compatible with Subterranean Habitats', () => {
    const moon = moonData.moon;
    player.megaCredits = card.cost;

    moon.getSpaceOrThrow('m12').tile = {tileType: TileType.MOON_HABITAT};
    moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};

    player.titanium = 0;
    expect(player.canPlay(card)).is.true;
    const subterraneanHabitats = new SubterraneanHabitats();
    player.playedCards.push(subterraneanHabitats);
    expect(player.canPlay(card)).is.true;
  });

  for (const [rate, tax] of [[2, 18], [7, 27], [8, 24]]) {
    it('reserves the Reds tax on placements and bonus at habitat rate ' + rate, () => {
      const [game, player] = testGame(1, {expansions: {moon: true, turmoil: true}});
      const data = MoonExpansion.moonData(game);
      data.habitatRate = rate;
      data.moon.getSpaceOrThrow('m12').tile = {tileType: TileType.MOON_HABITAT};
      data.moon.getSpaceOrThrow('m19').tile = {tileType: TileType.MOON_HABITAT};
      testRedsCosts(() => player.canPlay(card), player, card.cost, tax);
      expect(card.additionalProjectCosts?.redsCost).eq(tax);
    });
  }
});
