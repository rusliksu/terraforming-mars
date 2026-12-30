import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {runAllActions} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';
import {LunaTradeStation} from '../../../src/server/cards/moon/LunaTradeStation';
import {NamedMoonSpaces} from '../../../src/common/moon/NamedMoonSpaces';
import {TileType} from '../../../src/common/TileType';

describe('LunaTradeStation', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: LunaTradeStation;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new LunaTradeStation();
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

    card.play(player);

    expect(player.titanium).eq(3);

    const lunaTradeStation = moonData.moon.getSpaceOrThrow(NamedMoonSpaces.LUNA_TRADE_STATION);
    expect(lunaTradeStation.player).eq(player);
    expect(lunaTradeStation.tile!.tileType).eq(TileType.LUNA_TRADE_STATION);
  });

  it('action', () => {
    player.megaCredits = 0;
    const spaces = moonData.moon.getAvailableSpacesOnLand(player);

    card.action(player);
    expect(player.megaCredits).eq(0);

    player.megaCredits = 0;
    spaces[0].tile = {tileType: TileType.MOON_HABITAT};
    card.action(player);
    runAllActions(game);
    expect(player.megaCredits).eq(2);

    player.megaCredits = 0;
    spaces[1].tile = {tileType: TileType.MOON_HABITAT};
    card.action(player);
    runAllActions(game);
    expect(player.megaCredits).eq(4);

    player.megaCredits = 0;
    spaces[2].tile = {tileType: TileType.MOON_HABITAT};
    card.action(player);
    runAllActions(game);
    expect(player.megaCredits).eq(6);
  });
});

