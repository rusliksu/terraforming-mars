import {expect} from 'chai';
import {EPIC_OVAL_CODE, LEGACY_EPIC_OVAL_CODE} from '@/client/components/create/epicOvalBoard';
import {decodeCustomBoard} from '@/common/boards/customBoardCodec';
import {CustomBoard} from '../../src/server/boards/CustomBoard';
import {Board} from '../../src/server/boards/Board';
import {BoardName} from '../../src/common/boards/BoardName';
import {SpaceType} from '../../src/common/boards/SpaceType';
import {SpaceBonus} from '../../src/common/boards/SpaceBonus';
import {DEFAULT_GAME_OPTIONS, GameOptions} from '../../src/server/game/GameOptions';
import {SeededRandom} from '../../src/common/utils/Random';
import {blankCustomBoard, CustomBoardDefinition} from '../../src/common/boards/CustomBoardDefinition';
import {TestPlayer} from '../TestPlayer';

function optionsFor(def: CustomBoardDefinition): GameOptions {
  return {...DEFAULT_GAME_OPTIONS, boardName: BoardName.CUSTOM, customBoard: def};
}

function build(def: CustomBoardDefinition): CustomBoard {
  return CustomBoard.newInstance(optionsFor(def), new SeededRandom(0));
}

describe('CustomBoard', () => {
  it('uses the EPIC TTS borders, printed costs and placement bonuses', () => {
    const def = decodeCustomBoard(EPIC_OVAL_CODE);
    const board = build(def);
    const numbered = (type: SpaceType) => board.spaces.filter((s) => s.spaceType === type).map((s) => Number(s.id) - 99);
    expect(numbered(SpaceType.OCEAN)).deep.eq([
      1, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 29, 30, 31, 35, 36, 37, 38, 39, 40, 46, 53, 54, 57, 70, 123, 135, 139, 140,
    ]);
    expect(numbered(SpaceType.COVE)).deep.eq([
      25, 32, 33, 34, 45, 47, 48, 49, 52, 55, 56, 63, 64, 65, 71, 72, 73, 74, 75, 82, 83, 92, 93, 100, 124, 134, 141,
    ]);
    expect(board.volcanicSpaceIds).deep.eq(['140', '154', '155', '158', '159', '172', '177', '195']);
    expect(board.getSpaceOrThrow('100').bonus).deep.eq([SpaceBonus.TITANIUM, SpaceBonus.DRAW_CARD]);
    expect(board.getSpaceOrThrow('158').bonus).deep.eq(Array(3).fill(SpaceBonus.DRAW_CARD));
    expect(board.getSpaceOrThrow('160').bonus).deep.eq(Array(5).fill(SpaceBonus.MEGACREDITS));
    expect(board.getSpaceOrThrow('163').bonus).deep.eq([SpaceBonus.DATA, SpaceBonus.DRAW_CARD, SpaceBonus.DATA]);
    expect(board.getSpaceOrThrow('182').bonus).deep.eq([SpaceBonus.SCIENCE, SpaceBonus.DRAW_CARD]);
    expect(board.getSpaceOrThrow('266').bonus).deep.eq([SpaceBonus.DATA, SpaceBonus.TITANIUM]);
    expect(board.spaceCosts(board.getSpaceOrThrow('104'))).deep.include({megacredits: 3, tr: {temperature: 1}});
    expect(board.spaceCosts(board.getSpaceOrThrow('261'))).deep.include({megacredits: 5, tr: {oceans: 1}});
    const mixed = board.getSpaceOrThrow('124');
    expect(board.getSpaces(SpaceType.OCEAN)).to.include(mixed);
    expect(board.getNonReservedLandSpaces()).to.include(mixed);
  });

  it('reserves Noctis on EPIC TTS after reload and leaves other custom boards alone', () => {
    const def = decodeCustomBoard(EPIC_OVAL_CODE);
    const board = build(def);
    const restored = new CustomBoard(Board.deserialize(board.serialize(), []).spaces, def.rows, def.placementBonusCosts);
    for (const map of [board, restored]) {
      expect(map.noctisCitySpaceId).eq('178');
      expect(map.canPlaceTile(map.getSpaceOrThrow('178'))).is.false;
      expect(map.getSpaceOrThrow('178').bonus).deep.eq([SpaceBonus.PLANT, SpaceBonus.PLANT]);
      expect(map.A9['178']).eq('79');
    }
    def.spaces[0].bonus = [];
    expect(build(def).noctisCitySpaceId).is.undefined;
    expect(build(decodeCustomBoard(LEGACY_EPIC_OVAL_CODE)).noctisCitySpaceId).is.undefined;
  });

  it('builds the standard-size hexagon with colony spaces', () => {
    const board = build(blankCustomBoard(9, 'Test'));
    // 61 mars + Ganymede + Phobos
    expect(board.spaces).to.have.length(63);
    expect(board.getSpaceOrThrow('c01').spaceType).eq(SpaceType.COLONY);
    expect(board.getSpaceOrThrow('100').spaceType).eq(SpaceType.LAND);
  });

  it('computes hex adjacency for a small (5-row) board', () => {
    const board = build(blankCustomBoard(5, 'Small'));
    // 3 + 4 + 5 + 4 + 3 = 19 spaces
    const marsSpaces = board.spaces.filter((s) => s.spaceType !== SpaceType.COLONY);
    expect(marsSpaces).to.have.length(19);

    const center = marsSpaces.find((s) => s.x === 2 && s.y === 2)!;
    expect(board.getAdjacentSpaces(center)).to.have.length(6);

    const corner = marsSpaces.find((s) => s.y === 0 && s.x === 2)!;
    expect(board.getAdjacentSpaces(corner).length).to.be.lessThan(6);
  });

  it('getEdges is the perimeter (spaces with fewer than 6 neighbours)', () => {
    const board = build(blankCustomBoard(7, 'Edges'));
    const edges = new Set(board.getEdges().map((s) => s.id));
    for (const space of board.spaces) {
      if (space.spaceType === SpaceType.COLONY) {
        continue;
      }
      const isEdge = board.getAdjacentSpaces(space).length < 6;
      expect(edges.has(space.id)).to.eq(isEdge, `space ${space.id} at ${space.x},${space.y}`);
    }
  });

  it('treats deflection zones as land', () => {
    const def = blankCustomBoard(9, 'Deflection');
    def.spaces[10].spaceType = SpaceType.DEFLECTION_ZONE;
    const board = build(def);
    expect(board.getSpaces(SpaceType.LAND).some((s) => s.id === def.spaces[10].id)).is.true;
  });

  it('treats coves as both land and ocean', () => {
    const def = blankCustomBoard(9, 'Coves');
    def.spaces[12].spaceType = SpaceType.COVE;
    const board = build(def);
    const coveId = def.spaces[12].id;
    expect(board.getSpaces(SpaceType.LAND).some((s) => s.id === coveId)).is.true;
    expect(board.getSpaces(SpaceType.OCEAN).some((s) => s.id === coveId)).is.true;

    const player = TestPlayer.BLUE.newPlayer();
    (player as any).game = {gameOptions: DEFAULT_GAME_OPTIONS, nomadSpace: undefined};
    expect(board.getAvailableSpacesForOcean(player).some((s) => s.id === coveId)).is.true;
  });

  it('excludes reserved spaces from placement', () => {
    const def = blankCustomBoard(9, 'Reserved');
    def.spaces[20].reserved = true;
    const board = build(def);
    const reserved = board.getSpaceOrThrow(def.spaces[20].id);
    expect(board.canPlaceTile(reserved)).is.false;
    expect(board.getNonReservedLandSpaces().some((s) => s.id === reserved.id)).is.false;
  });

  it('keeps bonuses, volcanic and reserved through serialize/deserialize', () => {
    const def = blankCustomBoard(9, 'Roundtrip');
    def.spaces[0].spaceType = SpaceType.OCEAN;
    def.spaces[5].volcanic = true;
    def.spaces[5].bonus = [SpaceBonus.PLANT, SpaceBonus.STEEL];
    def.spaces[6].reserved = true;

    const original = build(def);
    const players = [TestPlayer.BLUE.newPlayer(), TestPlayer.RED.newPlayer()];
    const deserialized = Board.deserialize(original.serialize(), players).spaces;
    const restored = new CustomBoard(deserialized, def.rows);

    expect(restored.getSpaceOrThrow(def.spaces[0].id).spaceType).eq(SpaceType.OCEAN);
    expect(restored.getSpaceOrThrow(def.spaces[5].id).volcanic).is.true;
    expect(restored.getSpaceOrThrow(def.spaces[5].id).bonus).to.deep.eq([SpaceBonus.PLANT, SpaceBonus.STEEL]);
    expect(restored.canPlaceTile(restored.getSpaceOrThrow(def.spaces[6].id))).is.false;
    expect(restored.getEdges().map((s) => s.id)).to.deep.eq(original.getEdges().map((s) => s.id));
  });
});
