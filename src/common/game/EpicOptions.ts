import {BoardName} from '../boards/BoardName';
import {getGlobalParameterMaximums} from '../boards/GlobalParameterMaximums';
import type {CustomBoardDefinition} from '../boards/CustomBoardDefinition';
import {SpaceType} from '../boards/SpaceType';
import {DEFAULT_GLOBAL_PARAMETERS, EPIC_OVAL_PARAMETERS, GlobalParametersConfig} from '../GlobalParameterConfig';

export const EPIC_TRACKS = ['temperature', 'oxygen', 'oceans', 'oceanRequirements'] as const;
export const EPIC_PARLIAMENT_RULES = ['partyDraft', 'openingBids', 'partyAgendas', 'seatRewards', 'neutralDelegate', 'emergingInfluence'] as const;
const RULES = [...EPIC_TRACKS, ...EPIC_PARLIAMENT_RULES, 'chairmanRewards', 'planetaryTracks'] as const;
export type EpicRule = typeof RULES[number];
/** Missing switches inherit the board tracks and the original full 6 + 6 rules. */
export type EpicOptions = Partial<Record<EpicRule, boolean>>;

export function parseEpicOptions(value: unknown): EpicOptions | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value) ||
      Object.entries(value).some(([key, enabled]) => !RULES.some((rule) => rule === key) || typeof enabled !== 'boolean')) {
    throw new Error('Invalid EPIC options.');
  }
  return {...value};
}

export function supportsEpicOceans(board?: CustomBoardDefinition): boolean {
  return board !== undefined && board.spaces.filter((s) => s.spaceType === SpaceType.OCEAN || s.spaceType === SpaceType.COVE).length >= EPIC_OVAL_PARAMETERS.oceans.max;
}

export function epicParameters(board?: CustomBoardDefinition, options?: EpicOptions, name?: BoardName): GlobalParametersConfig | undefined {
  if (!options || !EPIC_TRACKS.some((key) => options[key] !== undefined)) {
    return board?.globalParameters;
  }
  if (options.oceans && !supportsEpicOceans(board)) {
    throw new Error('The EPIC ocean track requires a map with at least 21 ocean spaces.');
  }
  const printed = DEFAULT_GLOBAL_PARAMETERS;
  const max = getGlobalParameterMaximums(name ?? BoardName.THARSIS);
  const base = board?.globalParameters ?? {
    ...printed,
    temperature: {...printed.temperature, max: max.temperature},
    oxygen: {...printed.oxygen, max: max.oxygen},
    oceans: {max: max.oceans, requirementMultiplier: undefined},
    venus: {...printed.venus, max: max.venus},
  };
  const track = (key: 'temperature' | 'oxygen' | 'oceans') => {
    return options[key] ? EPIC_OVAL_PARAMETERS : options[key] === false && board ? printed : base;
  };
  const double = options.oceanRequirements ?? base.oceans.requirementMultiplier === 2;
  const result = {
    ...base,
    temperature: track('temperature').temperature,
    oxygen: track('oxygen').oxygen,
    oceans: {max: track('oceans').oceans.max, ...(double ? {requirementMultiplier: 2 as const} : {})},
  };
  return !board?.globalParameters && !EPIC_TRACKS.some((key) => options[key]) ? undefined : result;
}
