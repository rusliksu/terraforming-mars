import type {EpicOptions} from '@/common/game/EpicOptions';
import * as constants from '../../common/constants';
import {BoardName} from '../../common/boards/BoardName';
import {CardName} from '../../common/cards/CardName';
import {ColonyName} from '../../common/colonies/ColonyName';
import {GameId} from '../../common/Types';
import {RandomMAOptionType} from '../../common/ma/RandomMAOptionType';
import {AgendaStyle, canUseEpicParliament} from '@/common/turmoil/Types';
import {DEFAULT_EXPANSIONS, Expansion, Expansions} from '../../common/cards/GameModule';
import {AutomaOptions, EscapeVelocityOptions, ExperimentOptions} from '../../common/game/NewGameConfig';
import {CustomBoardDefinition} from '../../common/boards/CustomBoardDefinition';
import {SimpleCustomBoardDefinition} from '../../common/boards/SimpleCustomBoardDefinition';
import {GlobalParametersConfig} from '../../common/GlobalParameterConfig';
import {CustomMA} from '../../common/ma/CustomMA';
import {ShowVP} from '../../common/game/ShowVP';
import {Difficulty} from '@/common/automa/AutomaTypes';

/** Flat expansion flags accepted from older save payloads, API requests and tests, mapped onto `expansions` at game creation. */
export type LegacyExpansionFlags = {
  corporateEra?: boolean;
  venusNextExtension?: boolean;
  coloniesExtension?: boolean;
  preludeExtension?: boolean;
  prelude2Expansion?: boolean;
  turmoilExtension?: boolean;
  promoCardsOption?: boolean;
  communityCardsOption?: boolean;
  aresExtension?: boolean;
  moonExpansion?: boolean;
  pathfindersExpansion?: boolean;
  ceoExtension?: boolean;
  starWarsExpansion?: boolean;
  underworldExpansion?: boolean;
  deltaProjectExpansion?: boolean;
  sillyficationExpansion?: boolean;
  betterMarsExpansion?: boolean;
  rebalancedExpansion?: boolean;
  customCardsExpansion?: boolean;
  conglomeratesExpansion?: boolean;
  corporateBettermentsExpansion?: boolean;
  idesOfMarsExpansion?: boolean;
  robAntillesExpansion?: boolean;
  morePartiesExpansion?: boolean;
  venusPhase2Expansion?: boolean;
  industriesExpansion?: boolean;
  highOrbitExpansion?: boolean;
  solarisExpansion?: boolean;
  assemblerExpansion?: boolean;
};

export type GameOptions = {
  /** Marks the expanded card pool; absent in pre-port saves. */
  fanmadeCardPool?: boolean;
  /** The resolved runtime board for this game. */
  boardName: BoardName;
  /** The original create-game board selection (the boards the request asked for), used by rematch setup. */
  boardSelection?: Array<BoardName>;
  /** The board layout when `boardName` is `BoardName.CUSTOM`. Persisted for the life of the game. */
  customBoard?: CustomBoardDefinition;
  /** A user-authored Moon surface layout. Absent means MoonBoard's own hard-coded default. */
  customMoonBoard?: SimpleCustomBoardDefinition;
  /** A user-authored Venus surface layout. Absent means VenusSurfaceBoard's own hard-coded default. */
  customVenusSurfaceBoard?: SimpleCustomBoardDefinition;
  /** Global-parameter track overrides (from a custom board). Absent means the official tracks. */
  globalParameters?: GlobalParametersConfig;
  clonedGamedId: GameId | undefined;

  // Configuration
  undoOption: boolean;
  undoStepOption: boolean;
  /** Analysis game (only with AI players): the log shows every AI decision for rating. */
  aiAnalysis: boolean;
  showTimers: boolean;
  fastModeOption: boolean;
  showVP: ShowVP;
  /** Deprecated boolean view of showVP; kept for the custom create-game UI and older saves. */
  showOtherPlayersVP?: boolean;
  privateHands: boolean;
  /** @deprecated Use `experiment.auth`. Legacy compatibility flag for older saves and clients. */
  requiresDiscordLogin?: boolean;
  noEloGame: boolean;
  turnBasedGame: boolean;

  // Expansion options
  aresHazards: boolean;
  aresExtremeVariant: boolean;
  epicOptions?: EpicOptions;
  politicalAgendasExtension: AgendaStyle;
  solarPhaseOption: boolean;
  removeNegativeGlobalEventsOption: boolean;
  /** Track limit frozen per game; older saves used 60. */
  venusPhase2Max?: 30 | 60;
  /** One team-index per player (same order as the player list), chosen at game creation. Undefined falls back by table order. */
  conglomeratesTeamAssignments: Array<number> | undefined;

  expansions: Expansions,

  // Variants
  draftVariant: boolean;
  initialDraftVariant: boolean;
  initialDraftOneWay: boolean;
  preludeDraftVariant: boolean;
  ceosDraftVariant: boolean;
  // corporationsDraft: boolean;
  startingCorporations: number;
  shuffleMapOption: boolean;
  randomMA: RandomMAOptionType;
  includeFanMA: boolean;
  modularMA: boolean;
  /** Solo victory by getting TR 63 by game end */
  soloTR: boolean;
  /** A 1 player game played against MarsBot */
  automa: AutomaOptions;
  customCorporationsList: ReadonlyArray<CardName>;
  bannedCards: ReadonlyArray<CardName>;
  includedCards: ReadonlyArray<CardName>;
  customColoniesList: ReadonlyArray<ColonyName>;
  /** Colonies removed from the draw pool. */
  bannedColonies: ReadonlyArray<ColonyName>;
  customPreludes: ReadonlyArray<CardName>;
  customCeos: ReadonlyArray<CardName>;
  /** Preselected milestones and awards, used instead of the board's. Only valid when randomMA is MANUAL. */
  customMA?: CustomMA;
  startingCeos: number;
  startingPreludes: number;
  /** Moon must be completed to end the game */
  requiresMoonTrackCompletion: boolean;
  /** Venus must be completed to end the game */
  requiresVenusTrackCompletion: boolean;
  /** Standard projects cost more MC and do not require steel or titanium */
  moonStandardProjectVariant: boolean;
  /** Standard projects can be paid for with steel or titanium at a 1MC loss per alloy */
  moonStandardProjectVariant1: boolean;
  altVenusBoard: boolean;
  escapeVelocity?: EscapeVelocityOptions;
  twoCorpsVariant: boolean;
  experiment?: ExperimentOptions;
} & LegacyExpansionFlags;


