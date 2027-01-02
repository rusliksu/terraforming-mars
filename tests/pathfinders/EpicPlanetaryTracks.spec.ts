import {expect} from 'chai';
import {Tag} from '@/common/cards/Tag';
import {TileType} from '@/common/TileType';
import {Game} from '@/server/Game';
import {Luna} from '@/server/colonies/Luna';
import {MoonExpansion} from '@/server/moon/MoonExpansion';
import {VenusPhase2Expansion} from '@/server/venusPhase2/VenusPhase2Expansion';
import {SelectSpace} from '@/server/inputs/SelectSpace';
import {SelectColony} from '@/server/inputs/SelectColony';
import {OrOptions} from '@/server/inputs/OrOptions';
import {createPathfindersModel} from '@/server/models/PathfindersModel';
import {PathfindersExpansion} from '@/server/pathfinders/PathfindersExpansion';
import {testGame} from '../TestGame';
import {fakeCard, runAllActions} from '../TestingUtils';

const epicOptions = {planetaryTracks: true};

describe('EPIC planetary tracks', () => {
  it('creates four tracks independently of the card deck and reloads them', () => {
    const [game, player] = testGame(2, {epicOptions});
    expect(game.pathfindersData).to.include({earth: -1, moon: 0, venus: 0, mars: 0, jovian: 0});
    player.onCardPlayed(fakeCard({tags: [Tag.MARS, Tag.MARS]}));
    runAllActions(game);
    const saved = Game.deserialize(JSON.parse(JSON.stringify(game.serialize())), {simulation: true});
    expect(saved.pathfindersData?.mars).eq(1);
    expect(saved.gameOptions.epicOptions?.planetaryTracks).is.true;
  });

  it('keeps ordinary Pathfinders when off, including its Earth track and everyone rewards', () => {
    const [game, player, other] = testGame(2, {expansions: {pathfinders: true}, epicOptions: {planetaryTracks: false}});
    game.pathfindersData!.earth = 2;
    player.onCardPlayed(fakeCard({tags: [Tag.MARS, Tag.EARTH]}));
    runAllActions(game);
    expect(game.pathfindersData).to.include({earth: 3, mars: 1});
    expect([player.plants, other.plants]).deep.eq([2, 1]);
  });

  it('offers only tied lowest tracks for Earth and allows declining', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {pathfinders: true, moon: true, venus: true}});
    Object.assign(game.pathfindersData!, {moon: 3, venus: 1, mars: 1, jovian: 2});
    player.onCardPlayed(fakeCard({tags: [Tag.EARTH]}));
    runAllActions(game);
    const choice = player.getWaitingFor() as OrOptions;
    expect(choice.options.map((o) => o.title)).deep.eq(['Venus', 'Mars', 'Skip']);
    player.process({type: 'or', index: 2, response: {type: 'option'}});
    expect(game.pathfindersData).to.include({moon: 3, venus: 1, mars: 1, jovian: 2});
  });

  it('combines a delayed special tile and tags into a single mandatory choice', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {pathfinders: true}});
    player.onCardPlayed(fakeCard({tags: [Tag.JOVIAN]}));
    player.defer(() => {
      game.addTile(player, game.board.getAvailableSpacesOnLand(player)[0], {tileType: TileType.INDUSTRY_HEAT}, {placementBonuses: false});
      return undefined;
    });
    runAllActions(game);
    const choice = player.getWaitingFor() as OrOptions;
    expect(choice.options.map((o) => o.title)).deep.eq(['Mars', 'Jovian']);
    player.process({type: 'or', index: 1, response: {type: 'option'}});
    expect(game.pathfindersData).to.include({mars: 0, jovian: 1});
    expect(player.getVictoryPoints().planetaryTracks).eq(4);
  });

  it('gives the top reward to the mover and the bottom to all tied contributors', () => {
    const [game, player, other, third] = testGame(3, {epicOptions, expansions: {pathfinders: true}});
    player.tagsForTest = {mars: 1};
    other.tagsForTest = {mars: 2};
    third.tagsForTest = {mars: 2};
    game.pathfindersData!.mars = 5;
    player.onCardPlayed(fakeCard({tags: [Tag.MARS]}));
    runAllActions(game);
    expect(player.production.steel).eq(1);
    expect([player.steel, other.steel, third.steel]).deep.eq([0, 1, 1]);
    expect([player, other, third].map((p) => p.getVictoryPoints().planetaryTracks)).deep.eq([0, 4, 4]);
    expect(createPathfindersModel(game)?.epicLeaders?.mars).deep.eq([other.color, third.color]);
  });

  it('counts lunar and Venus tiles, colonies and only special Mars tiles', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {moon: true, venus: true, venusPhase2: true, colonies: true}});
    game.addTile(player, game.board.getAvailableSpacesOnLand(player)[0], {tileType: TileType.CITY}, {placementBonuses: false});
    runAllActions(game);
    MoonExpansion.addTile(player, 'm03', {tileType: TileType.MOON_ROAD});
    runAllActions(game);
    const space = game.venusPhase2Data!.venusSurface.getAvailableSpacesForLand(player)[0];
    VenusPhase2Expansion.addFloaterArrayTile(player, space.id);
    runAllActions(game);
    game.colonies = [new Luna()];
    game.colonies[0].addColony(player);
    runAllActions(game);
    expect(game.pathfindersData).to.include({moon: 1, venus: 1, mars: 0, jovian: 1});
    expect(player.getVictoryPoints().planetaryTracks).eq(12);
  });

  it('resolves a Venus reward placement without creating another planetary step', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {venus: true, venusPhase2: true}});
    game.pathfindersData!.venus = 15;
    player.onCardPlayed(fakeCard({tags: [Tag.VENUS]}));
    runAllActions(game);
    const placement = player.getWaitingFor() as SelectSpace;
    const space = placement.spaces[0];
    player.process({type: 'space', spaceId: space.id});
    expect(space.tile?.tileType).eq(TileType.VENUS_FLOATER_ARRAY);
    expect(game.getVenusScaleLevel()).eq(2);
    expect(game.pathfindersData!.venus).eq(16);
    player.onCardPlayed(fakeCard({tags: [Tag.VENUS]}));
    runAllActions(game);
    expect(game.pathfindersData!.venus).eq(17);
  });

  it('distinguishes the free trade on Jovian 6 from the colony on 22', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {colonies: true}});
    game.pathfindersData!.jovian = 5;
    game.colonies = [new Luna()];
    PathfindersExpansion.raiseTrack(Tag.JOVIAN, player);
    runAllActions(game);
    expect(player.getWaitingFor()?.title).eq('Select colony tile to trade with for free');
    player.process({type: 'colony', colonyName: game.colonies[0].name});
    expect(game.colonies[0].visitors).to.include(player.id);
    expect(game.colonies[0].colonies).to.be.empty;
    game.pathfindersData!.jovian = 21;
    PathfindersExpansion.raiseTrack(Tag.JOVIAN, player);
    runAllActions(game);
    const build = player.getWaitingFor() as SelectColony;
    const colony = build.colonies[0];
    player.process({type: 'colony', colonyName: colony.name});
    expect(colony.colonies).to.include(player.id);
    expect(game.pathfindersData!.jovian).eq(22);
  });

  it('stops at 23 and never awards leadership for zero contributions', () => {
    const [game, player] = testGame(2, {epicOptions, expansions: {pathfinders: true}});
    game.pathfindersData!.mars = 22;
    PathfindersExpansion.raiseTrack(Tag.MARS, player, 3);
    runAllActions(game);
    expect(game.pathfindersData!.mars).eq(23);
    expect(player.getVictoryPoints().planetaryTracks).eq(0);
  });
});
