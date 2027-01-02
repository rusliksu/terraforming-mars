import type {EpicOptions} from '@/common/game/EpicOptions';
import {BoardName} from '../boards/BoardName';
import {GlobalParametersConfig} from '../GlobalParameterConfig';
import {RandomMAOptionType} from '../ma/RandomMAOptionType';
import {AgendaStyle} from '../turmoil/Types';
import {CardName} from '../cards/CardName';
import {AutomaOptions, EscapeVelocityOptions, ExperimentOptions} from '../game/NewGameConfig';
import {ColonyName} from '../colonies/ColonyName';
import {GameId} from '../Types';
import {ShowVP} from '../game/ShowVP';
import {Expansions} from '@/common/cards/GameModule';

export type GameOptionsModel = {
  aresExtremeVariant: boolean,
  /** Analysis game: the log shows every AI decision for rating. */
  aiAnalysis?: boolean,
  altVenusBoard: boolean,
  boardName: BoardName,
  /** Global-parameter track overrides (custom boards only); absent means the official tracks. */
  globalParameters?: GlobalParametersConfig,
  /** Row count of a custom board, so the client can render its voided (carved-out) cells. */
  customBoardRows?: number,
  bannedCards: ReadonlyArray<CardName>;
  bannedColonies: ReadonlyArray<ColonyName>;
  expansions: Expansions,
  draftVariant: boolean,
  escapeVelocity?: EscapeVelocityOptions,
  experiment?: ExperimentOptions,
  fastModeOption: boolean,
  includedCards: ReadonlyArray<CardName>;
  includeFanMA: boolean,
  initialDraftVariant: boolean,
  initialDraftOneWay: boolean,
  noEloGame: boolean,
  turnBasedGame: boolean,
  preludeDraftVariant: boolean,
  ceosDraftVariant: boolean,
  epicOptions?: EpicOptions,
  politicalAgendasExtension: AgendaStyle,
  removeNegativeGlobalEvents: boolean,
  showVP: ShowVP,
  showOtherPlayersVP?: boolean,
  privateHands: boolean,
  showTimers: boolean,
  shuffleMapOption: boolean,
  solarPhaseOption: boolean,
  soloTR: boolean,
  randomMA: RandomMAOptionType,
  requiresMoonTrackCompletion: boolean,
  requiresVenusTrackCompletion: boolean,
  twoCorpsVariant: boolean,
  undoOption: boolean,
  undoStepOption: boolean,
  automa: AutomaOptions,

  // These are only supplied for the JSON, and
  // some of them can be a bit large.
  aresHazards: boolean,
  clonedGamedId?: GameId,
  customCeos: ReadonlyArray<CardName>;
  customColoniesList: ReadonlyArray<ColonyName>;
  customCorporationsList: ReadonlyArray<CardName>;
  customPreludes: ReadonlyArray<CardName>;
  modularMA: boolean,
  moonStandardProjectVariant: boolean,
  moonStandardProjectVariant1: boolean,
  startingCeos: number,
  startingCorporations: number,
  startingPreludes: number,
}
