import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {cast} from '@/common/utils/utils';
import {TestPlayer} from '../../TestPlayer';
import {LunaTrainStation} from '../../../src/server/cards/moon/LunaTrainStation';
import {TileType} from '../../../src/common/TileType';
import {Phase} from '../../../src/common/Phase';
import {PlaceSpecialMoonTile} from '../../../src/server/moon/PlaceSpecialMoonTile';

describe('LunaTrainStation', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: LunaTrainStation;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true}});
    moonData = MoonExpansion.moonData(game);
    card = new LunaTrainStation();
  });

  it('can play', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    player.steel = 2;
    moonData.logisticRate = 5;
    expect(player.getPlayableCards()).does.include(card);

    player.steel = 2;
    moonData.logisticRate = 4;
    expect(player.getPlayableCards()).does.not.include(card);

    player.steel = 1;
    moonData.logisticRate = 5;
    expect(player.getPlayableCards()).does.include(card);
  });

  it('play', () => {
    player.steel = 3;
    expect(player.production.steel).eq(0);
    expect(player.terraformRating).eq(14);
    expect(moonData.miningRate).eq(0);

    card.play(player);

    expect(player.steel).eq(3);
    expect(player.production.megacredits).eq(4);
    expect(player.terraformRating).eq(14);
    expect(moonData.logisticRate).eq(0);

    const space = moonData.moon.spaces[2];
    const placeTileAction = cast(game.deferredActions.peek(), PlaceSpecialMoonTile);
    placeTileAction.execute()!.cb(space);

    expect(player.terraformRating).eq(15);
    expect(moonData.logisticRate).eq(1);

    expect(space.player).eq(player);
    expect(space.tile!.tileType).eq(TileType.LUNA_TRAIN_STATION);
    expect(space.tile!.card).eq(card.name);
  });

  it('pays the builder of each new neighboring tile, regardless of ownership or tile type', () => {
    const [game, owner, other] = testGame(2, {expansions: {moon: true}});
    const moon = MoonExpansion.moonData(game).moon;
    const station = moon.getSpaceOrThrow('m18');
    const road = moon.getSpaceOrThrow('m19');
    const habitat = moon.getSpaceOrThrow('m17');
    expect(road.bonus).to.be.empty;
    MoonExpansion.addTile(owner, station.id, {tileType: TileType.LUNA_TRAIN_STATION, card: card.name});
    expect(owner.steel).eq(0);
    MoonExpansion.addRoadTile(other, road.id);
    expect(other.steel).eq(1);
    expect(owner.steel).eq(0);
    expect(card.getVictoryPoints(owner)).eq(2);

    // m17 also has one printed steel bonus.
    MoonExpansion.addTile(owner, habitat.id, {tileType: TileType.MOON_HABITAT});
    expect(owner.steel).eq(2);
    expect(other.steel).eq(1);
    expect(card.getVictoryPoints(owner)).eq(2);
  });

  it('does not pay for roads built before the station or in the solar phase', () => {
    MoonExpansion.addRoadTile(player, 'm19');
    MoonExpansion.addTile(player, 'm18', {tileType: TileType.LUNA_TRAIN_STATION, card: card.name});
    expect(player.steel).eq(0);
    expect(card.getVictoryPoints(player)).eq(2);
    game.phase = Phase.SOLAR;
    MoonExpansion.addRoadTile(player, 'm17');
    expect(player.steel).eq(0);
  });

  it('adds one steel per adjacent special tile when the hub and station both touch the road', () => {
    const moon = moonData.moon;
    const road = moon.getSpaceOrThrow('m18');
    const [station, hub] = moon.getAdjacentSpaces(road);
    station.tile = {tileType: TileType.LUNA_TRAIN_STATION, card: card.name};
    hub.tile = {tileType: TileType.LUNA_MINING_HUB};
    MoonExpansion.addRoadTile(player, road.id);
    expect(player.steel).eq(2);
  });

  it('getVictoryPoints', () => {
    // This space has room to surround it with roads.
    const space = moonData.moon.getSpaceOrThrow('m15');
    space.tile = {tileType: TileType.LUNA_TRAIN_STATION, card: card.name};

    expect(card.getVictoryPoints(player)).eq(0);
    const adjacentSpaces = moonData.moon.getAdjacentSpaces(space);

    adjacentSpaces[0].tile = {tileType: TileType.MOON_ROAD};
    expect(card.getVictoryPoints(player)).eq(2);

    adjacentSpaces[1].tile = {tileType: TileType.MOON_ROAD};
    expect(card.getVictoryPoints(player)).eq(4);

    adjacentSpaces[2].tile = {tileType: TileType.MOON_ROAD};
    expect(card.getVictoryPoints(player)).eq(6);
  });
});