const LEGACY_EXPANSION_KEYS = {
  corporateEra: 'corpera',
  venusNextExtension: 'venus',
  coloniesExtension: 'colonies',
  preludeExtension: 'prelude',
  prelude2Expansion: 'prelude2',
  turmoilExtension: 'turmoil',
  promoCardsOption: 'promo',
  communityCardsOption: 'community',
  aresExtension: 'ares',
  moonExpansion: 'moon',
  pathfindersExpansion: 'pathfinders',
  ceoExtension: 'ceo',
  starWarsExpansion: 'starwars',
  underworldExpansion: 'underworld',
  deltaProjectExpansion: 'deltaProject',
  sillyficationExpansion: 'sillyfication',
  betterMarsExpansion: 'betterMars',
  rebalancedExpansion: 'rebalanced',
  customCardsExpansion: 'customCards',
  conglomeratesExpansion: 'conglomerates',
  corporateBettermentsExpansion: 'corporateBetterments',
  idesOfMarsExpansion: 'idesOfMars',
  robAntillesExpansion: 'robAntilles',
  morePartiesExpansion: 'moreParties',
  venusPhase2Expansion: 'venusPhase2',
  industriesExpansion: 'industries',
  highOrbitExpansion: 'highOrbit',
  solarisExpansion: 'solaris',
  assemblerExpansion: 'assembler',
} as const satisfies Record<keyof LegacyExpansionFlags, Expansion>;

/**
 * Applies legacy flat expansion flags to `expansions`.
 *
 * Older saves, API payloads and test fixtures still set the flat flags; an explicitly set flag
 * wins over the map so mixed callers cannot silently drift.
 */
export function normalizeExpansionFlags<T extends Partial<GameOptions>>(options: T): T {
  const expansions: Expansions = {...DEFAULT_EXPANSIONS, ...options.expansions};
  for (const [flat, module] of Object.entries(LEGACY_EXPANSION_KEYS) as Array<[keyof LegacyExpansionFlags, Expansion]>) {
    const value = options[flat];
    if (value !== undefined) {
      expansions[module] = value;
    }
  }
  (options as GameOptions).expansions = expansions;
  return options;
}

export function validateEpicParliament(options: GameOptions, playerCount: number): void {
  if (options.epicOptions?.chairmanRewards && !options.expansions.turmoil) {
    throw new Error('Chairman rewards require Turmoil.');
  }
  if (options.politicalAgendasExtension === 'Epic' && !canUseEpicParliament(options.expansions, playerCount)) {
    throw new Error('EPIC parliament requires Turmoil, More Parties, the Moon and 2–6 players.');
  }
}

export const DEFAULT_GAME_OPTIONS: GameOptions = {
  altVenusBoard: false,
  aresHazards: true,
  aresExtremeVariant: false,
  boardName: BoardName.THARSIS,
  customBoard: undefined,
  customMoonBoard: undefined,
  customVenusSurfaceBoard: undefined,
  globalParameters: undefined,
  bannedCards: [],
  bannedColonies: [],
  includedCards: [],
  clonedGamedId: undefined,
  customCeos: [],
  customColoniesList: [],
  customCorporationsList: [],
  customMA: undefined,
  customPreludes: [],
  draftVariant: false,
  escapeVelocity: undefined,
  expansions: {...DEFAULT_EXPANSIONS},
  fastModeOption: false,
  includeFanMA: false,
  initialDraftVariant: false,
  initialDraftOneWay: false,
  modularMA: false,
  noEloGame: false,
  turnBasedGame: false,
  moonStandardProjectVariant: false,
  moonStandardProjectVariant1: false,
  privateHands: true,
  requiresDiscordLogin: false,
  politicalAgendasExtension: 'Standard',
  preludeDraftVariant: false,
  ceosDraftVariant: false,
  randomMA: RandomMAOptionType.NONE,
  requiresMoonTrackCompletion: false,
  removeNegativeGlobalEventsOption: false,
  requiresVenusTrackCompletion: false,
  showVP: 'yours',
  showTimers: true,
  shuffleMapOption: false,
  solarPhaseOption: false,
  soloTR: false,
  startingCeos: constants.CEO_CARDS_DEALT_PER_PLAYER,
  startingCorporations: constants.CORPORATION_CARDS_DEALT_PER_PLAYER,
  startingPreludes: constants.PRELUDE_CARDS_DEALT_PER_PLAYER,
  venusPhase2Max: 30,
  conglomeratesTeamAssignments: undefined,
  automa: {enabled: false, difficulty: Difficulty.NORMAL},
  undoOption: false,
  undoStepOption: false,
  aiAnalysis: false,
  twoCorpsVariant: false,
};
