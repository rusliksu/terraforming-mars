import {expect} from 'chai';
import {
  CustomBoardCodecError,
  decodeCustomBoard,
  encodeCustomBoard,
  validateCustomBoard,
} from '../../../src/common/boards/customBoardCodec';
import {blankCustomBoard, CustomBoardDefinition, customSpacePixel} from '../../../src/common/boards/CustomBoardDefinition';
import {base64urlToBytes} from '../../../src/common/utils/base64url';
import {SpaceBonus} from '../../../src/common/boards/SpaceBonus';
import {SpaceType} from '../../../src/common/boards/SpaceType';
import {DEFAULT_GLOBAL_PARAMETERS, EPIC_OVAL_PARAMETERS} from '../../../src/common/GlobalParameterConfig';

describe('customBoardCodec', () => {
  it('round-trips a blank 9-row board', () => {
    const def = blankCustomBoard(9, 'Test Map');
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
    expect(decoded.spaces).to.have.length(61);
  });

  it('lays a blank board out as a regular hexagon, not a sheared arrow', () => {
    // A sheared grid (every row starting at x = 0) drifts row centres by half a hex per row:
    // 29, 78, 127, 176, 225, 176, ... Locally that reads as an arrow. A real hexagon keeps
    // every row centred on the same column.
    const def = blankCustomBoard(9, 'Centred');
    const maxY = 8;
    const rowCentres = new Map<number, Array<number>>();
    for (const space of def.spaces) {
      const {left} = customSpacePixel(space.x, space.y, maxY);
      const list = rowCentres.get(space.y) ?? [];
      list.push(left);
      rowCentres.set(space.y, list);
    }
    const centres = [...rowCentres.values()].map((lefts) => (Math.min(...lefts) + Math.max(...lefts)) / 2);
    expect(centres).to.have.length(9);
    expect(new Set(centres).size).eq(1, 'all rows share one vertical axis');
  });

  it('round-trips varied terrain, bonuses, volcanic and reserved', () => {
    const def = blankCustomBoard(9, 'Terrain');
    def.spaces[0].spaceType = SpaceType.OCEAN;
    def.spaces[1].spaceType = SpaceType.COVE;
    def.spaces[2].spaceType = SpaceType.RESTRICTED;
    def.spaces[3].spaceType = SpaceType.DEFLECTION_ZONE;
    def.spaces[4].volcanic = true;
    def.spaces[4].bonus = [SpaceBonus.PLANT, SpaceBonus.PLANT];
    def.spaces[5].reserved = true;
    def.spaces[6].bonus = [SpaceBonus.STEEL, SpaceBonus.TITANIUM, SpaceBonus.DRAW_CARD];

    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
  });

  it('round-trips a carved outline (void cells)', () => {
    const def = blankCustomBoard(9, 'Carved');
    // Drop the four corners of the hexagon.
    const drop = new Set([def.spaces[0].id, def.spaces[4].id, def.spaces[56].id, def.spaces[60].id]);
    def.spaces = def.spaces.filter((s) => !drop.has(s.id));
    // Ids are positional, so renumber to what the codec will produce.
    def.spaces.forEach((s, i) => (s.id = blankCustomBoard(9, '').spaces[i].id));

    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded.spaces).to.have.length(57);
    expect(decoded).to.deep.eq(def);
  });

  it('round-trips a non-standard row count', () => {
    const def = blankCustomBoard(13, 'Big');
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
    // 7+8+9+10+11+12+13+12+11+10+9+8+7
    expect(decoded.spaces).to.have.length(127);
  });

  it('round-trips fixed milestones and awards', () => {
    const def = blankCustomBoard(9, 'MA');
    def.milestones = ['Terraformer', 'Mayor', 'Gardener', 'Planner', 'Builder'];
    def.awards = ['Landlord', 'Scientist', 'Banker', 'Thermalist', 'Miner'];
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
  });

  it('round-trips custom global parameters', () => {
    const def: CustomBoardDefinition = blankCustomBoard(9, 'Params');
    def.globalParameters = {
      temperature: {min: -40, max: 20, step: 2, bonuses: [{value: 0, kind: 'ocean'}, {value: -10, kind: 'heatProduction', amount: 2}]},
      oxygen: {min: 0, max: 20, step: 1, bonuses: [{value: 12, kind: 'temperature'}, {value: 6, kind: 'card', amount: 1}]},
      venus: {min: 0, max: 30, step: 2, bonuses: [{value: 16, kind: 'tr', amount: 1}]},
      oceans: {max: 14},
      heatForTemperature: 6,
    };
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
  });

  it('round-trips the default global parameters', () => {
    const def = blankCustomBoard(9, 'Defaults');
    def.globalParameters = structuredClone(DEFAULT_GLOBAL_PARAMETERS);
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded.globalParameters).to.deep.eq(DEFAULT_GLOBAL_PARAMETERS);
  });

  it('preserves half steps and the independent ocean requirement multiplier', () => {
    const board = blankCustomBoard(19, 'Oval');
    board.globalParameters = EPIC_OVAL_PARAMETERS;
    const code = encodeCustomBoard(board);
    const decoded = decodeCustomBoard(code);
    expect(decoded).deep.eq(board);
    expect(encodeCustomBoard(decoded)).eq(code);
    expect(decoded.globalParameters?.oxygen.step).eq(0.5);
    expect(decoded.globalParameters?.oceans).deep.eq({max: 21, requirementMultiplier: 2});
    board.globalParameters = {...EPIC_OVAL_PARAMETERS, oceans: {max: 21}};
    expect(decodeCustomBoard(encodeCustomBoard(board)).globalParameters).deep.eq(board.globalParameters);
    board.globalParameters.oxygen = {...board.globalParameters.oxygen, step: 1.5};
    expect(decodeCustomBoard(encodeCustomBoard(board)).globalParameters?.oxygen.step).eq(1.5);
  });

  it('does not upgrade standard maps or implicitly double 21-ocean maps', () => {
    const board = blankCustomBoard(19, 'Oval');
    board.globalParameters = {...DEFAULT_GLOBAL_PARAMETERS, oceans: {max: 21}};
    const code = encodeCustomBoard(board);
    expect(base64urlToBytes(code.slice(4))[0]).eq(3);
    expect(decodeCustomBoard(code).globalParameters).deep.eq(board.globalParameters);
  });

  it('round-trips custom placement bonus costs', () => {
    const def = blankCustomBoard(9, 'Costs');
    def.placementBonusCosts = {ocean: 8, temperature: 1, colony: 12};
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded).to.deep.eq(def);
  });

  it('omits placement bonus costs when unset', () => {
    const def = blankCustomBoard(9, 'No costs');
    const decoded = decodeCustomBoard(encodeCustomBoard(def));
    expect(decoded.placementBonusCosts).is.undefined;
  });

  it('rejects a zero step before it can reach the game', () => {
    const board = blankCustomBoard(9, 'Invalid');
    board.globalParameters = {...DEFAULT_GLOBAL_PARAMETERS, oxygen: {...DEFAULT_GLOBAL_PARAMETERS.oxygen, step: 0}};
    const code = encodeCustomBoard(board);
    expect(() => decodeCustomBoard(code)).to.throw(CustomBoardCodecError, /step/);
  });

  it('rejects a bad prefix', () => {
    expect(() => decodeCustomBoard('NOPE12345')).to.throw(CustomBoardCodecError, /must start with TMB3/);
  });

  it('rejects invalid base64url characters', () => {
    expect(() => decodeCustomBoard('TMB3!!!!')).to.throw(CustomBoardCodecError);
  });

  it('rejects truncated data', () => {
    const code = encodeCustomBoard(blankCustomBoard(9, 'x'));
    expect(() => decodeCustomBoard(code.slice(0, 10))).to.throw(CustomBoardCodecError);
  });

  it('rejects an unknown milestone name', () => {
    const def = blankCustomBoard(9, 'x');
    (def.milestones as Array<string>) = ['Terraformer', 'Mayor', 'Gardener', 'Planner', 'Not A Milestone'];
    expect(() => decodeCustomBoard(encodeCustomBoard(def as CustomBoardDefinition))).to.throw(CustomBoardCodecError, /Unknown milestone/);
  });

  it('validate flags a board with no oceans', () => {
    const warnings = validateCustomBoard(blankCustomBoard(9, 'Dry'));
    expect(warnings.some((w) => w.includes('no ocean spaces'))).is.true;
  });
});
