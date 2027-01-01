import {expect} from 'chai';
import {DEFAULT_GLOBAL_PARAMETERS, EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {epicParameters, parseEpicOptions} from '@/common/game/EpicOptions';
import {decodeCustomBoard} from '@/common/boards/customBoardCodec';
import {EPIC_OVAL_CODE} from '@/client/components/create/epicOvalBoard';

describe('EPIC modules', () => {
  const board = decodeCustomBoard(EPIC_OVAL_CODE);
  it('allows the oval without any track change and tracks without the oval', () => {
    expect(board.spaces).has.length(167);
    expect(epicParameters(board)).is.undefined;
    expect(epicParameters(undefined, {temperature: true})).deep.eq({...DEFAULT_GLOBAL_PARAMETERS, temperature: EPIC_OVAL_PARAMETERS.temperature});
    expect(epicParameters(undefined, {oxygen: true})).deep.eq({...DEFAULT_GLOBAL_PARAMETERS, oxygen: EPIC_OVAL_PARAMETERS.oxygen});
    expect(epicParameters(board, {oceans: true})?.oceans).deep.eq({max: 21});
    expect(epicParameters(undefined, {oceanRequirements: true})?.oceans).deep.eq({max: 9, requirementMultiplier: 2});
    expect(() => epicParameters(undefined, {oceans: true})).to.throw('21 ocean spaces');
  });

  it('preserves imported tracks until individually overridden', () => {
    const legacy = {...board, globalParameters: EPIC_OVAL_PARAMETERS};
    expect(epicParameters(legacy, {partyDraft: false})).eq(EPIC_OVAL_PARAMETERS);
    expect(epicParameters(legacy, {oceans: false, temperature: false})).deep.eq({
      ...EPIC_OVAL_PARAMETERS, temperature: DEFAULT_GLOBAL_PARAMETERS.temperature, oceans: {max: 9, requirementMultiplier: 2},
    });
    for (const invalid of [false, null, [], {temperature: 2}, {unknown: true}]) {
      expect(() => parseEpicOptions(invalid)).to.throw('Invalid EPIC options');
    }
  });
});
