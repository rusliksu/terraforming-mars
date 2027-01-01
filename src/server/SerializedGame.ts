import {AssembledCardDefinition} from './assembler/AssembledCardDefinition';
import {InputResponse} from '@/common/inputs/InputResponse';
import {Phase} from '../common/Phase';
import {SerializedRandom} from '../common/utils/Random';
import {SerializedClaimedMilestone} from './milestones/ClaimedMilestone';
import {SerializedFundedAward} from './awards/FundedAward';
import {DeferredAction} from './deferredActions/DeferredAction';
import {SerializedColony} from './SerializedColony';
import {SerializedPlayer} from './SerializedPlayer';
import {SerializedTurmoil} from './turmoil/SerializedTurmoil';
import {PlayerId, GameId, SpectatorId, SpaceId} from '../common/Types';
import {GameOptions} from './game/GameOptions';
import {AresData} from '../common/ares/AresData';
import {LogMessage} from '../common/logs/LogMessage';
import {SerializedBoard} from './boards/SerializedBoard';
import {SerializedMoonData} from './moon/SerializedMoonData';
import {SerializedVenusPhase2Data} from './venusPhase2/SerializedVenusPhase2Data';
import {SerializedPathfindersData} from './pathfinders/SerializedPathfindersData';
import {SerializedDeck} from './cards/SerializedDeck';
import {UnderworldData} from './underworld/UnderworldData';
import {ConglomeratesData} from './conglomerates/ConglomeratesData';
import {AwardName} from '../common/ma/AwardName';
import {GlobalParameter} from '../common/GlobalParameter';
import {HighOrbitMarketRow} from '../common/highOrbit/HighOrbitMarket';
import {MilestoneName} from '../common/ma/MilestoneName';
import {Tag} from '../common/cards/Tag';
import {SerializedMarsBot} from '@/server/automa/SerializedMarsBot';
import {CardName} from '../common/cards/CardName';

/** Return state for a research phase that interrupts an action turn. */
export type AdditionalResearch = {
    phase: Phase;
    draftRound: number;
    pending: boolean;
    exchangedPlayers: Array<PlayerId>;
};

export type SerializedGame = {
    additionalResearch?: AdditionalResearch;
    /** Setup effects run once. Pending corporation choices resume from the unpaid hands. */
    initialResearch?: 'choosing' | {
      beforePlay: SerializedGame;
      answers: ReadonlyArray<{playerId: PlayerId, input: InputResponse}>;
    };
    activePlayer: PlayerId;
    aresData?: AresData;
    automaState?: SerializedMarsBot;
    awards: Array<AwardName>;
    beholdTheEmperor?: boolean;
    backstabbingPlayer?: PlayerId;
    board: SerializedBoard;
    botPlayerIds?: Array<PlayerId>;
    surrenderedPlayerIds?: Array<PlayerId>;
    // High Orbit (fan): see IGame.cardsPlayedThisGeneration. Optional for backward compatibility
    // with saves from before this field existed.
    cardsPlayedThisGeneration?: Array<CardName>;
    // High Orbit (fan): see IGame.highOrbitMarket / IGame.highOrbitDeck. Optional for backward
    // compatibility with saves from before this field existed (or from the old flat-map shape).
    highOrbitMarket?: Array<HighOrbitMarketRow>;
    highOrbitDeck?: Array<CardName>;
    // Assembler (fan): see IGame.assembledCards. Optional: absent in games that never assembled.
    assembledCards?: Array<AssembledCardDefinition>;
    // Solaris (fan): see IGame.resourceRemovalBlockedThisGeneration. Optional for backward
    // compatibility with saves from before this field existed.
    resourceRemovalBlockedThisGeneration?: boolean;
    ceoDeck: SerializedDeck;
    // TODO(ignac8): Remove after 2027-01-01, along with the SeededRandom fallback in Game.deserialize.
    /** @deprecated superseded by `rng`; kept to load saves written before `rng` existed. */
    currentSeed?: number;
    claimedMilestones: Array<SerializedClaimedMilestone>;
    clonedGamedId?: string;
    colonies: Array<SerializedColony>;
    corporationDeck: SerializedDeck,
    createdTimeMs: number;
    deferredActions: Array<DeferredAction>;
    donePlayers: Array<PlayerId>;
    draftRound: number;
    exploitationOfVenusInEffect: boolean;
    first: PlayerId;
    fundedAwards: Array<SerializedFundedAward>;
    gagarinBase: Array<SpaceId>;
    gameAge: number;
    shadowInputSeq: number;
    turnUndo?: {playerId: PlayerId, generation: number, saveId: number, inputSeq: number, id: string};
    gameLog: Array<LogMessage>;
    gameOptions: GameOptions;
    generation: number;
    globalsPerGeneration: Array<Partial<Record<GlobalParameter, number>>>;
    id: GameId;
    initialDraftIteration: number;
    lastSaveId: number;
    milestones: Array<MilestoneName>;
    moonData: SerializedMoonData | undefined;
    name: string;
    nomadSpace: SpaceId | undefined;
    pathfindersData: SerializedPathfindersData | undefined;
    oxygenLevel: number;
    passedPlayers: Array<PlayerId>;
    phase: Phase;
    players: Array<SerializedPlayer>;
    preludeDeck: SerializedDeck,
    projectDeck: SerializedDeck,
    researchedPlayers: Array<PlayerId>;
    // TODO(ignac8): Remove after 2027-01-01, along with the SeededRandom fallback in Game.deserialize.
    /** @deprecated superseded by `rng`; kept to load saves written before `rng` existed. */
    seed?: number;
    // TODO(ignac8): Remove '?' after 2027-01-01
    /** The game's random generator. Absent only in saves written before `rng` existed, which carry `seed`/`currentSeed`. */
    rng?: SerializedRandom;
    someoneHasRemovedOtherPlayersPlants: boolean;
    spectatorId: SpectatorId;
    stJosephCathedrals: Array<SpaceId>;
    syndicatePirateRaider: PlayerId | undefined;
    tags: ReadonlyArray<Tag>
    temperature: number;
    tradeEmbargo?: boolean;
    turmoil?: SerializedTurmoil;
    undoCount: number;
    /** Analysis games: running number of AI decisions (absent in saves from before the AI port). */
    aiDecisionCount?: number;
    underworldData: UnderworldData;
    conglomerates?: ConglomeratesData;
    venusPhase2Data: SerializedVenusPhase2Data | undefined;
    venusScaleLevel: number;
    verminInEffect: boolean;
}
