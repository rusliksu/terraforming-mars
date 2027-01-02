import {expect} from 'chai';
import {CardName} from '../../src/common/cards/CardName';
import {BoardName} from '../../src/common/boards/BoardName';
import {SpaceName} from '../../src/common/boards/SpaceName';
import {SpaceBonus} from '../../src/common/boards/SpaceBonus';
import {TileType} from '../../src/common/TileType';
import {cast} from '../../src/common/utils/utils';
import {AresHazards} from '../../src/server/ares/AresHazards';
import {EcologicalSurvey} from '../../src/server/cards/ares/EcologicalSurvey';
import {GeologicalSurvey} from '../../src/server/cards/ares/GeologicalSurvey';
import {SolarFarm} from '../../src/server/cards/ares/SolarFarm';
import {CuriosityII} from '../../src/server/cards/community/CuriosityII';
import {MiningGuild} from '../../src/server/cards/corporation/MiningGuild';
import {BoomTown} from '../../src/server/cards/promo/BoomTown';
import {GroundwaterMohole} from '../../src/server/cards/community/GroundwaterMohole';
import {MiningGuildRebalanced} from '../../src/server/cards/rebalanced/MiningGuildRebalanced';
import {IGame} from '../../src/server/IGame';
import {Space} from '../../src/server/boards/Space';
import {SelectSpace} from '../../src/server/inputs/SelectSpace';
import {OrOptions} from '../../src/server/inputs/OrOptions';
import {EmptyBoard} from '../testing/EmptyBoard';
import {TestPlayer} from '../TestPlayer';
import {testGame} from '../TestGame';
import {runAllActions} from '../TestingUtils';

