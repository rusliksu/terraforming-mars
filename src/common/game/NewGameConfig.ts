import {Difficulty} from '../automa/AutomaTypes';
import type {EpicOptions} from '@/common/game/EpicOptions';
import {BoardName} from '../boards/BoardName';
import {RandomBoardOption} from '../boards/RandomBoardOption';
import {CardName} from '../cards/CardName';
import {ColonyName} from '../colonies/ColonyName';
import {Color} from '../Color';
import {RandomMAOptionType} from '../ma/RandomMAOptionType';
import {AgendaStyle} from '../turmoil/Types';
import {GameId} from '../Types';
import {Expansions} from '../cards/GameModule';
import {AiLevel} from '../ai/AiLevel';
import {CustomMA} from '../ma/CustomMA';
import {ShowVP} from './ShowVP';

export type BoardNameType = BoardName | RandomBoardOption;

export const DEFAULT_PRELUDE_HANDICAP = 2;

export function normalizePreludeHandicap(preludeHandicap: unknown): number {
  const parsed = Number(preludeHandicap);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_PRELUDE_HANDICAP;
  }
  return Math.max(0, Math.min(DEFAULT_PRELUDE_HANDICAP, Math.trunc(parsed)));
}

export interface NewPlayerModel {
  name: string;
  color: Color;
  beginner: boolean;
  handicap: number;
  /** Number of Prelude cards this player keeps during setup. */
  preludeHandicap?: number;
  first: boolean;
  isBot: boolean;
  /** Present for computer-controlled players. */
  aiLevel?: AiLevel;
  profileId?: string;
  /** Discord user id that controls this human seat. Required on authenticated servers. */
  discordId?: string;
  telegramID?: string;
  /** Conglomerates only: which team this player is on. Players sharing a value are teammates. */
  team?: number;
}

export type EscapeVelocityOptions = {
  /** Time in minutes a player has to complete a game. */
  thresholdMinutes: number;
  /** Number of seconds a player gets back with every action. */
  bonusSectionsPerAction: number;
  /** Period in minutes after `escapeVelocityThreshold` after which player loses `escapeVelocityPenalty` VP. */
  penaltyPeriodMinutes: number;
  /** VP a player loses for every `escapeVelocityPeriod` minutes after `escapeVelocityThreshold`. */
  penaltyVPPerPeriod: number;
};

/**
 * Experimental game settings, still under development.
 *
 * Every option is optional, and an absent option is disabled, so experiments can come and go.
 */
export type ExperimentOptions = {
  /** True when each player must log in, and their seat belongs to the first logged-in user who opens it. */
  auth?: boolean;
};

/** Game options that decide whether Discord login is required. */
export type LoginOptions = {
  experiment?: ExperimentOptions;
  /** @deprecated Use `experiment.auth`. Kept for older clients and saved games. */
  requiresDiscordLogin?: boolean;
};

/** True when the game requires Discord login, including the legacy `requiresDiscordLogin` flag. */
export function isLoginRequired(options: LoginOptions): boolean {
  return options.experiment?.auth === true || options.requiresDiscordLogin === true;
}

/** The settings of a 1 player game played against MarsBot. */
export type AutomaOptions = {
  /** True when the game is played against MarsBot. */
  enabled: boolean;
  difficulty: Difficulty;
};

/**
 * Like GameOptions, but the data structure sent from the new game page.
 */
export type NewGameConfig = {
  players: Array<NewPlayerModel>;
  expansions: Expansions,
  boards: Array<BoardName>;
  /**
   * Legacy single-board selection sent by API callers (and cached clients) that predate
   * the multi-board 'boards' array. ApiCreateGame normalizes it before creating the game.
   */
  board?: BoardNameType;
  /** Opaque map-editor code, required when `boards` includes `BoardName.CUSTOM`. */
  customBoardCode?: string;
  /** Opaque map-editor code overriding the Moon board's own hard-coded default layout. */
  customMoonBoardCode?: string;
  /** Opaque map-editor code overriding the Venus Phase 2 board's own hard-coded default layout. */
  customVenusSurfaceBoardCode?: string;
  seed: number;
  randomFirstPlayer: boolean;

  // boardName: BoardName;
  clonedGamedId: GameId | undefined;

  // Configuration
  undoOption: boolean;
  undoStepOption?: boolean;
  showTimers: boolean;
  /** Analysis game (only with AI players): the log shows the AI's cards and decisions for everyone. */
  aiAnalysis?: boolean;
  fastModeOption: boolean;
  showVP: ShowVP;
  /** Deprecated boolean view of showVP; kept for the custom create-game UI and older saves. */
  showOtherPlayersVP?: boolean;
  privateHands: boolean;
  /** @deprecated Use `experiment.auth`. Kept for older clients and saved games. */
  requiresDiscordLogin?: boolean;
  noEloGame: boolean;
  turnBasedGame: boolean;
  botGame: boolean;

  // Extensions
  // aresHazards: boolean;
  aresExtremeVariant: boolean;
  epicOptions?: EpicOptions;
  politicalAgendasExtension: AgendaStyle;
  solarPhaseOption: boolean;
  removeNegativeGlobalEventsOption: boolean;
  modularMA: boolean;

  // Variants
  draftVariant: boolean;
  initialDraft: boolean; // initialDraftVariant: boolean;
  initialDraftOneWay: boolean;
  preludeDraftVariant: boolean;
  ceosDraftVariant: boolean;
  startingCorporations: number;
  shuffleMapOption: boolean;
  randomMA: RandomMAOptionType;
  includeFanMA: boolean,
  soloTR: boolean; // Solo victory by getting TR 63 by game end
  customCorporationsList: Array<CardName>;
  bannedCards: ReadonlyArray<CardName>;
  includedCards: ReadonlyArray<CardName>;
  customColoniesList: ReadonlyArray<ColonyName>;
  /** Colonies removed from the draw pool; absent means none. */
  bannedColonies?: ReadonlyArray<ColonyName>;
  customPreludes: ReadonlyArray<CardName>;
  requiresMoonTrackCompletion: boolean; // Moon must be completed to end the game
  requiresVenusTrackCompletion: boolean; // Venus must be completed to end the game
  moonStandardProjectVariant: boolean;
  moonStandardProjectVariant1: boolean;
  altVenusBoard: boolean;
  escapeVelocity: EscapeVelocityOptions | undefined;
  twoCorpsVariant: boolean;
  customCeos: Array<CardName>;
  startingCeos: number;
  startingPreludes: number;
  customMA?: CustomMA;
  automa?: AutomaOptions;
  experiment?: ExperimentOptions;
}
