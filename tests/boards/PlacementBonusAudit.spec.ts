import {expect} from 'chai';
import fs from 'node:fs';
import path from 'node:path';
import {testGame} from '../TestGame';
import {Game} from '../../src/server/Game';
import {IGame} from '../../src/server/IGame';
import {Board} from '../../src/server/boards/Board';
import {BoardName} from '../../src/common/boards/BoardName';
import {SpaceBonus} from '../../src/common/boards/SpaceBonus';
import {SpaceType} from '../../src/common/boards/SpaceType';
import {SpaceName} from '../../src/common/boards/SpaceName';
import {TileType} from '../../src/common/TileType';
import {MarsBoard} from '../../src/server/boards/MarsBoard';
import {VastitasBorealisFanBoard} from '../../src/server/boards/VastitasBorealisFanBoard';
import {PlaceOceanTile} from '../../src/server/deferredActions/PlaceOceanTile';
import {SelectSpace} from '../../src/server/inputs/SelectSpace';
import {SelectColony} from '../../src/server/inputs/SelectColony';
import {blankCustomBoard} from '../../src/common/boards/CustomBoardDefinition';
import {cast, toID} from '../../src/common/utils/utils';
import {runAllActions, setTemperature} from '../TestingUtils';

describe('Paid placement bonus audit', () => {
  describe('Ares placement costs', () => {
    it('does not let this placement ocean income pay Ares adjacency M€', () => {
      const [game, player] = testGame(2, {expansions: {ares: true}});
      const board = game.board;
      const space = board.getSpaces(SpaceType.LAND).find((candidate) =>
        candidate.tile === undefined && candidate.bonus.length === 0 &&
        board.getAdjacentSpaces(candidate).filter((adjacent) => adjacent.spaceType === SpaceType.OCEAN).length >= 2)!;
      expect(space).not.eq(undefined);

      for (const adjacent of board.getAdjacentSpaces(space).filter((adjacent) => adjacent.spaceType === SpaceType.OCEAN).slice(0, 2)) {
        adjacent.tile = {tileType: TileType.OCEAN};
      }
      const aresNeighbor = board.getAdjacentSpaces(space).find((adjacent) => adjacent.spaceType === SpaceType.LAND && adjacent.tile === undefined)!;
      aresNeighbor.adjacency = {bonus: [], cost: 3};
      player.megaCredits = 0;

      expect(board.canAfford(player, space)).is.false;
      expect(board.getAvailableSpacesOnLand(player).map(toID)).does.not.include(space.id);

      player.megaCredits = 3;
      expect(board.canAfford(player, space)).is.true;
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(4); // 3 - Ares 3 + ocean adjacency 4.
    });

    it('funds the temperature bonus from ocean income but still requires the Ares cost upfront', () => {
      const [game, player] = testGame(2, {boardName: BoardName.VASTITAS_BOREALIS_FAN, expansions: {ares: true}});
      const board = cast(game.board, VastitasBorealisFanBoard);
      const space = board.getSpaceOrThrow(SpaceName.VASTITAS_BOREALIS_NORTH_POLE);
      const adjacentOceans = board.getAdjacentSpaces(space).filter((adjacent) => adjacent.spaceType === SpaceType.OCEAN).slice(0, 2);
      for (const adjacent of adjacentOceans) {
        adjacent.tile = {tileType: TileType.OCEAN};
      }
      const neighbor = board.getAdjacentSpaces(space).find((adjacent) => adjacent.spaceType === SpaceType.LAND)!;
      neighbor.adjacency = {bonus: [], cost: 3};

      player.megaCredits = 2;
      expect(board.getAvailableSpacesOnLand(player).map(toID)).does.not.include(space.id);

      player.megaCredits = 3;
      expect(board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(0); // 3 - Ares 3 + ocean adjacency 4 - temperature 4.
      expect(game.getTemperature()).eq(-28);
    });
  });

  describe('custom board placement bonus costs', () => {
    function paidBoard(bonus: Array<SpaceBonus>) {
      const def = blankCustomBoard(5, 'Paid');
      const target = def.spaces.find((space) => space.x === 2 && space.y === 2)!;
      target.bonus = bonus;
      def.placementBonusCosts = {ocean: 2, temperature: 9, colony: 1};
      return {def, targetId: target.id};
    }

    it('charges the custom temperature cost even when temperature is maxed', () => {
      const {def, targetId} = paidBoard([SpaceBonus.TEMPERATURE]);
      const [game, player] = testGame(2, {boardName: BoardName.CUSTOM, customBoard: def});
      const space = game.board.getSpaceOrThrow(targetId);

      player.megaCredits = 8;
      expect(game.board.getAvailableSpacesOnLand(player).map(toID)).does.not.include(space.id);
      player.megaCredits = 9;
      expect(game.board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(0);
      expect(game.getTemperature()).eq(-28);

      const [maxedGame, maxedPlayer] = testGame(2, {boardName: BoardName.CUSTOM, customBoard: def});
      const maxedSpace = maxedGame.board.getSpaceOrThrow(targetId);
      setTemperature(maxedGame, maxedGame.max.temperature);
      maxedPlayer.megaCredits = 8;
      expect(maxedGame.board.getAvailableSpacesOnLand(maxedPlayer).map(toID)).does.not.include(maxedSpace.id);
      maxedPlayer.megaCredits = 9;
      expect(maxedGame.board.getAvailableSpacesOnLand(maxedPlayer).map(toID)).includes(maxedSpace.id);
      maxedGame.addTile(maxedPlayer, maxedSpace, {tileType: TileType.CITY});
      runAllActions(maxedGame);
      expect(maxedPlayer.megaCredits).eq(0);
      expect(maxedGame.getTemperature()).eq(maxedGame.max.temperature);
    });

    it('sums multiple paid placement bonuses in canAffordPlacementBonuses', () => {
      const def = blankCustomBoard(5, 'Sum');
      const target = def.spaces.find((space) => space.x === 2 && space.y === 2)!;
      target.bonus = [SpaceBonus.OCEAN, SpaceBonus.TEMPERATURE];
      def.placementBonusCosts = {ocean: 2, temperature: 9, colony: 1};
      const [game, player] = testGame(1, {boardName: BoardName.CUSTOM, customBoard: def});
      const space = game.board.getSpaceOrThrow(target.id);

      player.megaCredits = 10;
      expect(MarsBoard.canAffordPlacementBonuses(player, space)).is.false;
      player.megaCredits = 11;
      expect(MarsBoard.canAffordPlacementBonuses(player, space)).is.true;
    });

    it('falls back to the official temperature cost when the custom board sets no costs', () => {
      const def = blankCustomBoard(5, 'Defaults');
      const target = def.spaces.find((space) => space.x === 2 && space.y === 2)!;
      target.bonus = [SpaceBonus.TEMPERATURE];
      const [game, player] = testGame(2, {boardName: BoardName.CUSTOM, customBoard: def});
      const space = game.board.getSpaceOrThrow(target.id);

      player.megaCredits = 3;
      expect(game.board.getAvailableSpacesOnLand(player).map(toID)).does.not.include(space.id);
      player.megaCredits = 4;
      expect(game.board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(0);
      expect(game.getTemperature()).eq(-28);
    });

    it('funds a custom colony placement bonus from this placement\'s ocean adjacency at 0 M€', () => {
      const def = blankCustomBoard(5, 'Colony');
      const target = def.spaces.find((space) => space.x === 2 && space.y === 2)!;
      target.bonus = [SpaceBonus.COLONY];
      def.placementBonusCosts = {ocean: 2, temperature: 9, colony: 5};
      const [game, player] = testGame(2, {boardName: BoardName.CUSTOM, customBoard: def, expansions: {colonies: true}});
      const board = game.board;
      const space = board.getSpaceOrThrow(target.id);
      for (const adjacent of board.getAdjacentSpaces(space).slice(0, 3)) {
        adjacent.tile = {tileType: TileType.OCEAN};
      }
      player.megaCredits = 0;

      expect(board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(1); // 6 M€ adjacency - 5 M€ colony fee.
      expect(player.getWaitingFor()).instanceof(SelectColony);
    });

    it('preserves custom placement bonus costs through game deserialization', () => {
      const {def, targetId} = paidBoard([SpaceBonus.TEMPERATURE]);
      const [game, player] = testGame(2, {boardName: BoardName.CUSTOM, customBoard: def});
      const restored = Game.deserialize(game.serialize(), {simulation: true});
      const restoredPlayer = restored.getPlayerById(player.id);
      restoredPlayer.megaCredits = 8;
      expect(restored.board.getAvailableSpacesOnLand(restoredPlayer).map(toID)).does.not.include(targetId);
      restoredPlayer.megaCredits = 9;
      expect(restored.board.getAvailableSpacesOnLand(restoredPlayer).map(toID)).includes(targetId);
    });

    it('pays the custom ocean cost from adjacent oceans even when oceans are maxed', () => {
      const {def, targetId} = paidBoard([SpaceBonus.OCEAN]);
      const [game, player] = testGame(2, {
        boardName: BoardName.CUSTOM,
        customBoard: def,
        expansions: {colonies: true},
      });
      const board = game.board;
      const space = board.getSpaceOrThrow(targetId);
      for (const oceanSpace of board.spaces.filter((candidate) => candidate.id !== targetId).slice(0, 9)) {
        oceanSpace.tile = {tileType: TileType.OCEAN};
      }
      expect(game.canAddOcean()).is.false;
      player.megaCredits = 0;

      expect(board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      const expectedAdjacencyIncome = board.getAdjacentSpaces(space)
        .filter((adjacent) => adjacent.tile?.tileType === TileType.OCEAN).length * player.oceanBonus;
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);
      expect(player.megaCredits).eq(expectedAdjacencyIncome - def.placementBonusCosts!.ocean!);
    });
  });

  describe('live GydRo snapshot', () => {
    const snapshot = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/live-gydro-vastitas-fan.json'), 'utf8'));

    function applyLiveSnapshot(game: IGame): VastitasBorealisFanBoard {
      const board = cast(game.board, VastitasBorealisFanBoard);
      for (const boardSpace of board.spaces) {
        if (boardSpace.spaceType === SpaceType.COLONY) {
          continue;
        }
        boardSpace.spaceType = snapshot.spaceTypes[boardSpace.id] as SpaceType;
        boardSpace.tile = undefined;
      }
      for (const [id, tile] of Object.entries<string>(snapshot.occupiedOceanSpaces)) {
        const space = board.spaces.find((candidate) => candidate.id === id)!;
        space.tile = {tileType: tile === 'MOHOLE_AREA' ? TileType.MOHOLE_AREA : TileType.OCEAN};
      }
      return board;
    }

    it('places a free ocean at 0 M€ and credits ocean adjacency once', () => {
      const [game, player] = testGame(2, {boardName: BoardName.VASTITAS_BOREALIS_FAN});
      const board = applyLiveSnapshot(game);
      player.megaCredits = 0;

      const selectSpace = cast(new PlaceOceanTile(player).execute(), SelectSpace);
      expect(selectSpace.spaces.map(toID)).deep.eq(snapshot.emptyOceanSpaces);
      for (const space of selectSpace.spaces) {
        expect(board.megacreditsFromOceanPlacement(player, space)).eq(snapshot.oceanAdjacencyBonuses[toID(space)]);
      }

      const target = board.getSpaceOrThrow('20');
      expect(selectSpace.spaces).includes(target);
      selectSpace.cb(target);
      expect(target.tile?.tileType).eq(TileType.OCEAN);
      expect(player.megaCredits).eq(2); // One adjacent ocean = 2 M€, once.
    });

    it('funds the live temperature spot from live ocean adjacency at 0 M€', () => {
      const [game, player] = testGame(2, {boardName: BoardName.VASTITAS_BOREALIS_FAN});
      const board = applyLiveSnapshot(game);
      const space = board.getSpaceOrThrow(SpaceName.VASTITAS_BOREALIS_NORTH_POLE);
      space.tile = undefined; // Simulate the live spot before its tile was placed.
      player.megaCredits = 0;
      const expectedIncome = board.getAdjacentSpaces(space).filter(Board.isOceanSpace).length * player.oceanBonus;
      expect(expectedIncome).at.least(4);

      expect(board.getAvailableSpacesOnLand(player).map(toID)).includes(space.id);
      game.addTile(player, space, {tileType: TileType.CITY});
      runAllActions(game);

      expect(game.getTemperature()).eq(-28);
      expect(player.megaCredits).eq(expectedIncome - 4);
    });
  });
});