describe('Ares cross-card bonuses', () => {
  let game: IGame;
  let player: TestPlayer;
  let otherPlayer: TestPlayer;

  beforeEach(() => {
    [game, player, otherPlayer] = testGame(2, {expansions: {ares: true}, aresHazards: false});
    game.board = EmptyBoard.newInstance();
  });

  function coverHazardWithCity(space: Space, megaCredits = 8) {
    player.megaCredits = megaCredits;
    game.addTile(player, space, {tileType: TileType.CITY});
    runAllActions(game);
  }

  it('Geological Survey ignores printed resources hidden by a hazard', () => {
    player.playedCards.push(new GeologicalSurvey());
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.STEEL, SpaceBonus.TITANIUM, SpaceBonus.HEAT];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.steel = 0;
    player.titanium = 0;
    player.heat = 0;

    coverHazardWithCity(space);

    expect(player.steel).eq(0);
    expect(player.titanium).eq(0);
    expect(player.heat).eq(0);
  });

  it('Ecological Survey ignores a printed plant hidden by a hazard', () => {
    player.playedCards.push(new EcologicalSurvey());
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.PLANT];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.plants = 0;

    coverHazardWithCity(space);

    expect(player.plants).eq(0);
  });

  it('Solar Farm ignores printed plants hidden by a hazard', () => {
    const card = new SolarFarm();
    player.playedCards.push(card);
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.PLANT];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.megaCredits = 8;
    player.production.energy = 0;

    cast(card.play(player), undefined);
    runAllActions(game);
    cast(player.popWaitingFor(), SelectSpace).cb(space);
    runAllActions(game);

    expect(player.production.energy).eq(0);
  });

  it('Mining Guild ignores printed metal hidden by a hazard', () => {
    player.playedCards.push(new MiningGuild());
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.STEEL, SpaceBonus.TITANIUM];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.production.steel = 0;

    coverHazardWithCity(space);

    expect(player.production.steel).eq(0);
  });

  it('Mining Guild still counts adjacency metal when a hazard is covered', () => {
    player.playedCards.push(new MiningGuild());
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [];
    const neighbor = game.board.getAdjacentSpaces(space)[0];
    game.simpleAddTile(otherPlayer, neighbor, {tileType: TileType.METALLIC_ASTEROID});
    neighbor.adjacency = {bonus: [SpaceBonus.TITANIUM]};
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.production.steel = 0;

    coverHazardWithCity(space);

    expect(player.production.steel).eq(1);
  });

  it('Mining Guild ignores adjacency metal when Survey Mission only claims a space', () => {
    const card = new MiningGuild();
    player.playedCards.push(card);
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [];
    const neighbor = game.board.getAdjacentSpaces(space)[0];
    game.simpleAddTile(otherPlayer, neighbor, {tileType: TileType.METALLIC_ASTEROID});
    neighbor.adjacency = {bonus: [SpaceBonus.STEEL]};
    player.production.steel = 0;

    card.onPlacementBonusClaimed(player, space);
    runAllActions(game);

    expect(player.production.steel).eq(0);
  });

  for (const run of [
    {rotated: false, metal: 'steel'},
    {rotated: true, metal: 'titanium'},
  ] as const) {
    it(`Mining Guild counts the ${run.metal} granted by Crashlanding`, () => {
      player.playedCards.push(new MiningGuild());
      const crashlanding = game.board.getAvailableSpacesOnLand(player)[0];
      game.simpleAddTile(otherPlayer, crashlanding, {tileType: TileType.CRASHLANDING, card: CardName.CRASHLANDING});
      crashlanding.tile!.rotated = run.rotated;
      crashlanding.adjacency = {bonus: ['callback']};
      const space = game.board.getAdjacentSpaces(crashlanding)[0];
      player.production.steel = 0;

      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);

      expect(player.production.steel).eq(1);
    });
  }

  for (const run of [
    {rotated: false, metal: 'steel'},
    {rotated: true, metal: 'titanium'},
  ] as const) {
    it(`Geological Survey counts the ${run.metal} granted by Crashlanding`, () => {
      player.playedCards.push(new GeologicalSurvey());
      const crashlanding = game.board.getAvailableSpacesOnLand(player)[0];
      game.simpleAddTile(otherPlayer, crashlanding, {tileType: TileType.CRASHLANDING, card: CardName.CRASHLANDING});
      crashlanding.tile!.rotated = run.rotated;
      crashlanding.adjacency = {bonus: ['callback']};
      const space = game.board.getAdjacentSpaces(crashlanding)[0];
      player.steel = 0;
      player.titanium = 0;

      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);

      if (run.metal === 'steel') {
        expect(player.steel).eq(2);
        expect(player.titanium).eq(0);
      } else {
        expect(player.steel).eq(0);
        expect(player.titanium).eq(2);
      }
    });
  }

  it('Rebalanced Mining Guild counts adjacency metal', () => {
    const card = new MiningGuildRebalanced();
    player.playedCards.push(card);
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [];
    const neighbor = game.board.getAdjacentSpaces(space)[0];
    game.simpleAddTile(otherPlayer, neighbor, {tileType: TileType.METALLIC_ASTEROID});
    neighbor.adjacency = {bonus: [SpaceBonus.TITANIUM]};
    player.production.steel = 0;
    player.production.titanium = 0;

    game.addTile(player, space, {tileType: TileType.CITY});
    runAllActions(game);

    expect(player.production.steel).eq(0);
    expect(player.production.titanium).eq(1);
  });

  it('Rebalanced Mining Guild chooses one metal when adjacency grants both', () => {
    const card = new MiningGuildRebalanced();
    player.playedCards.push(card);
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [];
    const [steelNeighbor, titaniumNeighbor] = game.board.getAdjacentSpaces(space);
    game.simpleAddTile(otherPlayer, steelNeighbor, {tileType: TileType.METALLIC_ASTEROID});
    steelNeighbor.adjacency = {bonus: [SpaceBonus.STEEL]};
    game.simpleAddTile(otherPlayer, titaniumNeighbor, {tileType: TileType.METALLIC_ASTEROID});
    titaniumNeighbor.adjacency = {bonus: [SpaceBonus.TITANIUM]};
    player.production.steel = 0;
    player.production.titanium = 0;

    game.addTile(player, space, {tileType: TileType.CITY});
    runAllActions(game);

    const choice = cast(player.popWaitingFor(), OrOptions);
    expect(choice.options).has.length(2);
    choice.options[1].cb();
    runAllActions(game);
    expect(player.production.steel).eq(0);
    expect(player.production.titanium).eq(1);
  });

  it('Rebalanced Mining Guild ignores printed metal hidden by a hazard', () => {
    const card = new MiningGuildRebalanced();
    player.playedCards.push(card);
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.STEEL];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.production.steel = 0;
    player.production.titanium = 0;

    coverHazardWithCity(space);

    expect(player.production.steel).eq(0);
    expect(player.production.titanium).eq(0);
  });

  it('Boom Town cannot use a metal bonus hidden by a hazard', () => {
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.STEEL];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.megaCredits = 8;

    expect(new BoomTown().bespokeCanPlay(player)).is.false;
  });

  it('Groundwater Mohole cannot use a steel bonus hidden by a hazard', () => {
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [SpaceBonus.STEEL];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.megaCredits = 8;

    expect(new GroundwaterMohole().bespokeCanPlay(player)).is.false;
  });

  it('Hellas south pole ocean can be upgraded without repaying the ocean cost', () => {
    [game, player] = testGame(2, {boardName: BoardName.HELLAS, expansions: {ares: true}, aresHazards: false});
    const space = game.board.getSpaceOrThrow(SpaceName.HELLAS_OCEAN_TILE);
    game.addOcean(player, space);
    player.megaCredits = 0;

    expect(game.board.getAvailableSpacesForType(player, 'upgradeable-ocean')).includes(space);
  });

  it('a hazard hiding the Vastitas temperature bonus does not add its cost', () => {
    [game, player] = testGame(2, {boardName: BoardName.VASTITAS_BOREALIS, expansions: {ares: true}, aresHazards: false});
    const space = game.board.spaces.find((space) => space.bonus.includes(SpaceBonus.TEMPERATURE))!;
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.megaCredits = 8;

    expect(game.board.getAvailableSpacesForCity(player)).includes(space);
  });

  it('a hazard hiding the Terra Cimmeria colony bonus does not require a colony', () => {
    [game, player] = testGame(2, {
      boardName: BoardName.TERRA_CIMMERIA,
      expansions: {ares: true, colonies: true},
      aresHazards: false,
    });
    const space = game.board.spaces.find((space) => space.bonus.includes(SpaceBonus.COLONY))!;
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    player.megaCredits = 8;

    expect(game.board.getAvailableSpacesOnLand(player)).includes(space);
  });

  it('Curiosity II offers a draw when covering a hazard', () => {
    player.playedCards.push(new CuriosityII());
    const space = game.board.getAvailableSpacesOnLand(player)[0];
    space.bonus = [];
    AresHazards.putHazardAt(game, space, TileType.EROSION_MILD);
    coverHazardWithCity(space, 10);

    expect(player.popWaitingFor()).instanceof(OrOptions);
  });
});
