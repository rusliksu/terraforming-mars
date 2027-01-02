import {AssembledCardDefinition} from './assembler/AssembledCardDefinition';
import {InputResponse} from '@/common/inputs/InputResponse';
import {registerAssembledCard, upgradeAssembledCard} from './assembler/AssembledCardRegistry';
import {AssemblerExpansion} from './assembler/AssemblerExpansion';
import * as constants from '../common/constants';
import {Payment, paymentTotal} from '../common/inputs/Payment';
import {venusLevelAfterSteps, venusStepsBetween} from './venusNext/venusScale';
import {BeginnerCorporation} from './cards/corporation/BeginnerCorporation';
import {countsForMars, requestEpicStep} from './pathfinders/EpicPlanetaryTracks';
import {Board} from './boards/Board';
import {getGlobalParameterTracks, GlobalParameterThreshold, GlobalParameterTrackBonus, GlobalParameterTracks, grantGlobalParameterTrackBonuses} from '@/server/boards/GlobalParameterTracks';
import {CardName} from '../common/cards/CardName';
import {ClaimedMilestone, serializeClaimedMilestones, deserializeClaimedMilestones} from './milestones/ClaimedMilestone';
import {ColonyDealer} from './colonies/ColonyDealer';
import {IColony} from './colonies/IColony';
import {Color} from '../common/Color';
import {ICorporationCard, isICorporationCard} from './cards/corporation/ICorporationCard';
import {FundedAward, serializeFundedAwards, deserializeFundedAwards} from './awards/FundedAward';
import {IAward} from './awards/IAward';
import {IMilestone} from './milestones/IMilestone';
import {Space} from './boards/Space';
import {Tile} from './Tile';
import {LogMessageBuilder} from './logs/LogMessageBuilder';
import {annotateLogMessage} from './logs/aiDecisionContext';
import {LogHelper} from './LogHelper';
import {LogEffect, LogGlobalEffect, LogMessage} from '../common/logs/LogMessage';
import {milestoneManifest} from './milestones/Milestones';
import {awardManifest} from './awards/Awards';
import {PartyHooks} from './turmoil/parties/PartyHooks';
import {Phase} from '../common/Phase';
import {IPlayer} from './IPlayer';
import {Player} from './Player';
import {PlayerId, GameId, SpectatorId, SpaceId, ParticipantId} from '../common/Types';
import {PlayerInput} from './PlayerInput';
import {CardResource} from '../common/CardResource';
import {Resource} from '../common/Resource';
import {AndThen, IDeferredAction, SimpleDeferredAction} from './deferredActions/DeferredAction';
import {Priority} from './deferredActions/Priority';
import {DeferredActionsQueue} from './deferredActions/DeferredActionsQueue';
import {SelectPaymentDeferred} from './deferredActions/SelectPaymentDeferred';
import {SelectInitialCards} from './inputs/SelectInitialCards';
import {PlaceOceanTile} from './deferredActions/PlaceOceanTile';
import {RemoveColonyFromGame} from './deferredActions/RemoveColonyFromGame';
import {GainResourcesDeferred} from './deferredActions/GainResourcesDeferred';
import {AdditionalResearch, SerializedGame} from './SerializedGame';
import {SpaceBonus} from '../common/boards/SpaceBonus';
import {TileType, GREENERY_TILES} from '../common/TileType';
import {Turmoil} from './turmoil/Turmoil';
import {AutomaGameSetup} from './automa/AutomaGameSetup';
import {MarsBot} from './automa/MarsBot';
import {Difficulty, getAutomaMaxGeneration} from '@/common/automa/AutomaTypes';
import {GameMode} from '@/common/game/GameMode';
import {AutomaOptions} from '@/common/game/NewGameConfig';
import {RandomMAOptionType} from '../common/ma/RandomMAOptionType';
import {AresHandler} from './ares/AresHandler';
import {AresData} from '../common/ares/AresData';
import {GameSetup} from './GameSetup';
import {GameCards} from './GameCards';
import {GlobalParameter} from '../common/GlobalParameter';
import {AresSetup} from './ares/AresSetup';
import {MoonData} from './moon/MoonData';
import {MoonExpansion} from './moon/MoonExpansion';
import {VenusPhase2Data} from './venusPhase2/VenusPhase2Data';
import {VenusPhase2Expansion} from './venusPhase2/VenusPhase2Expansion';
import {TurmoilHandler} from './turmoil/TurmoilHandler';
import {GameRandom, SeededRandom, UnseededRandom, deserializeRandom} from '../common/utils/Random';
import {inplaceShuffle} from './utils/shuffle';
import {chooseMilestonesAndAwards, getCandidates} from './ma/MilestoneAwardSelector';
import {BoardType} from './boards/BoardType';
import {MultiSet} from 'mnemonist';
import {GrantVenusAltTrackBonusDeferred} from './venusNext/GrantVenusAltTrackBonusDeferred';
import {PathfindersExpansion} from './pathfinders/PathfindersExpansion';
import {PathfindersData} from './pathfinders/PathfindersData';
import {DeltaProject} from './cards/delta/DeltaProject';
import {MiningCard} from './cards/base/MiningCard';
import {AddResourcesToCard} from './deferredActions/AddResourcesToCard';
import {ColonyDeserializer} from './colonies/ColonyDeserializer';
import {DEFAULT_GAME_OPTIONS, GameOptions, LegacyExpansionFlags, normalizeExpansionFlags, validateEpicParliament} from './game/GameOptions';
import {normalizeEscapeVelocityOptions} from '../common/game/EscapeVelocityOptions';
import {GlobalParametersConfig, ParameterBonus, resolveGlobalParameters} from '../common/GlobalParameterConfig';
import {isShowVP, showVPFromLegacy} from '../common/game/ShowVP';
import {CorporationDeck, PreludeDeck, ProjectDeck, CeoDeck} from './cards/Decks';
import {Logger} from './logs/Logger';
import {logFundedAward} from './logs/paymentLog';
import {addDays, stringToNumber} from '../common/utils/dateMath';
import {Tag} from '../common/cards/Tag';
import {IGame, Score} from './IGame';
import {GlobalParameterMaximums} from '../common/boards/GlobalParameterMaximums';
import {MarsBoard} from './boards/MarsBoard';
import {UnderworldData} from './underworld/UnderworldData';
import {UnderworldExpansion} from './underworld/UnderworldExpansion';
import {ConglomeratesData} from './conglomerates/ConglomeratesData';
import {ConglomeratesExpansion} from './conglomerates/ConglomeratesExpansion';
import {HIGH_ORBIT_SUPPLY} from './cards/highOrbit/HighOrbitCardManifest';
import {HighOrbitMarketRow} from '../common/highOrbit/HighOrbitMarket';
import {SendDelegateToArea} from './deferredActions/SendDelegateToArea';
import {BuildColony} from './deferredActions/BuildColony';
import {newInitialDraft, newPreludeDraft, newCEOsDraft, newStandardDraft} from './Draft';
import {partition, sum, toID, toName} from '../common/utils/utils';
import {OrOptions} from './inputs/OrOptions';
import {SelectResource} from './inputs/SelectResource';
import {SelectOption} from './inputs/SelectOption';
import {SelectSpace} from './inputs/SelectSpace';
import {maybeRenamedMilestone} from '../common/ma/MilestoneName';
import {maybeRenamedAward} from '../common/ma/AwardName';
import {AresHazards} from './ares/AresHazards';
import {hazardSeverity} from '../common/AresTileType';
import {IStandardProjectCard} from './cards/IStandardProjectCard';
import {BoardName, normalizeBoardName} from '../common/boards/BoardName';
import {SpaceType} from '../common/boards/SpaceType';
import {ICard} from './cards/ICard';
import {generateGameName} from './GameName';
import {captureEarlyGameStats} from './game/EarlyGameStats';
import type {EngineRuntime} from './engine/EngineRuntime';
import type {ActionReplayState} from './game/ActionReplay';
import {compareCompletionRank, getSharedRemainingPlaceRange, hasSameCompletionRank, isLastActivePlayerFinish} from '../common/game/CompletionOutcome';
import {comparing} from '@/common/utils/Ordering';
import {ColoniesHandler} from './colonies/ColoniesHandler';

// Can be overridden by tests
let createGameLog: () => Array<LogMessage> = () => [];

type SaveGame = (game: IGame) => Promise<void>;

type GameLoaderModule = {
  GameLoader: {
    getInstance(): {
      saveGame(game: IGame): Promise<void>;
      completeGame(game: IGame): Promise<void>;
      mark(gameId: GameId): void;
    };
  };
};

type DatabaseModule = {
  Database: {
    getInstance(): {
      saveGameResults(gameId: GameId, players: number, generations: number, gameOptions: GameOptions, scores: Array<Score>): void;
    };
  };
};

const TRACK_BONUS_KIND: Record<ParameterBonus['kind'], GlobalParameterTrackBonus> = {
  ocean: 'ocean',
  temperature: 'temperature',
  heatProduction: 'heatproduction',
  card: 'drawcard',
  tr: 'tr',
};

/**
 * A game with its own track configuration (custom boards) carries its own bonus thresholds, so
 * translate them into the threshold model the track-bonus granter reads.
 */
function tracksForConfig(config: GlobalParametersConfig): GlobalParameterTracks {
  const convert = (bonuses: ReadonlyArray<ParameterBonus>): Array<GlobalParameterThreshold> =>
    bonuses.map((bonus) => ({value: bonus.value, bonus: TRACK_BONUS_KIND[bonus.kind]}));
  return {
    temperature: convert(config.temperature.bonuses),
    oxygen: convert(config.oxygen.bonuses),
    venus: convert(config.venus.bonuses),
  };
}

export function setGameLog(f: () => Array<LogMessage>) {
  createGameLog = f;
}

function deserializeGameOptions(d: SerializedGame): GameOptions {
  const serializedOptions = (d.gameOptions ?? {}) as Partial<GameOptions>;
  const gameOptions = normalizeExpansionFlags({...DEFAULT_GAME_OPTIONS, ...serializedOptions});
  gameOptions.boardName = normalizeBoardName(gameOptions.boardName);
  if (gameOptions.expansions.venusPhase2) {
    gameOptions.venusPhase2Max = serializedOptions.venusPhase2Max ?? 60;
  }
  if (gameOptions.escapeVelocity !== undefined) {
    gameOptions.escapeVelocity = normalizeEscapeVelocityOptions(gameOptions.escapeVelocity);
  }
  if (gameOptions.undoStepOption) {
    gameOptions.undoOption = true;
  }
  const hasTurnBasedGameOption = Object.prototype.hasOwnProperty.call(serializedOptions, 'turnBasedGame');
  if (!hasTurnBasedGameOption && d.players.some((player) => player.telegramID !== undefined && player.telegramID.trim() !== '')) {
    gameOptions.turnBasedGame = true;
  }
  // TODO(kberg): Remove after 2027-02-01
  // Older games store the boolean showOtherPlayersVP instead of showVP.
  const legacyOptions = serializedOptions as GameOptions & {showOtherPlayersVP?: boolean};
  if (!isShowVP(serializedOptions.showVP)) {
    gameOptions.showVP = showVPFromLegacy(legacyOptions.showOtherPlayersVP);
  }
  delete gameOptions.showOtherPlayersVP;
  const automa: AutomaOptions | boolean | undefined = serializedOptions.automa;
  if (automa === undefined || typeof automa === 'boolean') {
    gameOptions.automa = {enabled: automa === true, difficulty: Difficulty.NORMAL};
  }
  return gameOptions;
}

// Conglomerates: negative sort keys for the 3 Team Actions, used by getStandardProjects()
// below to keep them grouped together (in this fixed order) instead of scattered among
// other standard projects that happen to share the same real M€ cost.
const TEAM_ACTION_SORT_KEY: Partial<Record<CardName, number>> = {
  [CardName.GIVE_PATENT]: -3,
  [CardName.FACILITY_SHARING]: -2,
  [CardName.TEAM_DONATION]: -1,
};

export class Game implements IGame, Logger {
  public readonly id: GameId;
  public readonly name: string;
  public readonly gameOptions: Readonly<GameOptions>;
  public readonly gameMode: GameMode;
  public readonly players: ReadonlyArray<IPlayer>;
  public readonly botPlayerIds = new Set<PlayerId>();
  public readonly surrenderedPlayerIds = new Set<PlayerId>();
  public readonly marsBotPlayer: IPlayer | undefined;
  public readonly playersPlusMarsBot: ReadonlyArray<IPlayer>;
  // The API makes this readonly.
  public playersInGenerationOrder: ReadonlyArray<IPlayer> = [];
  /** `playersInGenerationOrder`, with MarsBot in its place when the game has one. */
  public playersPlusMarsBotInGenerationOrder: ReadonlyArray<IPlayer> = [];

  // Game-level data
  public lastSaveId: number = 0;
  public saveGamePromise: Promise<void> = Promise.resolve();
  public simulationMode: boolean = false;
  private clonedGamedId: string | undefined;
  public rng: GameRandom;
  /** Optional host dependencies. Undefined keeps legacy server/test behavior. */
  public readonly engine?: EngineRuntime;
  public spectatorId: SpectatorId;
  public deferredActions: DeferredActionsQueue = new DeferredActionsQueue();
  public createdTime: Date = new Date(0);
  public gameAge: number = 0; // Each log event increases it
  public turnUndo: SerializedGame['turnUndo'] = undefined;
  public shadowInputSeq: number = 0;
  public gameLog: Array<LogMessage> = createGameLog();
  public logActionContext?: {id: string, actor: IPlayer, generation: number, phase: Phase, ordinal: number, firstMessage: boolean, pendingGlobalEffects?: Array<LogGlobalEffect>};
  public undoCount: number = 0; // Each undo increases it
  public aiDecisionCount: number = 0; // Analysis games: running number of AI decisions
  public actionReplayState: ActionReplayState | null | undefined = undefined;
  public inputsThisRound = 0;
  public resettable: boolean = false;
  /** Set by a prelude (e.g. Slow Start) to route generation 1 straight to production, skipping every player's actions. Consumed immediately, never persisted. */
  public skipGeneration1Actions: boolean = false;
  public globalsPerGeneration: Array<Partial<Record<GlobalParameter, number>>> = [];

  public generation: number = 1;
  // High Orbit (fan): see IGame.cardsPlayedThisGeneration.
  public cardsPlayedThisGeneration: Set<CardName> = new Set();
  // High Orbit (fan): see IGame.highOrbitMarket / IGame.highOrbitDeck.
  public highOrbitMarket: Array<HighOrbitMarketRow> = [];
  public highOrbitDeck: Array<CardName> = [];
  // Assembler (fan): see IGame.assembledCards.
  public assembledCards: Array<AssembledCardDefinition> = [];
  // Solaris (fan): see IGame.resourceRemovalBlockedThisGeneration.
  public resourceRemovalBlockedThisGeneration: boolean = false;
  public phase: Phase = Phase.RESEARCH;
  public projectDeck: ProjectDeck;
  public preludeDeck: PreludeDeck;
  public ceoDeck: CeoDeck;
  public corporationDeck: CorporationDeck;
  public board: MarsBoard;

  // Global parameters
  public readonly parameters: GlobalParametersConfig;
  private oxygenLevel: number = constants.MIN_OXYGEN_LEVEL;
  private temperature: number = constants.MIN_TEMPERATURE;
  private venusScaleLevel: number = constants.MIN_VENUS_SCALE;
  public readonly max: GlobalParameterMaximums;

  // Player data
  public activePlayer: IPlayer;
  /** Players that are done with the game after final greenery placement. */
  private donePlayers = new Set<PlayerId>();
  private passedPlayers = new Set<PlayerId>();
  private researchedPlayers = new Set<PlayerId>();
  public additionalResearch: AdditionalResearch | undefined;
  private initialResearch: SerializedGame['initialResearch'];
  /** The first player of this generation. */
  public first: IPlayer;

  // Drafting
  public draftRound: number = 1;
  public initialDraftIteration: number = 1;

  // Milestones and awards
  public claimedMilestones: Array<ClaimedMilestone> = [];
  public milestones: Array<IMilestone> = [];
  public fundedAwards: Array<FundedAward> = [];
  public awards: Array<IAward> = [];

  // Expansion-specific data
  public colonies: Array<IColony> = [];
  public discardedColonies: Array<IColony> = []; // Not serialized
  public turmoil: Turmoil | undefined;
  public aresData: AresData | undefined;
  public moonData: MoonData | undefined;
  public venusPhase2Data: VenusPhase2Data | undefined;
  public pathfindersData: PathfindersData | undefined;
  public underworldData: UnderworldData = UnderworldExpansion.initializeGameWithoutUnderworld();
  public conglomerates: ConglomeratesData = ConglomeratesExpansion.initializeEmpty();
  public inTurmoil: boolean = false;

  // Card-specific data
  // Mons Insurance promo corp
  public monsInsuranceOwner: IPlayer | undefined; // Not serialized
  // Crash Site promo project
  public someoneHasRemovedOtherPlayersPlants: boolean = false;
  // Syndicate Pirate Raids
  public syndicatePirateRaider?: PlayerId;
  // Gagarin Mobile Base
  public gagarinBase: Array<SpaceId> = [];
  // St. Joseph of Cupertino Mission
  stJosephCathedrals: Array<SpaceId> = [];
  // Mars Nomads
  nomadSpace: SpaceId | undefined = undefined;
  // Trade Embargo
  public tradeEmbargo: boolean = false;
  // Behold The Emperor
  public beholdTheEmperor: boolean = false;
  // Backstabbing (idesOfMars, fan)
  public backstabbingPlayer: PlayerId | undefined = undefined;
  // Double Down
  public inDoubleDown: boolean = false;
  public doubleDownPrelude: CardName | undefined = undefined;

  // Vermin
  public verminInEffect: boolean = false;
  public exploitationOfVenusInEffect: boolean = false;

  /* The set of tags available in this game. */
  public readonly tags: ReadonlyArray<Tag>;

  public underworldDraftEnabled = true;
  public readonly globalParameterTracks: GlobalParameterTracks;
  public readonly standardProjects: ReadonlyArray<IStandardProjectCard>;

  public marsBot: MarsBot | undefined;

  private constructor(
    id: GameId,
    name: string,
    players: Array<IPlayer>,
    marsBotPlayer: IPlayer | undefined,
    first: PlayerId,
    activePlayer: PlayerId,
    spectatorId: SpectatorId,
    gameOptions: GameOptions,
    rng: GameRandom,
    board: MarsBoard,
    projectDeck: ProjectDeck,
    corporationDeck: CorporationDeck,
    preludeDeck: PreludeDeck,
    ceoDeck: CeoDeck,
    tags: ReadonlyArray<Tag>,
    private readonly saveGame: SaveGame = (game) => {
      const {GameLoader} = require('./database/GameLoader') as GameLoaderModule;
      return GameLoader.getInstance().saveGame(game);
    },
    engine?: EngineRuntime) {
    this.id = id;
    this.engine = engine;
    this.name = name;
    this.gameOptions = normalizeExpansionFlags({...gameOptions});
    this.parameters = resolveGlobalParameters(this.gameOptions.globalParameters, this.gameOptions.expansions.venusPhase2, this.gameOptions.venusPhase2Max);
    this.oxygenLevel = this.parameters.oxygen.min;
    this.temperature = this.parameters.temperature.min;
    this.venusScaleLevel = this.parameters.venus.min;
    this.players = players;
    if (gameOptions.automa.enabled) {
      this.gameMode = 'automa';
    } else {
      this.gameMode = players.length === 1 ? 'solo' : 'multiplayer';
    }
    // Set before the active player is looked up, since MarsBot can be the active player.
    this.marsBotPlayer = marsBotPlayer;
    this.playersPlusMarsBot = marsBotPlayer === undefined ? players : [...players, marsBotPlayer];
    const playerIds = players.map(toID);
    const playersPlusMarsBotIds = this.playersPlusMarsBot.map(toID);
    if (playersPlusMarsBotIds.includes(first) === false) {
      throw new Error('Cannot find first player ' + first + ' in [' + playersPlusMarsBotIds + ']');
    }
    if (playersPlusMarsBotIds.includes(activePlayer) === false) {
      throw new Error('Cannot find active player ' + activePlayer + ' in [' + playersPlusMarsBotIds + ']');
    }
    if (new Set(playerIds).size !== players.length) {
      throw new Error('Duplicate player found: [' + playerIds + ']');
    }
    const colors = players.map((p) => p.color);
    if (new Set(colors).size !== players.length) {
      throw new Error('Duplicate color found: [' + colors + ']');
    }

    this.activePlayer = this.getPlayerById(activePlayer);
    this.first = this.getPlayerById(first);
    this.setFirstPlayer(this.first);
    this.spectatorId = spectatorId;
    this.rng = rng;
    this.projectDeck = projectDeck;
    if (gameOptions.expansions.moreParties) {
      this.projectDeck.isCardAvailable = (card) => {
        const parties = this.turmoil?.parties;
        return parties === undefined || card.requirements.every((requirement) =>
          requirement.party === undefined || parties.some((party) => party.name === requirement.party));
      };
    }
    this.corporationDeck = corporationDeck;
    this.preludeDeck = preludeDeck;
    this.ceoDeck = ceoDeck;
    this.board = board;
    // The board carries its own maximums (Amazonis Planitia's tracks are longer); a game with
    // custom global-parameter overrides (custom boards) or an extended Venus Phase 2 track takes
    // its configured maximum instead.
    const configured = this.gameOptions.globalParameters;
    this.max = {
      oceans: configured?.oceans.max ?? board.max.oceans,
      temperature: configured?.temperature.max ?? board.max.temperature,
      oxygen: configured?.oxygen.max ?? board.max.oxygen,
      venus: this.gameOptions.expansions.venusPhase2 ? this.parameters.venus.max : (configured?.venus.max ?? board.max.venus),
    };

    this.players.forEach((player) => {
      player.setup(this);
      if (player.tableau.some((card) => card.onInsuranceClaim !== undefined)) {
        this.monsInsuranceOwner = player;
      }
    });
    this.marsBotPlayer?.setup(this);

    this.tags = tags;
    const printed = getGlobalParameterTracks(gameOptions.boardName);
    const tracks = configured === undefined ? printed : tracksForConfig(this.parameters);
    this.globalParameterTracks = this.hasEpicTrackOverrides() ? {
      temperature: gameOptions.epicOptions?.temperature ? tracks.temperature : printed.temperature,
      oxygen: gameOptions.epicOptions?.oxygen ? tracks.oxygen : printed.oxygen,
      venus: printed.venus,
    } : tracks;
    this.standardProjects = this.computeStandardProjects();
  }

  private setFirstPlayer(first: IPlayer) {
    if (this.gameMode !== 'solo') {
      this.log('First player this generation is ${0}', (b) => b.player(first));
    }
    this.first = first;
    const e = [...this.playersPlusMarsBot, ...this.playersPlusMarsBot];
    const idx = e.findIndex((p) => p.id === this.first.id);
    this.playersPlusMarsBotInGenerationOrder = e.slice(idx, idx + this.playersPlusMarsBot.length);
    this.playersInGenerationOrder = this.playersPlusMarsBotInGenerationOrder.filter((p) => p !== this.marsBotPlayer);
  }

  public static newInstance(id: GameId,
    players: Array<IPlayer>,
    firstPlayer: PlayerId | IPlayer,
    spectatorId: SpectatorId,
    partialOptions: Partial<GameOptions> & LegacyExpansionFlags = {},
    seedOrRng: number | GameRandom = 0,
    saveGame?: SaveGame,
    engine?: EngineRuntime): Game {
    const gameOptions = normalizeExpansionFlags({...DEFAULT_GAME_OPTIONS, ...partialOptions, fanmadeCardPool: true});
    validateEpicParliament(gameOptions, players.length);
    if (gameOptions.undoStepOption) {
      gameOptions.undoOption = true;
    }
    if (gameOptions.initialDraftVariant === false) {
      gameOptions.initialDraftOneWay = false;
    }

    if (gameOptions.clonedGamedId !== undefined) {
      throw new Error('Cloning should not come through this execution path.');
    }
    if (gameOptions.customPreludes !== undefined && gameOptions.customPreludes.includes(CardName.DELTA_PROJECT)) {
      throw new Error('Delta Project cannot be included in custom preludes. It is given to all players as part of the Delta Project.');
    }
    if (gameOptions.bannedCards !== undefined && gameOptions.bannedCards.includes(CardName.DELTA_PROJECT)) {
      throw new Error('Delta Project cannot be banned. It is given to all players as part of the Delta Project.');
    }

    const rng = typeof seedOrRng === 'number' ?
      (engine?.random.create(seedOrRng) ?? new SeededRandom(seedOrRng)) :
      seedOrRng;
    const board = GameSetup.newBoard(gameOptions, rng);
    const gameCards = new GameCards(gameOptions);

    const projectDeck = new ProjectDeck(gameCards.getProjectCards(), [], rng);
    projectDeck.shuffle();

    let corporationCards = gameCards.getCorporationCards();
    if (gameOptions.automa.enabled) {
      corporationCards = AutomaGameSetup.filterCorporationCards(corporationCards);
    }
    const corporationDeck = new CorporationDeck(corporationCards, [], rng);
    corporationDeck.shuffle();

    const preludeDeck = new PreludeDeck(gameCards.getPreludeCards(), [], rng);
    preludeDeck.shuffle();

    const ceoDeck = new CeoDeck(gameCards.getCeoCards(), [], rng);
    ceoDeck.shuffle();

    const firstPlayerId = typeof firstPlayer === 'string' ? firstPlayer : firstPlayer.id;
    const activePlayer = firstPlayerId;

    const tags = new Set<Tag>();
    for (const deck of [projectDeck, corporationDeck, preludeDeck, ceoDeck]) {
      for (const card of deck.drawPile) {
        for (const tag of card.tags) {
          tags.add(tag);
        }
      }
    }

    if (players.length === 1 && !gameOptions.automa.enabled) {
      gameOptions.draftVariant = false;
      gameOptions.initialDraftVariant = false;
      gameOptions.initialDraftOneWay = false;
      gameOptions.preludeDraftVariant = false;
      gameOptions.randomMA = RandomMAOptionType.NONE;
      gameOptions.customMA = undefined;

      // Single player game player starts with 14TR
      players[0].setTerraformRating(14);
    }

    const name = engine === undefined ?
      generateGameName(UnseededRandom.INSTANCE) :
      generateGameName(engine.random.create(typeof seedOrRng === 'number' ? seedOrRng : 0));
    const marsBotPlayer = gameOptions.automa.enabled ? AutomaGameSetup.createMarsBotPlayer(id) : undefined;
    const game = new Game(id, name, players, marsBotPlayer, firstPlayerId, activePlayer, spectatorId, gameOptions, rng, board, projectDeck, corporationDeck, preludeDeck, ceoDeck, Array.from(tags), saveGame, engine);
    game.createdTime = engine === undefined ? new Date() : new Date(engine.clock.now());
    // Assembler (fan): seed the deck with generated cards before anyone is dealt a hand.
    if (gameOptions.expansions.assembler) {
      AssemblerExpansion.setup(game);
    }
    // Initialize Ares data
    if (gameOptions.expansions.ares) {
      game.aresData = AresSetup.initialData(gameOptions.aresHazards, players);
    }

    const {milestones, awards} = chooseMilestonesAndAwards(gameOptions);
    game.milestones = milestones.map(milestoneManifest.createOrThrow);
    game.awards = awards.map(awardManifest.createOrThrow);

    // Add colonies stuff
    if (gameOptions.expansions.colonies) {
      const colonyDealer = new ColonyDealer(rng, gameOptions);
      colonyDealer.drawColonies(players.length);
      game.colonies = colonyDealer.colonies;
      game.discardedColonies = colonyDealer.discardedColonies;
    }

    // Add Turmoil stuff
    if (gameOptions.expansions.turmoil) {
      game.turmoil = Turmoil.newInstance(game, gameOptions.politicalAgendasExtension);
    }

    // Must configure this before solo placement.
    if (gameOptions.expansions.underworld) {
      game.underworldData = UnderworldExpansion.initialize(rng, gameOptions.boardName === BoardName.AMAZONIS_PLANITIA);
    }

    if (gameOptions.conglomeratesExpansion) {
      game.conglomerates = ConglomeratesExpansion.initialize(players, gameOptions.conglomeratesTeamAssignments);
      players.forEach((player) => ConglomeratesExpansion.gainCoordination(player, 2));
    }

    // High Orbit (fan): deal the shared Infrastructure card market -- 3 rows of 5, randomly
    // dealt from every physical copy of every design. These cards never enter the project deck
    // (see GameCards.getProjectCards).
    if (gameOptions.highOrbitExpansion) {
      const allCopies: Array<CardName> = [];
      for (const [cardName, count] of Object.entries(HIGH_ORBIT_SUPPLY) as Array<[CardName, number]>) {
        for (let i = 0; i < count; i++) {
          allCopies.push(cardName);
        }
      }
      inplaceShuffle(allCopies, rng);
      game.highOrbitMarket = [0, 1, 2].map(() => ({locked: false, slots: allCopies.splice(0, 5)}));
      game.highOrbitDeck = allCopies;
    }

    if (players.length === 1) {
      if (marsBotPlayer !== undefined) {
        game.marsBot = AutomaGameSetup.setup(game, marsBotPlayer);
      } else {
        //  Setup solo player's starting tiles
        GameSetup.setupNeutralPlayer(game);
      }
    }

    // Setup Ares hazards
    if (gameOptions.expansions.ares && gameOptions.aresHazards) {
      AresSetup.setupHazards(game);
    }

    if (gameOptions.expansions.moon) {
      game.moonData = MoonExpansion.initialize(gameOptions, rng);
    }

    if (gameOptions.expansions.venusPhase2) {
      game.venusPhase2Data = VenusPhase2Expansion.initialize(gameOptions, rng);
    }

    if (gameOptions.expansions.pathfinders || gameOptions.epicOptions?.planetaryTracks) {
      game.pathfindersData = PathfindersExpansion.initialize(game);
    }

    if (game.gameOptions.expansions.deltaProject) {
      for (const player of game.players) {
        player.preludeCardsInHand.push(new DeltaProject());
        player.deltaProjectData = {position: 0, jovianBonus: false};
      }
    }

    // Failsafe for exceeding corporation pool
    // (I do not think this is necessary any further given how corporation cards are stored now)
    const minCorpsRequired = players.length * gameOptions.startingCorporations;
    if (minCorpsRequired > corporationDeck.drawPile.length) {
      gameOptions.startingCorporations = 2;
    }

    // Initialize each player:
    // Give them their corporation cards, other cards, starting production,
    // handicaps.
    for (const player of game.playersInGenerationOrder) {
      player.setTerraformRating(player.terraformRating + player.handicap);
      if (!gameOptions.expansions.corpera) {
        player.production.override({
          megacredits: 1,
          steel: 1,
          titanium: 1,
          plants: 1,
          energy: 1,
          heat: 1,
        });
      }

      if (!player.beginner ||
        // Bypass beginner choice if any extension is chosen
        gameOptions.expansions.ceo ||
        gameOptions.expansions.prelude ||
        gameOptions.expansions.prelude2 ||
        gameOptions.expansions.venus ||
        gameOptions.expansions.colonies ||
        gameOptions.expansions.turmoil ||
        gameOptions.initialDraftVariant ||
        gameOptions.preludeDraftVariant ||
        gameOptions.expansions.underworld ||
        gameOptions.expansions.moon) {
        player.dealtCorporationCards.push(...corporationDeck.drawN(game, gameOptions.startingCorporations));
        if (gameOptions.initialDraftVariant === false) {
          player.dealtProjectCards.push(...projectDeck.drawN(game, 10));
        }
        if (gameOptions.expansions.prelude) {
          gameOptions.startingPreludes = Math.max(gameOptions.startingPreludes ?? 0, constants.PRELUDE_CARDS_DEALT_PER_PLAYER);
          player.dealtPreludeCards.push(...preludeDeck.drawN(game, gameOptions.startingPreludes));
        }
        if (gameOptions.expansions.ceo) {
          gameOptions.startingCeos = Math.max(gameOptions.startingCeos ?? 0, constants.CEO_CARDS_DEALT_PER_PLAYER);
          player.dealtCeoCards.push(...ceoDeck.drawN(game, gameOptions.startingCeos));
        }
      } else {
        game.playerHasPickedCorporationCard(player, new BeginnerCorporation());
      }
    }

    // Print game_id if solo game
    if (players.length === 1) {
      game.log('The id of this game is ${0}', (b) => b.rawString(id));
    }

    players.forEach((player) => {
      game.log('Good luck ${0}!', (b) => b.player(player), {reservedFor: player});
    });

    game.log('Generation ${0}', (b) => b.forNewGeneration().number(game.generation));

    // Automatic beginner corporations can already have started the first action.
    if (game.phase === Phase.RESEARCH) {
      game.gotoInitialPhase();
    }

    return game;
  }

  public setBotPlayerIds(playerIds: ReadonlyArray<PlayerId>): void {
    this.botPlayerIds.clear();
    for (const playerId of playerIds) {
      this.botPlayerIds.add(playerId);
    }
    this.surrenderedPlayerIds.clear();
  }

  /** Properly starts the game with the project draft, or initial research phase. */
  private gotoInitialPhase(): void {
    // Initial Draft
    if (this.gameOptions.initialDraftVariant) {
      this.phase = Phase.INITIALDRAFTING;
      newInitialDraft(this).startDraft();
    } else {
      this.gotoInitialResearchPhase();
    }
  }

  public save(): void {
    if (this.engine !== undefined) {
      this.saveGamePromise = this.engine.persistence.save(this.serialize());
      return;
    }
    if (this.simulationMode) {
      return;
    }
    this.saveGamePromise = this.saveGame(this);
  }

  public serialize(): SerializedGame {
    const result: SerializedGame = {
      activePlayer: this.activePlayer.id,
      awards: this.awards.map(toName),
      beholdTheEmperor: this.beholdTheEmperor,
      backstabbingPlayer: this.backstabbingPlayer,
      board: this.board.serialize(),
      botPlayerIds: Array.from(this.botPlayerIds),
      surrenderedPlayerIds: Array.from(this.surrenderedPlayerIds),
      claimedMilestones: serializeClaimedMilestones(this.claimedMilestones),
      cardsPlayedThisGeneration: Array.from(this.cardsPlayedThisGeneration),
      highOrbitMarket: this.highOrbitMarket,
      highOrbitDeck: this.highOrbitDeck,
      assembledCards: this.assembledCards.length > 0 ? this.assembledCards : undefined,
      resourceRemovalBlockedThisGeneration: this.resourceRemovalBlockedThisGeneration,
      ceoDeck: this.ceoDeck.serialize(),
      colonies: this.colonies.map((colony) => colony.serialize()),
      corporationDeck: this.corporationDeck.serialize(),
      createdTimeMs: this.createdTime.getTime(),
      rng: this.rng.serialize(),
      deferredActions: [],
      donePlayers: Array.from(this.donePlayers),
      draftRound: this.draftRound,
      exploitationOfVenusInEffect: this.exploitationOfVenusInEffect,
      first: this.first.id,
      fundedAwards: serializeFundedAwards(this.fundedAwards),
      gagarinBase: this.gagarinBase,
      stJosephCathedrals: this.stJosephCathedrals,
      nomadSpace: this.nomadSpace,
      gameAge: this.gameAge,
      shadowInputSeq: this.shadowInputSeq,
      turnUndo: this.turnUndo,
      gameLog: this.gameLog,
      gameOptions: this.gameOptions,
      generation: this.generation,
      globalsPerGeneration: this.globalsPerGeneration,
      id: this.id,
      initialDraftIteration: this.initialDraftIteration,
      lastSaveId: this.lastSaveId,
      milestones: this.milestones.map(toName),
      moonData: MoonData.serialize(this.moonData),
      name: this.name,
      oxygenLevel: this.oxygenLevel,
      passedPlayers: Array.from(this.passedPlayers),
      pathfindersData: PathfindersData.serialize(this.pathfindersData),
      phase: this.phase,
      players: this.players.map((p) => p.serialize()),
      preludeDeck: this.preludeDeck.serialize(),
      projectDeck: this.projectDeck.serialize(),
      researchedPlayers: Array.from(this.researchedPlayers),
      someoneHasRemovedOtherPlayersPlants: this.someoneHasRemovedOtherPlayersPlants,
      spectatorId: this.spectatorId,
      syndicatePirateRaider: this.syndicatePirateRaider,
      tags: this.tags,
      temperature: this.temperature,
      tradeEmbargo: this.tradeEmbargo,
      underworldData: this.underworldData,
      conglomerates: this.conglomerates,
      undoCount: this.undoCount,
      aiDecisionCount: this.aiDecisionCount,
      venusPhase2Data: VenusPhase2Data.serialize(this.venusPhase2Data),
      venusScaleLevel: this.venusScaleLevel,
      verminInEffect: this.verminInEffect,
    };
    if (this.additionalResearch !== undefined) {
      result.additionalResearch = this.additionalResearch;
    }
    if (this.initialResearch !== undefined && this.generation === 1 && this.phase === Phase.RESEARCH && this.additionalResearch === undefined) {
      result.initialResearch = this.initialResearch;
    }
    if (this.aresData !== undefined) {
      result.aresData = this.aresData;
    }
    if (this.clonedGamedId !== undefined) {
      result.clonedGamedId = this.clonedGamedId;
    }
    if (this.turmoil !== undefined) {
      result.turmoil = this.turmoil.serialize();
    }
    if (this.marsBot !== undefined) {
      result.automaState = this.marsBot.serialize();
    }
    return result;
  }

  // Function to retrieve a player by it's id
  public getPlayerById(id: PlayerId): IPlayer {
    const player = this.playersPlusMarsBot.find((p) => p.id === id);
    if (player === undefined) {
      throw new Error(`player ${id} does not exist on game ${this.id}`);
    }
    return player;
  }

  public defer<T>(action: IDeferredAction<T>, priority?: Priority): AndThen<T> {
    if (priority !== undefined) {
      action.priority = priority;
    }
    this.deferredActions.push(action);
    return action;
  }

  /**
   * Run every deferred action, including any added while running them, and then call `cb`.
   */
  public drainQueue(cb: () => void): void {
    this.deferredActions.runAll(cb);
  }

  public milestoneClaimed(milestone: IMilestone): boolean {
    return this.claimedMilestones.some(
      (claimedMilestone) => claimedMilestone.milestone.name === milestone.name,
    );
  }

  /**
   * Records that `player` claimed `milestone` and pays Van Allen's owner.
   *
   * The caller has already checked that `milestone` is unclaimed and charged `player`.
   */
  public claimMilestone(player: IPlayer, milestone: IMilestone): void {
    this.log('${0} claimed ${1} milestone', (b) => b.player(player).milestone(milestone));
    this.claimedMilestones.push({player, milestone});
    // VanAllen CEO Hook for Milestones
    const vanAllen = this.getCardPlayerOrUndefined(CardName.VANALLEN);
    if (vanAllen !== undefined) {
      vanAllen.stock.add(Resource.MEGACREDITS, 3, {log: true, from: {card: CardName.VANALLEN}});
    }
  }

  public marsIsTerraformed(): boolean {
    const oxygenMaxed = this.oxygenLevel >= this.max.oxygen;
    const temperatureMaxed = this.temperature >= this.max.temperature;
    const oceansMaxed = !this.canAddOcean();
    let globalParametersMaxed = oxygenMaxed && temperatureMaxed && oceansMaxed;

    if (this.moonData && this.gameOptions.requiresMoonTrackCompletion) {
      const moonMaxed =
        this.moonData.habitatRate === constants.MAXIMUM_HABITAT_RATE &&
        this.moonData.miningRate === constants.MAXIMUM_MINING_RATE &&
        this.moonData.logisticRate === constants.MAXIMUM_LOGISTIC_RATE;
      globalParametersMaxed = globalParametersMaxed && moonMaxed;
    }

    const venusMaxed = this.getVenusScaleLevel() === this.max.venus;
    // Solo games with Venus needs Venus maxed to end the game.
    if (this.gameMode === 'solo' && this.gameOptions.expansions.venus) {
      return globalParametersMaxed && venusMaxed;
    }
    // Option "requiresVenusTrackCompletion" also makes maximizing Venus a game-end requirement
    if (this.gameOptions.expansions.venus && this.gameOptions.requiresVenusTrackCompletion) {
      return globalParametersMaxed && venusMaxed;
    }
    return globalParametersMaxed;
  }

  public lastSoloGeneration(): number {
    // Test builds only: lets a test run more generations than the game normally allows, so a
    // single seat can take a 32-step action. Production never sets these flags.
    const testOverride = Number(process.env.TM_TEST_LAST_SOLO_GENERATION);
    if (process.env.TM_TEST_BUILD === '1' && Number.isInteger(testOverride) && testOverride > 0) {
      return testOverride;
    }
    const options = this.gameOptions;
    if (options.automa.enabled) {
      return getAutomaMaxGeneration(options.expansions.prelude);
    }
    let lastGeneration = 14;
    if (options.expansions.prelude) {
      lastGeneration -= 2;
    }

    // Only add 2 more generations when using the track completion option
    // and not the solo TR option.
    if (options.expansions.moon) {
      if (!options.soloTR && options.requiresMoonTrackCompletion) {
        lastGeneration += 2;
      }
    }
    if (!options.soloTR && options.boardName === BoardName.AMAZONIS_PLANITIA) {
      lastGeneration += 1;
    }
    return lastGeneration;
  }

  public isSoloModeWin(): boolean {
    // Solo TR victory condition
    if (this.gameOptions.soloTR) {
      return this.players[0].terraformRating >= 63;
    }

    // Complete terraforming victory condition.
    if (!this.marsIsTerraformed()) {
      return false;
    }

    // Ares Extreme: Solo player must remove all unprotected hazards to win
    if (this.gameOptions.expansions.ares && this.gameOptions.aresExtremeVariant) {
      if (this.board.getUnprotectedHazards().length > 0) {
        return false;
      }
    }

    // This last conditional doesn't make much sense to me. It's only ever really used
    // on the client at components/GameEnd.ts. Which is probably why it doesn't make
    // obvious sense why when this generation is earlier than the last generation
    // of the game means "true, is solo mode win."
    return this.generation <= this.lastSoloGeneration();
  }

  public getAwardFundingCost(): number {
    const base = this.gameOptions.expansions.conglomerates ? 12 : 8;
    return base + (6 * this.fundedAwards.length);
  }

  public fundAward(player: IPlayer, award: IAward, payment?: Payment): void {
    if (this.allAwardsFunded()) {
      throw new Error('All awards already funded');
    }
    logFundedAward(this, player, award, payment);

    if (this.hasBeenFunded(award)) {
      throw new Error(award.name + ' cannot is already funded.');
    }
    this.fundedAwards.push({
      award: award,
      player: player,
    });
  }

  public hasBeenFunded(award: IAward): boolean {
    return this.fundedAwards.some(
      (fundedAward) => fundedAward.award.name === award.name,
    );
  }

  public allAwardsFunded(): boolean {
    // Awards are disabled for solo games, but not for a game against MarsBot.
    if (this.gameMode === 'solo') {
      return true;
    }

    return this.fundedAwards.length >= constants.MAX_AWARDS;
  }

  public allMilestonesClaimed(): boolean {
    // Milestones are disabled for solo games, but not for a game against MarsBot.
    if (this.gameMode === 'solo') {
      return true;
    }

    return this.claimedMilestones.length >= constants.MAX_MILESTONES;
  }

  // Turmoil More Parties Transhumanists P4: a random milestone/award compatible with this
  // game's board/expansions but not already in play, for the "swap in an unused one" action.
  // Lives here (rather than being imported directly by Transhumanists.ts) because
  // MilestoneAwardSelector/Milestones/Awards transitively import every card class, and Game.ts
  // is the only place in the turmoil-party dependency graph that can safely hold that import
  // without creating a circular-import crash (turmoil parties load before cards are fully
  // defined; Game.ts loads after).
  public getUnusedMilestoneCandidate(): IMilestone | undefined {
    const [candidateNames] = getCandidates(this.gameOptions);
    const inPlay = new Set(this.milestones.map((m) => m.name));
    const available = candidateNames.filter((name) => !inPlay.has(name));
    if (available.length === 0) {
      return undefined;
    }
    return milestoneManifest.createOrThrow(available[this.rng.nextInt(available.length)]);
  }

  public getUnusedAwardCandidate(): IAward | undefined {
    const [, candidateNames] = getCandidates(this.gameOptions);
    const inPlay = new Set(this.awards.map((a) => a.name));
    const available = candidateNames.filter((name) => !inPlay.has(name));
    if (available.length === 0) {
      return undefined;
    }
    return awardManifest.createOrThrow(available[this.rng.nextInt(available.length)]);
  }

  private playerHasPickedCorporationCard(player: IPlayer, corporationCard: ICorporationCard): void {
    player.pickedCorporationCard = corporationCard;
    // Timer could be previously enabled, enabling twice is reentrant safe
    player.timer.enable();
    if (this.players.every((p) => p.pickedCorporationCard !== undefined)) {
      // The starting hands are final, but no corporation has charged for them yet.
      if (this.initialResearch === 'choosing') {
        const beforePlay = this.serialize();
        // The current save owns the log and the players' contact and notification state.
        beforePlay.gameLog = [];
        for (const p of beforePlay.players) {
          delete p.user;
          delete p.owner;
          delete p.telegramID;
          delete p.lastNoticeMessageId;
          delete p.lastTurnNoticeKey;
          delete p.lastTurnReminderNoticeKey;
        }
        this.initialResearch = {beforePlay: structuredClone(beforePlay), answers: []};
      }
      this.playPickedCorporations();
    }
  }

  private playPickedCorporations(): void {
    for (const player of this.playersInGenerationOrder) {
      if (player.pickedCorporationCard !== undefined) {
        player.playCorporationCard(player.pickedCorporationCard);
      }
    }
  }

  public saveInitialChoice(playerId: PlayerId, input: InputResponse): void {
    const setup = this.initialResearch;
    if (setup === undefined) {
      return;
    }
    if (input.type !== 'initialCards') {
      if (setup === 'choosing') {
        return;
      }
      this.initialResearch = {...setup, answers: [...setup.answers, {playerId, input: structuredClone(input)}]};
    }
    this.save();
  }

  private selectInitialCards(player: IPlayer): PlayerInput {
    return new SelectInitialCards(player, (corporation: ICorporationCard) => {
      this.playerHasPickedCorporationCard(player, corporation);
      return undefined;
    });
  }

  public hasPassedThisActionPhase(player: IPlayer): boolean {
    return this.passedPlayers.has(player.id);
  }

  private setNextFirstPlayer() {
    const spaceWargamesOwner = this.getCardPlayerOrUndefined(CardName.SPACE_WARGAMES);
    if (spaceWargamesOwner) {
      const spaceWargames = spaceWargamesOwner.tableau.get(CardName.SPACE_WARGAMES);
      // This was set last generation hence the -1.
      if (spaceWargames?.generationUsed === this.generation - 1) {
        this.overrideFirstPlayer(spaceWargamesOwner);
        return;
      }
    }
    this.incrementFirstPlayer();
  }

  // Public for testing.
  public incrementFirstPlayer(): void {
    let firstIndex = this.playersPlusMarsBot.map(toID).indexOf(this.first.id);
    if (firstIndex === -1) {
      throw new Error('Didn\'t find player');
    }
    firstIndex = (firstIndex + 1) % this.playersPlusMarsBot.length;
    const first = this.playersPlusMarsBot[firstIndex];
    this.setFirstPlayer(first);
  }

  // Only used in the prelude The New Space Race and card Space Wargames.
  public overrideFirstPlayer(newFirstPlayer: IPlayer): void {
    if (newFirstPlayer.game.id !== this.id) {
      throw new Error(`player ${newFirstPlayer.id} is not part of this game`);
    }
    this.setFirstPlayer(newFirstPlayer);
  }

  public gotoInitialResearchPhase(): void {
    this.phase = Phase.RESEARCH;
    this.save();
    if (this.players.length === 1 && this.gameOptions.expansions.colonies) {
      this.players[0].production.add(Resource.MEGACREDITS, -2, {log: true});
    }
    this.offerStartingHands();
  }

  private offerStartingHands(): void {
    this.initialResearch = 'choosing';
    for (const player of this.players) {
      if (player.pickedCorporationCard === undefined && player.dealtCorporationCards.length > 0) {
        player.setWaitingFor(this.selectInitialCards(player));
      }
    }
    if (this.players.length === 1 && this.gameOptions.expansions.colonies) {
      this.defer(new RemoveColonyFromGame(this.players[0]));
    }
  }

  private restoreResearchOffers(): void {
    for (const player of this.players) {
      if (!this.hasResearched(player)) {
        player.runResearchPhase(true);
      }
    }
  }

  public gotoResearchPhase(): void {
    this.phase = Phase.RESEARCH;
    this.researchedPlayers.clear();
    if (this.additionalResearch === undefined) {
      this.save();
    }
    this.marsBot?.hooks.handleResearchPhase();
    this.players.forEach((player) => {
      player.runResearchPhase();
    });
    this.advanceAfterResearchIfReady();
    if (this.additionalResearch !== undefined) {
      this.save();
    }
  }

  public requestAdditionalResearch(): void {
    this.additionalResearch = {phase: this.phase, draftRound: this.draftRound, pending: true, exchangedPlayers: []};
  }

  /** Starts the extra phase after the triggering action and its effects finish. */
  public startAdditionalResearch(): void {
    if (this.additionalResearch?.pending !== true) {
      return;
    }
    this.additionalResearch.pending = false;
    if (this.gameOptions.draftVariant && this.gameMode !== 'solo') {
      this.gotoDraftPhase();
    } else {
      this.gotoResearchPhase();
    }
  }

  private gotoDraftPhase(): void {
    this.phase = Phase.DRAFTING;
    this.draftRound = 1;
    newStandardDraft(this).startDraft();
  }

  public gameIsOver(): boolean {
    if (this.gameMode === 'solo') {
      // Solo games continue until the designated generation end even if Mars is already terraformed
      return this.generation === this.lastSoloGeneration();
    }
    return this.marsBot?.hooks.isGameOver() ?? this.marsIsTerraformed();
  }

  public async finishAfterSurrender(): Promise<boolean> {
    const surrenderedPlayerCount = this.players.filter((player) => this.surrenderedPlayerIds.has(player.id)).length;
    if (this.phase === Phase.END || !isLastActivePlayerFinish(this.players.length, surrenderedPlayerCount)) {
      return false;
    }
    await this.gotoEndGame();
    return true;
  }

  public isDoneWithFinalProduction(): boolean {
    return this.phase === Phase.END || (this.gameIsOver() && this.phase === Phase.PRODUCTION);
  }

  private gotoProductionPhase(): void {
    captureEarlyGameStats(this);
    this.phase = Phase.PRODUCTION;
    this.passedPlayers.clear();
    this.someoneHasRemovedOtherPlayersPlants = false;
    this.players.forEach((player) => {
      player.colonies.cardDiscount = 0; // Iapetus reset hook
      player.runProductionPhase();
    });
    this.postProductionPhase();
  }

  private postProductionPhase(): void {
    this.drainQueue(() => {
      if (this.gameIsOver()) {
        this.log('Final greenery placement', (b) => b.forNotice());
        this.takeNextFinalGreeneryAction();
        return;
      } else {
        this.players.forEach((player) => {
          player.colonies.returnTradeFleets();
        });
      }

      // solar Phase Option
      this.phase = Phase.SOLAR;

      // Maybe spawn a new hazard on Mars every 3 generations
      if (this.gameOptions.expansions.ares && this.gameOptions.aresExtremeVariant && this.generation % 3 === 0) {
        const direction = Math.floor(this.rng.nextInt(2)) === 0 ? 'top' : 'bottom';
        const tileType = this.board.getOceanSpaces().length >= 3 ? TileType.EROSION_MILD : TileType.DUST_STORM_MILD;

        try {
          const space = AresHazards.randomlyPlaceHazard(this, tileType, direction);
          this.log('${0} placed at ${1}', (b) => b.tileType(tileType).space(space));
        } catch (e) {
          // #7734, the map is probably full.
          this.log('The map is full. No random hazard can be placed this generation.');
        }
      }

      if (this.gameOptions.solarPhaseOption && ! this.marsIsTerraformed()) {
        this.gotoWorldGovernmentTerraforming();
        return;
      }
      this.finishSolarPhase();
    });
  }

  private finishSolarPhase() {
    this.drainQueue(() => {
      ColoniesHandler.endGeneration(this);
      UnderworldExpansion.endGeneration(this);
      this.gotoTurmoilPhase();
    });
  }

  private gotoTurmoilPhase() {
    const turmoil = this.turmoil;
    if (turmoil === undefined) {
      this.startGeneration();
      return;
    }

    // this.phase = Phase.TURMOIL;
    this.inTurmoil = true;
    turmoil.runTurmoilPhase(this, () => {
      // The new government might have added actions.
      this.drainQueue(() => {
        this.inTurmoil = false;
        this.startGeneration();
      });
    });
  }

  private updatePlayerVPForTheGeneration(): void {
    this.players.forEach((player) => {
      player.victoryPointsByGeneration.push(player.getVictoryPoints().total);
    });
    this.marsBot?.hooks.updateVPForGeneration();
  }

  private updateGlobalsForTheGeneration(): void {
    if (!Array.isArray(this.globalsPerGeneration)) {
      this.globalsPerGeneration = [];
    }
    this.globalsPerGeneration.push({});
    const entry = this.globalsPerGeneration[this.globalsPerGeneration.length - 1];
    entry[GlobalParameter.TEMPERATURE] = this.temperature;
    entry[GlobalParameter.OXYGEN] = this.oxygenLevel;
    entry[GlobalParameter.OCEANS] = this.board.getOceanSpaces().length;
    if (this.gameOptions.expansions.venus) {
      entry[GlobalParameter.VENUS] = this.venusScaleLevel;
    }
    if (this.moonData) {
      entry[GlobalParameter.MOON_HABITAT_RATE] = this.moonData.habitatRate;
      entry[GlobalParameter.MOON_MINING_RATE] = this.moonData.miningRate;
      entry[GlobalParameter.MOON_LOGISTIC_RATE] = this.moonData.logisticRate;
    }
  }

  private startGeneration() {
    this.phase = Phase.INTERGENERATION;
    this.updatePlayerVPForTheGeneration();
    this.updateGlobalsForTheGeneration();

    this.generation++;
    this.cardsPlayedThisGeneration.clear();
    this.resourceRemovalBlockedThisGeneration = false;
    // High Orbit (fan): unlock every market row and refill any empty slots from the deck. A
    // JSON round-trip (game.save()/reload) turns an `undefined` array element into `null` --
    // see the Black Market/MutationMarkets crashes this exact gotcha caused before -- so both
    // are treated as "empty slot" (can't use `== null` here: eqeqeq forbids it).
    for (const row of this.highOrbitMarket) {
      row.locked = false;
      for (let i = 0; i < row.slots.length; i++) {
        if ((row.slots[i] === undefined || row.slots[i] === null) && this.highOrbitDeck.length > 0) {
          row.slots[i] = this.highOrbitDeck.pop();
        }
      }
    }
    this.log('Generation ${0}', (b) => b.forNewGeneration().number(this.generation));

    const marsBot = this.marsBot;
    if (marsBot?.isInstantWin()) {
      this.log('${0} wins! (Generation limit reached)', (b) => b.player(marsBot.player));
      this.gotoEndGame();
      return;
    }

    this.setNextFirstPlayer();

    this.players.forEach((player) => {
      player.hasIncreasedTerraformRatingThisGeneration = false;
      if (player.tableau.has(CardName.PRESERVATION_PROGRAM)) {
        player.preservationProgram = true;
      }
      player.trThisGeneration = 0;
      player.actionsTakenAtGenerationStart = player.actionsTakenThisGame;
      // Little Dutch Boy's blockade only lasts for the generation it was placed in.
      if (player.deltaProjectData) {
        player.deltaProjectData.blocked = false;
      }
      if (player.epsilonDampleData) {
        player.epsilonDampleData.blocked = false;
      }
    });

    if (this.gameOptions.draftVariant) {
      this.gotoDraftPhase();
    } else {
      this.gotoResearchPhase();
    }
  }

  /**
   * Resumes a game loaded from the database in the solar phase.
   *
   * Solar is persisted only while the first player is choosing the World Government Terraforming
   * action: every other step of the phase runs synchronously. Re-creating that input (or finishing
   * the generation when the option is off) is enough to continue the game.
   */
  public restoreSolarPhase(): void {
    if (this.gameOptions.solarPhaseOption && !this.marsIsTerraformed()) {
      this.worldGovernmentTerraforming();
    } else {
      this.finishSolarPhase();
    }
  }

  /**
   * Resumes a game loaded from the database in the intergeneration phase.
   *
   * startGeneration() sets this phase and then immediately moves on to drafting or research in the
   * same call, so a persisted game never means "the generation has not started yet": only the
   * opening prompt of the new generation is missing. Re-create it without advancing the generation
   * a second time.
   */
  public restoreIntergenerationPhase(): void {
    if (this.gameOptions.draftVariant) {
      this.gotoDraftPhase();
    } else {
      this.gotoResearchPhase();
    }
  }

  private gotoWorldGovernmentTerraforming() {
    this.worldGovernmentTerraforming();
  }

  public worldGovernmentTerraformingInput(player: IPlayer): OrOptions {
    const orOptions = new OrOptions()
      .setTitle('Select action for World Government Terraforming')
      .setButtonLabel('Confirm');
    if (this.getTemperature() < this.max.temperature) {
      orOptions.options.push(
        new SelectOption('Increase temperature', 'Increase')
          .annotate(GlobalParameter.TEMPERATURE)
          .andThen(() => {
            this.increaseTemperature(player, 1);
            return undefined;
          }),
      );
    }
    if (this.getOxygenLevel() < this.max.oxygen) {
      orOptions.options.push(
        new SelectOption('Increase oxygen', 'Increase')
          .annotate(GlobalParameter.OXYGEN)
          .andThen(() => {
            this.increaseOxygenLevel(player, 1);
            return undefined;
          }),
      );
    }
    if (this.canAddOcean()) {
      orOptions.options.push(
        new SelectSpace('Add an ocean', this.board.getAvailableSpacesForOcean(player))
          .annotate(GlobalParameter.OCEANS)
          .andThen((space) => {
            this.addOcean(player, space);
            return undefined;
          }),
      );
    }
    if (this.getVenusScaleLevel() < this.max.venus && this.gameOptions.expansions.venus) {
      orOptions.options.push(
        new SelectOption('Increase Venus scale', 'Increase').andThen(() => {
          this.increaseVenusScaleLevel(player, 1);
          return undefined;
        }),
      );
    }

    if (this.gameOptions.expansions.ares && this.gameOptions.aresExtremeVariant && this.gameMode === 'solo') {
      const unprotectedHazardSpaces = this.board.getUnprotectedHazards();

      if (unprotectedHazardSpaces.length > 0) {
        orOptions.options.push(
          new SelectSpace(
            'Remove an unprotected hazard',
            unprotectedHazardSpaces).andThen((space) => {
            space.tile = undefined;
            this.log('${0} (as World Government) removed a hazard tile', (b) => b.player(player));
            return undefined;
          }),
        );
      }
    }

    const moonData = this.moonData;
    if (moonData) {
      if (moonData.habitatRate < constants.MAXIMUM_HABITAT_RATE) {
        orOptions.options.push(
          new SelectOption('Increase the Moon habitat rate', 'Increase').andThen(() => {
            MoonExpansion.raiseHabitatRate(player, 1);
            return undefined;
          }),
        );
      }

      if (moonData.miningRate < constants.MAXIMUM_MINING_RATE) {
        orOptions.options.push(
          new SelectOption('Increase the Moon mining rate', 'Increase').andThen(() => {
            MoonExpansion.raiseMiningRate(player, 1);
            return undefined;
          }),
        );
      }

      if (moonData.logisticRate < constants.MAXIMUM_LOGISTIC_RATE) {
        orOptions.options.push(
          new SelectOption('Increase the Moon logistic rate', 'Increase').andThen(() => {
            MoonExpansion.raiseLogisticRate(player, 1);
            return undefined;
          }),
        );
      }
    }

    return orOptions;
  }

  public worldGovernmentTerraforming(): void {
    // Not `first`, since that can be MarsBot.
    const player = this.playersInGenerationOrder[0];
    const input = this.worldGovernmentTerraformingInput(player);
    player.setWaitingFor(input, () => {
      this.finishSolarPhase();
    });
  }

  public temporarySolarPhase(player: IPlayer, cb: () => void): void {
    // This temporarily changes the game phase to Solar so the current player does not
    // benefit from the global parameter change.
    const savedPhase = this.phase;
    this.phase = Phase.SOLAR;
    cb();

    this.defer(new SimpleDeferredAction(player, () => {
      this.phase = savedPhase;
      return undefined;
    }), Priority.BACK_OF_THE_LINE);
  }

  private allPlayersHavePassed(): boolean {
    for (const player of this.playersPlusMarsBot) {
      if (!this.hasPassedThisActionPhase(player)) {
        return false;
      }
    }
    return true;
  }

  public playerHasPassed(player: IPlayer): void {
    this.passedPlayers.add(player.id);
  }

  public hasResearched(player: IPlayer): boolean {
    return this.researchedPlayers.has(player.id);
  }

  public reopenResearchPhaseFor(player: IPlayer): void {
    if (!this.researchedPlayers.delete(player.id)) {
      throw new Error('Player has not completed research');
    }
  }

  public playerIsFinishedWithResearchPhase(player: IPlayer): void {
    this.deferredActions.runAllFor(player, () => {
      this.researchedPlayers.add(player.id);
      // Initial corporation setup also completes through this callback, one corporation at a time.
      const purchasing = this.generation > 1 || this.additionalResearch !== undefined;
      if (purchasing) {
        player.clearResearchOffer();
      }
      this.advanceAfterResearchIfReady();
      if (purchasing && this.researchedPlayers.size > 0) {
        this.save();
      }
    });
  }

  private advanceAfterResearchIfReady(): void {
    if (this.researchedPlayers.size !== this.players.length) {
      return;
    }
    this.researchedPlayers.clear();
    if (this.additionalResearch !== undefined) {
      this.phase = this.additionalResearch.phase;
      this.draftRound = this.additionalResearch.draftRound;
      this.additionalResearch = undefined;
      this.activePlayer.takeAction();
      return;
    }
    if (this.turmoil?.parliament?.opening) {
      this.turmoil.parliament.elect(this, () => this.startActionPhase());
      return;
    }
    this.startActionPhase();
  }

  private startActionPhase(): void {
    this.initialResearch = undefined;
    this.phase = Phase.ACTION;
    this.passedPlayers.clear();
    this.potentiallyChangeFirstPlayer();
    if (this.skipGeneration1Actions) {
      this.skipGeneration1Actions = false;
      this.gotoProductionPhase();
      return;
    }
    this.startActionsForPlayer(this.first);
  }

  public getPlayerBefore(player: IPlayer): IPlayer {
    const playerIndex = this.playersPlusMarsBot.indexOf(player);
    if (playerIndex === -1) {
      throw new Error(`Player ${player.id} not in game ${this.id}`);
    }

    // Go to the end of the array if stand at the start
    return this.playersPlusMarsBot[(playerIndex === 0) ? this.playersPlusMarsBot.length - 1 : playerIndex - 1];
  }

  public getPlayerAfter(player: IPlayer): IPlayer {
    const playerIndex = this.playersPlusMarsBot.indexOf(player);

    if (playerIndex === -1) {
      throw new Error(`Player ${player.id} not in game ${this.id}`);
    }

    // Go to the beginning of the array if we reached the end
    return this.playersPlusMarsBot[(playerIndex + 1 >= this.playersPlusMarsBot.length) ? 0 : playerIndex + 1];
  }

  public playerIsFinishedTakingActions(): void {
    this.drainQueue(() => {
      this.inputsThisRound = 0;

      // This next section can be done more simply.
      if (this.allPlayersHavePassed()) {
        this.gotoProductionPhase();
        return;
      }

      const nextPlayer = this.getPlayerAfter(this.activePlayer);
      if (!this.hasPassedThisActionPhase(nextPlayer)) {
        this.startActionsForPlayer(nextPlayer);
      } else {
        // Recursively find the next player
        this.activePlayer = nextPlayer;
        this.playerIsFinishedTakingActions();
      }
    });
  }

  private async gotoEndGame(): Promise<void> {
    // Log id or cloned game id
    if (this.clonedGamedId !== undefined && this.clonedGamedId.startsWith('#')) {
      const clonedGamedId = this.clonedGamedId;
      this.log('This game was a clone from game ${0}', (b) => b.rawString(clonedGamedId));
    } else {
      const id = this.id;
      this.log('This game id was ${0}', (b) => b.rawString(id));
    }

    const surrenderedPlayerCount = this.players.filter((player) => this.surrenderedPlayerIds.has(player.id)).length;
    const lastActivePlayerFinish = isLastActivePlayerFinish(this.players.length, surrenderedPlayerCount);
    const sharedRemainingPlaceRange = lastActivePlayerFinish ? getSharedRemainingPlaceRange(this.players.length) : undefined;
    const rankedScores = this.players.map((player) => {
      const corporation = player.playedCards.filter(isICorporationCard).map(toName).join('|');
      const vpb = player.getVictoryPoints();
      const completionOutcome = this.surrenderedPlayerIds.has(player.id) ? 'surrendered' as const : 'completed' as const;
      return {
        player,
        corporation,
        completionOutcome,
        shareRemainingPlaces: lastActivePlayerFinish && completionOutcome === 'surrendered',
        vp: vpb.total,
        megacredits: player.megaCredits,
        vpb,
      };
    }).sort(compareCompletionRank);

    const scores: Array<Score> = [];
    rankedScores.forEach((entry, idx) => {
      const previous = rankedScores[idx - 1];
      const place = entry.shareRemainingPlaces ? sharedRemainingPlaceRange?.place : previous !== undefined && hasSameCompletionRank(previous, entry) ?
        scores[idx - 1].place :
        idx + 1;
      scores.push({
        corporation: entry.corporation,
        playerName: entry.player.name,
        user: entry.player.user,
        soloWin: this.gameMode === 'solo' ? this.isSoloModeWin() : undefined,
        place,
        placeFrom: entry.shareRemainingPlaces ? sharedRemainingPlaceRange?.placeFrom : undefined,
        placeTo: entry.shareRemainingPlaces ? sharedRemainingPlaceRange?.placeTo : undefined,
        playerScore: entry.vpb.total,
        megacredits: entry.player.megaCredits,
        victoryPointsBreakdown: entry.vpb,
        earlyGameStats: entry.player.earlyGameStats,
      });
    });

    if (this.engine !== undefined) {
      this.phase = Phase.END;
      this.engine.notifier.gameEnded?.(this.id);
      await this.engine.persistence.save(this.serialize());
      this.engine.persistence.markCompleted?.(this.id);
      return;
    }
    if (this.simulationMode) {
      this.phase = Phase.END;
      return;
    }
    const {Database} = require('./database/Database') as DatabaseModule;
    Database.getInstance().saveGameResults(this.id, this.players.length, this.generation, this.gameOptions, scores);
    // The game is ending, so remove turn notices that no longer match any live turn,
    // and tell turn-based players in Telegram that the game is over.
    const telegram = this.gameOptions.turnBasedGame === true && this.players.some((player) => player.telegramID) ?
      require('./TelegramBot') as typeof import('./TelegramBot') : undefined;
    for (const player of this.players) {
      player.clearTelegramTurnNotices();
      if (telegram !== undefined && player.telegramID) {
        void telegram.sendGameEndNotice({
          name: player.name,
          id: player.id,
          telegramID: player.telegramID,
          lastNoticeMessageId: player.lastNoticeMessageId,
          lastTurnNoticeKey: player.lastTurnNoticeKey,
          game: player.game,
        });
      }
    }
    this.phase = Phase.END;
    const {GameLoader} = require('./database/GameLoader') as GameLoaderModule;
    const gameLoader = GameLoader.getInstance();
    await gameLoader.saveGame(this);
    await gameLoader.completeGame(this);
  }

  // Part of final greenery placement.
  public canPlaceGreenery(player: IPlayer): boolean {
    return !this.donePlayers.has(player.id) &&
            player.plants >= player.plantsNeededForGreenery &&
            this.board.getAvailableSpacesForGreenery(player).length > 0;
  }

  // Called when a player cannot or chose not to place any more greeneries.
  public playerIsDoneWithGame(player: IPlayer): void {
    this.donePlayers.add(player.id);
    // Go back in to find someone else to play final greeneries.
    this.takeNextFinalGreeneryAction();
  }

  /**
   * Find the next player who might be able to place a final greenery and ask them.
   *
   * If nobody can add a greenery, end the game.
   */
  public /* for testing */ takeNextFinalGreeneryAction(): void {
    for (const player of this.playersPlusMarsBotInGenerationOrder) {
      if (this.donePlayers.has(player.id)) {
        continue;
      }

      if (this.marsBot?.player === player) {
        this.marsBot.hooks.handleFinalGreenery();
        return;
      }

      // You many not place greeneries in solo mode unless you have already won the game
      // (e.g. completed global parameters, reached TR63.)
      if (this.gameMode === 'solo' && !this.isSoloModeWin()) {
        this.log('Final greenery phase is skipped since you did not complete the win condition.', (b) => b.forNotice());
        continue;
      }

      if (this.canPlaceGreenery(player)) {
        this.activePlayer = player;
        this.save();
        player.takeActionForFinalGreenery();
        return;
      } else if (player.getWaitingFor() !== undefined) {
        return;
      } else {
        this.donePlayers.add(player.id);
      }
    }
    this.resolveEndOfGameCardEffects();
  }

  /**
   * Hook for cards with a forced one-shot effect that must resolve after the final greenery
   * phase concludes for every player, but before end-of-game scoring runs -- e.g. idesOfMars'
   * Hidden City ("place a City on Mars" as the very last tile placement of the game). See
   * ICard.onFinalGreeneryPlacementComplete for the contract cards implement against this.
   *
   * This mirrors the drain-then-check idiom used just above in takeNextFinalGreeneryAction and
   * in postProductionPhase: cards are expected to queue their work via `player.defer(...)`
   * rather than act synchronously, so this may need to run more than once as those deferred
   * actions (which can require real player input, e.g. choosing a space) drain one at a time.
   */
  private resolveEndOfGameCardEffects(): void {
    if (this.deferredActions.length > 0) {
      this.deferredActions.runAll(() => this.resolveEndOfGameCardEffects());
      return;
    }

    this.triggerForAllCards((p, c) => c.onFinalGreeneryPlacementComplete?.(p));

    if (this.deferredActions.length > 0) {
      this.deferredActions.runAll(() => this.resolveEndOfGameCardEffects());
      return;
    }

    this.updatePlayerVPForTheGeneration();
    this.updateGlobalsForTheGeneration();
    this.gotoEndGame();
  }

  private startActionsForPlayer(player: IPlayer) {
    this.activePlayer = player;
    player.actionsTakenThisGame++;
    player.actionsTakenThisRound = 0;

    if (this.marsBot?.hooks.handleStartActions(player)) {
      return;
    }
    // Turmoil More Parties Bureaucrats P2: this is the one place in the codebase that fires
    // exactly once per player turn (not once per action, and not re-entered by the various
    // deferred-action/prelude/CEO loops inside Player.takeAction) -- see TurmoilHandler.
    TurmoilHandler.applyOnTurnStartEffect(player);

    player.takeAction();
  }

  /**
   * Whether this game's Venus track is configured by the game itself (Venus Phase 2's extended
   * track, or a custom board's own track) rather than a map's printed track.
   */
  private usesConfiguredVenusTrack(): boolean {
    return this.gameOptions.expansions.venusPhase2 || (this.gameOptions.globalParameters !== undefined && !this.hasEpicTrackOverrides());
  }

  /** An EPIC switch on a printed board leaves its other tracks and bonuses intact. */
  private hasEpicTrackOverrides(): boolean {
    return this.gameOptions.boardName !== BoardName.CUSTOM && this.gameOptions.epicOptions !== undefined && this.gameOptions.globalParameters !== undefined;
  }

  /**
   * Venus steps between two levels: a printed track uses 2% up to 30 and 1% above it (Amazonis
   * Planitia runs to 33), while a configured track keeps its own step (Venus Phase 2's 30-60 track).
   */
  private venusTrackStepsBetween(from: number, to: number): number {
    return this.usesConfiguredVenusTrack() ? (to - from) / this.parameters.venus.step : venusStepsBetween(from, to);
  }

  /** The Venus level after moving `steps` steps, on this game's track. */
  private venusLevelAfterTrackSteps(level: number, steps: number): number {
    return this.usesConfiguredVenusTrack() ?
      Math.max(this.parameters.venus.min, level + steps * this.parameters.venus.step) :
      venusLevelAfterSteps(level, steps);
  }

  /**
   * Grants the track bonuses crossed when a parameter rises from `from` to `to`: a game with
   * its own configured tracks (custom boards) uses those bonuses, otherwise the map's printed
   * tracks apply.
   */
  private grantParameterTrackBonuses(player: IPlayer, type: keyof GlobalParameterTracks, from: number, to: number): void {
    if (this.gameOptions.globalParameters === undefined || this.hasEpicTrackOverrides()) {
      grantGlobalParameterTrackBonuses(player, type, from, to);
      return;
    }
    this.applyParameterBonuses(player, this.parameters[type].bonuses, from, to);
  }

  /**
   * Fire each global-parameter bonus whose threshold is newly crossed when a track rises
   * from `from` to `to`. `ocean` and `temperature` bonuses (board effects / parameter chains)
   * always fire; `heatProduction` / `card` / `tr` bonuses are player rewards and are
   * suppressed during the solar (World Government) phase, matching the original hardcoded rules.
   */
  private applyParameterBonuses(player: IPlayer, bonuses: ReadonlyArray<ParameterBonus>, from: number, to: number): void {
    for (const bonus of bonuses) {
      if (from >= bonus.value || to < bonus.value) {
        continue;
      }
      switch (bonus.kind) {
      case 'ocean':
        this.defer(new PlaceOceanTile(player, {title: 'Select space for ocean from temperature increase'}));
        break;
      case 'temperature':
        this.increaseTemperature(player, 1);
        break;
      case 'heatProduction':
        if (this.phase !== Phase.SOLAR) {
          player.production.add(Resource.HEAT, bonus.amount, {log: true});
        }
        break;
      case 'card':
        if (this.phase !== Phase.SOLAR) {
          player.drawCard(bonus.amount);
        }
        break;
      case 'tr':
        if (this.phase !== Phase.SOLAR) {
          player.increaseTerraformRating(bonus.amount);
        }
        break;
      }
    }
  }

  /* Logs a global parameter increase, attributed to World Government during the solar phase. */
  private logGlobalParameterIncrease(player: IPlayer, steps: number, icon: string): void {
    if (this.phase === Phase.SOLAR) {
      this.log('${0} (as World Government) +${1} ' + icon, (b) => b.player(player).number(steps));
    } else {
      this.log('${0} +${1} ' + icon, (b) => b.player(player).number(steps));
    }
  }

  public increaseOxygenLevel(player: IPlayer, increments: -2 | -1 | 1 | 2): void {
    const {min, step} = this.parameters.oxygen;
    if (this.oxygenLevel >= this.max.oxygen) {
      return undefined;
    }

    // PoliticalAgendas Reds P3 && Magnetic Field Stimulation Delays hook
    if (increments < 0) {
      const before = this.oxygenLevel;
      this.oxygenLevel = Math.max(min, before + increments * step);
      this.recordReplayGlobalEffect(player, GlobalParameter.OXYGEN, (this.oxygenLevel - before) / step);
      return undefined;
    }

    const steps = Math.min(increments, (this.max.oxygen - this.oxygenLevel) / step);
    this.triggerForAllCards((owner, card) => card.onGlobalParameterIncreaseByAnyPlayer?.(owner, player, GlobalParameter.OXYGEN, steps));
    const newOxygenLevel = this.oxygenLevel + steps * step;
    this.logGlobalParameterIncrease(player, steps, ':g:oxygen:');

    if (this.phase !== Phase.SOLAR) {
      TurmoilHandler.onGlobalParameterIncrease(player, GlobalParameter.OXYGEN, steps);
      player.onGlobalParameterIncrease(GlobalParameter.OXYGEN, steps);
      player.increaseTerraformRating(steps);
    }

    this.grantParameterTrackBonuses(player, 'oxygen', this.oxygenLevel, newOxygenLevel);

    this.oxygenLevel = newOxygenLevel;
    this.recordReplayGlobalEffect(player, GlobalParameter.OXYGEN, steps);

    AresHandler.ifAres(this, (aresData) => {
      AresHandler.onOxygenChange(this, aresData);
    });
  }

  public getOxygenLevel(): number {
    return this.oxygenLevel;
  }

  public increaseVenusScaleLevel(player: IPlayer, increments: -1 | 1 | 2 | 3): number {
    if (this.venusScaleLevel >= this.max.venus) {
      return 0;
    }

    // PoliticalAgendas Reds P3 hook
    if (increments === -1) {
      const before = this.venusScaleLevel;
      this.venusScaleLevel = this.venusLevelAfterTrackSteps(this.venusScaleLevel, increments);
      this.recordReplayGlobalEffect(player, GlobalParameter.VENUS, -this.venusTrackStepsBetween(this.venusScaleLevel, before));
      return -1;
    }

    // Literal typing makes |increments| a const
    const steps = Math.min(increments, this.venusTrackStepsBetween(this.venusScaleLevel, this.max.venus));
    this.triggerForAllCards((owner, card) => card.onGlobalParameterIncreaseByAnyPlayer?.(owner, player, GlobalParameter.VENUS, steps));
    const newValue = this.venusLevelAfterTrackSteps(this.venusScaleLevel, steps);
    this.logGlobalParameterIncrease(player, steps, ':g:venus:');

    this.grantParameterTrackBonuses(player, 'venus', this.venusScaleLevel, newValue);

    if (this.phase !== Phase.SOLAR) {
      if (this.gameOptions.altVenusBoard) {
        const minimalBaseline = Math.max(this.venusScaleLevel, constants.ALT_VENUS_MINIMUM_BONUS);
        // Alt-Venus-board's own art/resource ramp is pinned to the official 0-30 track -- capped
        // at MAX_VENUS_SCALE (not the game's own maximum) so Venus Phase 2's extended 30-60 track
        // doesn't triple the resources granted or push the "reached max" wild-resource bonus out to 60.
        const altVenusCap = Math.min(this.max.venus, constants.MAX_VENUS_SCALE);
        const maximumBaseline = Math.min(newValue, altVenusCap);
        const standardResourcesGranted = Math.max(venusStepsBetween(minimalBaseline, maximumBaseline), 0);

        // Only fire once, on the raise that actually reaches the cap -- without the "was below
        // it before" half, every further raise past 30 (now possible with Venus Phase 2's
        // extended track) would re-grant the wild resource, since newValue stays >= the cap.
        const grantWildResource = this.venusScaleLevel < altVenusCap && newValue >= altVenusCap;
        if (grantWildResource || standardResourcesGranted > 0) {
          this.defer(new GrantVenusAltTrackBonusDeferred(player, standardResourcesGranted, grantWildResource));
        }
      }
      for (const card of player.playedCards) {
        card.onGlobalParameterIncrease?.(player, GlobalParameter.VENUS, steps);
      }
      if (this.exploitationOfVenusInEffect) {
        player.stock.add(Resource.MEGACREDITS, steps * 2, {log: true, from: {card: CardName.EXPLOITATION_OF_VENUS}});
      }
      TurmoilHandler.onGlobalParameterIncrease(player, GlobalParameter.VENUS, steps);
      player.onGlobalParameterIncrease(GlobalParameter.VENUS, steps);
      player.increaseTerraformRating(steps);
    }

    // Check for Aphrodite corporation
    const aphrodite = this.players.find((player) => player.tableau.has(CardName.APHRODITE));
    if (aphrodite !== undefined) {
      aphrodite.stock.add(Resource.MEGACREDITS, 2 * steps, {log: true, from: {card: CardName.APHRODITE}});
    }

    this.venusScaleLevel = newValue;
    this.recordReplayGlobalEffect(player, GlobalParameter.VENUS, steps);

    return steps;
  }

  public getVenusScaleLevel(): number {
    return this.venusScaleLevel;
  }

  public increaseTemperature(player: IPlayer, increments: -2 | -1 | 1 | 2 | 3, options?: {log?: boolean}): undefined {
    const {min, step} = this.parameters.temperature;
    if (this.temperature >= this.max.temperature) {
      return undefined;
    }

    if (increments === -2 || increments === -1) {
      const before = this.temperature;
      this.temperature = Math.max(min, before + increments * step);
      this.recordReplayGlobalEffect(player, GlobalParameter.TEMPERATURE, (this.temperature - before) / step);
      return undefined;
    }

    const steps = Math.min(increments, (this.max.temperature - this.temperature) / step);
    this.triggerForAllCards((owner, card) => card.onGlobalParameterIncreaseByAnyPlayer?.(owner, player, GlobalParameter.TEMPERATURE, steps));
    const newTemperature = this.temperature + steps * step;
    if (options?.log !== false) {
      this.logGlobalParameterIncrease(player, steps, ':g:temp:');
    }

    if (this.phase !== Phase.SOLAR) {
      for (const card of player.playedCards) {
        card.onGlobalParameterIncrease?.(player, GlobalParameter.TEMPERATURE, steps);
      }
      player.onGlobalParameterIncrease(GlobalParameter.TEMPERATURE, steps);
      TurmoilHandler.onGlobalParameterIncrease(player, GlobalParameter.TEMPERATURE, steps);
      player.increaseTerraformRating(steps);
    }

    this.grantParameterTrackBonuses(player, 'temperature', this.temperature, newTemperature);

    this.temperature = newTemperature;
    this.recordReplayGlobalEffect(player, GlobalParameter.TEMPERATURE, steps);

    AresHandler.ifAres(this, (aresData) => {
      AresHandler.onTemperatureChange(this, aresData);
    });
    UnderworldExpansion.onTemperatureChange(this, steps);
    return undefined;
  }

  public getTemperature(): number {
    return this.temperature;
  }

  public getGeneration(): number {
    return this.generation;
  }

  public getPassedPlayers():Array<Color> {
    const passedPlayersColors: Array<Color> = [];
    this.passedPlayers.forEach((player) => {
      passedPlayersColors.push(this.getPlayerById(player).color);
    });
    return passedPlayersColors;
  }

  // addTile applies to the Mars board, but not the Moon board, see MoonExpansion.addTile for placing
  // a tile on The Moon.
  public addTile(player: IPlayer, space: Space, tile: Tile, options?: {logPlacement?: boolean; placementBonuses?: boolean}): void {
    // Part 1, basic validation checks.

    // Land claim a player can claim land for themselves
    if (space.player !== undefined && space.player !== player) {
      throw new Error('This space is land claimed by ' + space.player.name);
    }

    if (!MarsBoard.canCover(space, tile)) {
      throw new Error('Selected space is occupied: ' + space.id);
    }

    // Oceans are not subject to Ares adjacency production penalties.
    const subjectToHazardAdjacency = tile.tileType !== TileType.OCEAN;

    AresHandler.ifAres(this, () => {
      AresHandler.assertCanPay(player, space, subjectToHazardAdjacency);
    });

    // Part 2. Collect additional fees.
    // Adjacency costs are before the hellas ocean tile because this is a mandatory cost.
    AresHandler.ifAres(this, () => {
      AresHandler.payAdjacencyAndHazardCosts(player, space, subjectToHazardAdjacency);
    });

    TurmoilHandler.resolveTilePlacementCosts(player);

    // Part 3. Setup for bonuses
    const initialTileType = space.tile?.tileType;
    const coveringExistingTile = space.tile !== undefined;
    const reservedForPlayer = space.player === player;

    // Part 4. Place the tile
    this.simpleAddTile(player, space, tile, options);

    // Part 5. Collect the bonuses
    if (this.phase !== Phase.SOLAR && !player.isMarsBot) {
      if (this.gameOptions.epicOptions?.planetaryTracks && countsForMars(space)) {
        requestEpicStep(player, Tag.MARS);
      }
      if (options?.placementBonuses !== false) {
        this.grantPlacementBonuses(player, space, coveringExistingTile);
      }
      this.grantTilePlacementBonuses(player, space, reservedForPlayer);

      AresHandler.ifAres(this, (aresData) => {
        AresHandler.maybeIncrementMilestones(aresData, player, space, hazardSeverity(initialTileType));
      });

      if (this.gameOptions.boardName === BoardName.HOLLANDIA) {
        const spaces = this.board.spaces.filter(Board.ownedBy(player));
        const [inside, outside] = partition(spaces, ((space) => space.spaceType === SpaceType.DEFLECTION_ZONE));
        player.withinDeflectionZone = inside.length > 0 && outside.length === 0;
      }
    } else if (this.phase === Phase.SOLAR) {
      // This still applies during the solar phase, but only rewards the
      // bonus for tile owners.
      AresHandler.ifAres(this, () => {
        AresHandler.earnAdjacencyBonuses(player, space);
      });
      space.player = undefined;
    }

    // Clear out underworld components.
    UnderworldExpansion.onTilePlaced(this, space);

    // Rob Antilles (Sedimentary Rocks): get 3 M€ when a City tile is placed over a Sediment
    // tile. This is generic (not gated to Sedimentary Rocks' own action) because the covering
    // City tile can come from any card or the City standard project -- see
    // MarsBoard.getAvailableSpacesForCity and MarsBoard.canCover for the placement side of this.
    if (initialTileType === TileType.SEDIMENT && space.tile?.tileType === TileType.CITY) {
      player.stock.add(Resource.MEGACREDITS, 3, {log: true});
      this.log('${0} gained 3 M€ for placing a City tile over a Sediment tile', (b) => b.player(player));
    }

    // Energy Harvest tracks whether a player's most recent action placed a greenery.
    if (space.tile !== undefined && space.player === player && GREENERY_TILES.has(space.tile.tileType)) {
      player.lastGreeneryActionNumber = player.actionsTakenThisGame + 1;
    }

    this.triggerForAllCards((p, c) => c.onTilePlaced?.(p, player, space, BoardType.MARS));
    if (this.marsBot?.player === player) {
      this.marsBot.hooks.handleTilePlaced(space);
    }

    if (initialTileType !== undefined) {
      AresHandler.ifAres(this, () => {
        AresHandler.grantBonusForRemovingHazard(player, initialTileType);
      });
    }

    // Turmoil Greens ruling policy
    PartyHooks.applyGreensRulingPolicy(player, space);
  }

  public triggerForAllCards(f: (cardOwner: IPlayer, card: ICard) => void) {
    for (const p of this.playersInGenerationOrder) {
      for (const playedCard of p.tableau) {
        f(p, playedCard);
      }
    }
  }

  public grantPlacementBonuses(player: IPlayer, space: Space, coveringExistingTile: boolean = false) {
    if (!coveringExistingTile) {
      this.grantSpaceBonusesAsPlacement(player, space);
    }

    const adjacentOceanCount = this.board.getAdjacentSpaces(space).filter(Board.isOceanSpace).length;
    const oceanAdjacencyBonus = adjacentOceanCount * player.oceanBonus;
    if (oceanAdjacencyBonus > 0) {
      player.stock.add(Resource.MEGACREDITS, oceanAdjacencyBonus);
      this.log('${0} gained ${1}:r:mc: from ${2}:g:ocean:', (b) => b.player(player).number(oceanAdjacencyBonus).number(adjacentOceanCount));
    }
  }

  /**
   * Bonuses that only apply when a tile is actually placed.
   *
   * Mars Nomads moves a token rather than placing a tile, so it collects the placement
   * bonuses above without these.
   */
  private grantTilePlacementBonuses(player: IPlayer, space: Space, reservedForPlayer: boolean) {
    // TODO(kberg): these might not apply for some bonuses, e.g. Frontier Town.
    // https://boardgamegeek.com/thread/3344366/article/44658730#44658730
    AresHandler.ifAres(this, () => {
      AresHandler.earnAdjacencyBonuses(player, space);
    });

    TurmoilHandler.resolveTilePlacementBonuses(player, space.spaceType);

    if (reservedForPlayer) {
      // Cards that pay out when a tile is placed on a space reserved for this player
      // (e.g. Arcadian Communities and its Rebalanced variant).
      for (const card of player.tableau) {
        card.onReservedSpacePlaced?.(player, space);
      }
    }

    if (space.undergroundResources === 'place6mc') {
      this.defer(new GainResourcesDeferred(player, Resource.MEGACREDITS, {count: 6}));
    }
  }

  public simpleAddTile(player: IPlayer, space: Space, tile: Tile, options?: {logPlacement?: boolean}) {
    space.tile = tile;
    if (tile.tileType === TileType.OCEAN) {
      space.player = undefined;
    } else {
      space.player = player;
    }
    if (options?.logPlacement !== false) {
      LogHelper.logTilePlacement(player, space, tile.tileType);
    }
  }

  public grantSpaceBonuses(player: IPlayer, space: Space, onStandardResource?: (resource: Resource) => void) {
    const bonuses = MultiSet.from(space.bonus);
    bonuses.forEachMultiplicity((count: number, bonus: SpaceBonus) => {
      this.grantSpaceBonus(player, bonus, count, {space, onStandardResource});
    });
  }

  public grantSpaceBonusesAsPlacement(player: IPlayer, space: Space) {
    this.grantSpaceBonuses(player, space, (resource) => {
      this.triggerForAllCards((p, c) => c.onStandardResourcePlacementBonus?.(p, player, space, resource));
    });
  }

  public grantSpaceBonus(
    player: IPlayer,
    spaceBonus: SpaceBonus,
    count: number = 1,
    {space, onStandardResource}: {space?: Space, onStandardResource?: (resource: Resource) => void} = {},
  ) {
    switch (spaceBonus) {
    case SpaceBonus.DRAW_CARD:
      player.drawCard(count);
      break;
    case SpaceBonus.PLANT:
      player.stock.add(Resource.PLANTS, count, {log: true});
      break;
    case SpaceBonus.STEEL:
      player.stock.add(Resource.STEEL, count, {log: true});
      break;
    case SpaceBonus.TITANIUM:
      player.stock.add(Resource.TITANIUM, count, {log: true});
      break;
    case SpaceBonus.HEAT:
      player.stock.add(Resource.HEAT, count, {log: true});
      break;
    case SpaceBonus.MEGACREDITS:
      player.stock.add(Resource.MEGACREDITS, count, {log: true});
      break;
    case SpaceBonus.OCEAN:
      // Hellas special requirements ocean tile
      const oceanCost = this.gameOptions.customBoard?.placementBonusCosts?.ocean ?? constants.HELLAS_BONUS_OCEAN_COST;
      const title = 'Select how to pay for placement bonus ocean';
      if (!this.canAddOcean()) {
        this.defer(new SelectPaymentDeferred(player, oceanCost, {title}));
      } else if (player.canAfford(oceanCost)) {
        this.defer(new SelectPaymentDeferred(player, oceanCost, {title}))
          .andThen(() => {
            this.defer(new PlaceOceanTile(player, {title: 'Select space for ocean from placement bonus'}));
            return undefined;
          });
      } else {
        // The Hellas south-pole fee is a placement effect, so the bonus ocean's
        // adjacency income may fund it. Choose an ocean space that covers the fee,
        // place it first, then charge the fee.
        const redsTax = PartyHooks.reds01PolicyInEffect(player) ? constants.REDS_RULING_POLICY_COST : 0;
        const initialOceanBonus = space === undefined ? 0 : this.board.getAdjacentSpaces(space).filter(Board.isOceanSpace).length * player.oceanBonus;
        const affordableSpaces = this.board.getAvailableSpacesForOcean(player).filter((oceanSpace) =>
          player.megaCredits + initialOceanBonus + this.board.megacreditsFromOceanPlacement(player, oceanSpace) >= oceanCost + redsTax);
        if (affordableSpaces.length > 0) {
          this.defer(new PlaceOceanTile(player, {spaces: affordableSpaces, title: 'Select space for ocean from placement bonus'}))
            .andThen(() => {
              this.defer(new SelectPaymentDeferred(player, oceanCost, {title}));
              return undefined;
            });
        } else {
          this.defer(new SelectPaymentDeferred(player, oceanCost, {title}))
            .andThen(() => {
              this.defer(new PlaceOceanTile(player, {title: 'Select space for ocean from placement bonus'}));
              return undefined;
            });
        }
      }
      break;
    case SpaceBonus.MICROBE:
      this.defer(new AddResourcesToCard(player, CardResource.MICROBE, {count: count}));
      break;
    case SpaceBonus.ANIMAL:
      this.defer(new AddResourcesToCard(player, CardResource.ANIMAL, {count: count}));
      break;
    case SpaceBonus.DATA:
      this.defer(new AddResourcesToCard(player, CardResource.DATA, {count: count}));
      break;
    case SpaceBonus.ENERGY_PRODUCTION:
      player.production.add(Resource.ENERGY, count, {log: true});
      break;
    case SpaceBonus.SCIENCE:
      this.defer(new AddResourcesToCard(player, CardResource.SCIENCE, {count: count}));
      break;
    case SpaceBonus.TEMPERATURE:
      this.defer(new SelectPaymentDeferred(
        player,
        this.gameOptions.customBoard?.placementBonusCosts?.temperature ?? constants.VASTITAS_BOREALIS_NOVA_BONUS_TEMPERATURE_COST,
        {title: 'Select how to pay for placement bonus temperature'}))
        .andThen((payment) => {
          if (paymentTotal(payment) > 0) {
            const paid = Payment.toLogString(payment);
            if (space === undefined) {
              this.log('${0} paid for the temperature placement bonus [ ${1} ]', (b) => b.player(player).markdown(paid));
            } else {
              this.log('${0} paid for the temperature placement bonus at ${1} [ ${2} ]', (b) => b.player(player).space(space).markdown(paid));
            }
          }
          return this.increaseTemperature(player, 1);
        });
      break;
    case SpaceBonus.ENERGY:
      player.stock.add(Resource.ENERGY, count, {log: true});
      break;
    case SpaceBonus.ASTEROID:
      this.defer(new AddResourcesToCard(player, CardResource.ASTEROID, {count: count}));
      break;
    case SpaceBonus.DELEGATE:
      if (this.turmoil) {
        this.defer(new SendDelegateToArea(player, undefined, {count}));
      }
      break;
    case SpaceBonus.COLONY:
      this.defer(new SelectPaymentDeferred(
        player,
        this.gameOptions.customBoard?.placementBonusCosts?.colony ?? constants.TERRA_CIMMERIA_COLONY_COST,
        {title: 'Select how to pay for building a colony'}))
        .andThen(() => this.defer(new BuildColony(player)));
      break;
    case SpaceBonus.FLOATER:
      this.defer(new AddResourcesToCard(player, CardResource.FLOATER, {count: count}));
      break;
    case SpaceBonus.STANDARD_RESOURCE: {
      const gainStandardResource = (resource: Resource) => {
        player.stock.add(resource, 1, {log: true});
        onStandardResource?.(resource);
        return undefined;
      };
      if (player.lastCardPlayed) {
        const lastCardPlayed = player.tableau.get(player.lastCardPlayed);
        // Mining cards treat this bonus as the steel or titanium production the player chose.
        if (lastCardPlayed instanceof MiningCard) {
          const miningResource = lastCardPlayed.bonusResource?.[0];
          if (miningResource !== undefined) {
            gainStandardResource(miningResource);
            break;
          }
        }
      }

      // A space has this bonus at most once. If one ever has more, use SelectResources (see Philares).
      player.defer(new SelectResource('Select a standard resource to gain')
        .andThen(gainStandardResource));
      break;
    }
    default:
      throw new Error('Unhandled space bonus ' + spaceBonus + '. Report this exact error, please.');
    }
  }

  public addGreenery(
    player: IPlayer, space: Space,
    shouldRaiseOxygen: boolean = true,
    options?: {logPlacement?: boolean}): undefined {
    this.addTile(player, space, {
      tileType: TileType.GREENERY,
    }, options);

    if (shouldRaiseOxygen) {
      this.increaseOxygenLevel(player, 1);
    }
    return undefined;
  }

  public addCity(
    player: IPlayer, space: Space,
    cardName: CardName | undefined = undefined): void {
    this.addTile(player, space, {
      tileType: TileType.CITY,
      card: cardName,
    });
    // Turmoil Spome ruling policy
    TurmoilHandler.applyOnCityTilePlacedEffect(player);
  }

  public canAddOcean(): boolean {
    return this.board.getOceanSpaces().length < this.max.oceans;
  }

  public canRemoveOcean(): boolean {
    const count = this.board.getOceanSpaces().length;
    return count > 0 && count < this.max.oceans;
  }

  public addOcean(player: IPlayer, space: Space): void {
    if (this.canAddOcean() === false) {
      return;
    }

    this.addTile(player, space, {tileType: TileType.OCEAN});
    this.triggerForAllCards((owner, card) => card.onGlobalParameterIncreaseByAnyPlayer?.(owner, player, GlobalParameter.OCEANS, 1));

    if (this.phase !== Phase.SOLAR) {
      TurmoilHandler.onGlobalParameterIncrease(player, GlobalParameter.OCEANS);
      player.onGlobalParameterIncrease(GlobalParameter.OCEANS, 1);
      player.increaseTerraformRating();
    }
    AresHandler.ifAres(this, (aresData) => {
      AresHandler.onOceanPlaced(aresData, player);
    });
  }

  public removeTile(spaceId: SpaceId): void {
    const space = this.board.getSpaceOrThrow(spaceId);
    space.tile = undefined;
    space.player = undefined;
  }

  /**
   * Returns the Player holding this card, or throws.
   */
  public getCardPlayerOrThrow(name: CardName): IPlayer {
    const player = this.getCardPlayerOrUndefined(name);
    if (player === undefined) {
      throw new Error(`No player has played ${name}`);
    }
    return player;
  }

  /**
   * Returns the Player holding this card, or returns undefined.
   */
  public getCardPlayerOrUndefined(name: CardName): IPlayer | undefined {
    return this.players.find((player) => player.tableau.has(name));
  }

  private potentiallyChangeFirstPlayer() {
    for (const player of this.players) {
      // Check cards player has in hand
      for (const card of [...player.preludeCardsInHand, ...player.cardsInHand]) {
        if (card.name === CardName.THE_NEW_SPACE_RACE) {
          this.log(
            '${0} has ${1}, which is played before any other Prelude and makes them first player.',
            (b) => b.player(player).card(card));
          player.playCard(card);
        }
      }
    }
  }

  private computeStandardProjects(): Array<IStandardProjectCard> {
    const gameOptions = this.gameOptions;
    return new GameCards(gameOptions)
      .getStandardProjects()
      .filter((card) => {
        switch (card.name) {
        // sell patents is not displayed as a card
        case CardName.SELL_PATENTS_STANDARD_PROJECT:
          return false;
          // For buffer gas, show ONLY IF in solo AND 63TR mode
        case CardName.BUFFER_GAS_STANDARD_PROJECT:
          return this.gameMode === 'solo' && gameOptions.soloTR;
        case CardName.AIR_SCRAPPING_STANDARD_PROJECT:
          return gameOptions.altVenusBoard === false;
        case CardName.AIR_SCRAPPING_STANDARD_PROJECT_VARIANT:
          return gameOptions.altVenusBoard === true;
        case CardName.MOON_HABITAT_STANDARD_PROJECT_VARIANT_2:
        case CardName.MOON_MINE_STANDARD_PROJECT_VARIANT_2:
        case CardName.MOON_ROAD_STANDARD_PROJECT_VARIANT_2:
          return gameOptions.moonStandardProjectVariant === true;
        case CardName.MOON_HABITAT_STANDARD_PROJECT_VARIANT_1:
        case CardName.MOON_MINE_STANDARD_PROJECT_VARIANT_1:
        case CardName.MOON_ROAD_STANDARD_PROJECT_VARIANT_1:
          return gameOptions.moonStandardProjectVariant1 === true;
        case CardName.EXCAVATE_STANDARD_PROJECT:
          return gameOptions.expansions.underworld === true;
        case CardName.COLLUSION_STANDARD_PROJECT:
          return gameOptions.expansions.underworld === true && gameOptions.expansions.turmoil === true;
        case CardName.GIVE_PATENT:
        case CardName.FACILITY_SHARING:
        case CardName.TEAM_DONATION:
          return gameOptions.expansions.conglomerates === true;
        default:
          return true;
        }
      })
      // Sorted by cost, except the 3 Conglomerates Team Actions: they're 0/0/4 M€, which
      // would otherwise scatter them among unrelated same-cost standard projects (e.g.
      // Collusion Standard Project also costs 0) instead of keeping them together as the
      // single related group they are. Negative sort keys guarantee they sort before every
      // real (non-negative) cost, in a fixed relative order, with no risk of a tie against
      // an actual project's cost.
      .toSorted(comparing((card) => TEAM_ACTION_SORT_KEY[card.name] ?? card.cost));
  }

  private recordReplayGlobalEffect(player: IPlayer, parameter: LogGlobalEffect['parameter'], amount: number): void {
    const context = this.logActionContext;
    if (amount === 0 || context === undefined || context.actor.actionsTakenThisGame !== context.ordinal ||
        this.generation !== context.generation || this.phase !== context.phase) {
      return;
    }
    const effect: LogGlobalEffect = {kind: 'global', parameter, amount, player: player.color};
    for (let index = this.gameLog.length - 1; index >= 0; index--) {
      const message = this.gameLog[index];
      if (message.actionId !== context.id) {
        break;
      }
      if (message.playerId === undefined && message.hiddenFor === undefined && message.canceled !== true) {
        (message.replayGlobalEffects ??= []).push(effect);
        return;
      }
    }
    (context.pendingGlobalEffects ??= []).push(effect);
  }

  public log(message: string, f?: (builder: LogMessageBuilder) => void, options?: {reservedFor?: IPlayer, reservedForParticipant?: ParticipantId, hiddenFor?: Array<ParticipantId>, effect?: LogEffect}) {
    const builder = new LogMessageBuilder(message);
    f?.(builder);
    const logMessage = builder.build();
    logMessage.playerId = options?.reservedFor?.id ?? options?.reservedForParticipant;
    if (options?.hiddenFor !== undefined) {
      logMessage.hiddenFor = options.hiddenFor;
    }
    if (options?.effect !== undefined) {
      logMessage.effect = options.effect;
    }
    const context = this.logActionContext;
    if (context !== undefined && context.actor.actionsTakenThisGame === context.ordinal &&
        this.generation === context.generation && this.phase === context.phase) {
      logMessage.actionId = context.id;
      if (context.firstMessage) {
        logMessage.actionStart = true;
        context.firstMessage = false;
      }
      if (logMessage.playerId === undefined && logMessage.hiddenFor === undefined && context.pendingGlobalEffects !== undefined) {
        logMessage.replayGlobalEffects = context.pendingGlobalEffects;
        context.pendingGlobalEffects = undefined;
      }
    }
    annotateLogMessage(this, logMessage);
    this.gameLog.push(logMessage);
    this.gameAge++;
  }

  public discardForCost(cardCount: number, toPlace?: TileType) {
    // This method uses drawNOrThrow, which means if there are really no more cards, it breaks the game.
    // I predict it will be an exceedingly rare problem.
    const cards = this.projectDeck.drawNOrThrow(this, cardCount);
    this.projectDeck.discard(...cards);
    const cost = sum(cards.map((card) => card.cost));
    if (toPlace !== undefined) {
      this.log('Drew and discarded ${0} to place a ${1}', (b) => b.cards(cards, {cost: true}).tileType(toPlace));
    } else {
      this.log('Drew and discarded ${0}', (b) => b.cards(cards, {cost: true}));
    }
    return cost;
  }

  public expectedPurgeTimeMs(): number {
    if (this.createdTime.getTime() === 0) {
      return 0;
    }
    if (this.gameOptions.turnBasedGame === true) {
      return 0;
    }
    if (process.env.MAX_GAME_DAYS === undefined || process.env.MAX_GAME_DAYS.trim() === '') {
      return 0;
    }
    const days = stringToNumber(process.env.MAX_GAME_DAYS, 10);
    return addDays(this.createdTime, days).getTime();
  }

  public static deserialize(d: SerializedGame, options: {
    simulation?: boolean;
    viewOnly?: boolean;
    saveGame?: SaveGame;
    environment?: EngineRuntime;
    resumeSavedAction?: boolean;
  } = {}): Game {
    if (typeof d.initialResearch === 'object' && !options.viewOnly) {
      // Deferred callbacks cannot be serialized. Recreate them from the unpaid hands
      // in simulation mode, then advance only through answers the server accepted.
      const {beforePlay, answers} = d.initialResearch;
      const game = Game.deserialize({
        ...beforePlay, id: d.id, spectatorId: d.spectatorId, botPlayerIds: d.botPlayerIds,
        surrenderedPlayerIds: d.surrenderedPlayerIds, undoCount: d.undoCount, aiDecisionCount: d.aiDecisionCount,
      }, {...options, viewOnly: true});
      game.offerStartingHands();
      game.playPickedCorporations();
      for (const {playerId, input} of answers) {
        game.getPlayerById(playerId).process(structuredClone(input));
      }
      game.initialResearch = d.initialResearch;
      game.lastSaveId = d.lastSaveId + (options.resumeSavedAction ? 1 : 0);
      game.shadowInputSeq = d.shadowInputSeq;
      game.gameAge = d.gameAge;
      game.gameLog = d.gameLog.slice();
      for (const player of d.players) {
        Player.restoreSession(game.getPlayerById(player.id), player);
      }
      game.simulationMode = options.simulation === true;
      return game;
    }
    if (options.viewOnly) {
      d = structuredClone(d);
    }
    // Assembled cards must be findable by name before anything rebuilds hands, tableaus or decks.
    d.assembledCards = d.assembledCards?.map(upgradeAssembledCard);
    d.assembledCards?.forEach(registerAssembledCard);
    const gameOptions = deserializeGameOptions(d);

    const players = d.players.map((element) => Player.deserialize(element, {restoreTimerClock: !options.viewOnly}));
    const marsBotPlayer = d.automaState === undefined ? undefined :
      Player.deserialize(d.automaState.player, {restoreTimerClock: !options.viewOnly});
    const board = GameSetup.deserializeBoard(marsBotPlayer === undefined ? players : [...players, marsBotPlayer], gameOptions, d);

    let rng: GameRandom;
    if (d.rng !== undefined) {
      rng = deserializeRandom(d.rng);
    } else if (options.environment?.random !== undefined && d.seed !== undefined) {
      rng = options.environment.random.create(d.seed, d.currentSeed);
    } else if (d.seed !== undefined) {
      rng = new SeededRandom(d.seed, d.currentSeed);
    } else {
      throw new Error(`Game ${d.id} has neither rng nor seed`);
    }

    const projectDeck = ProjectDeck.deserialize(d.projectDeck, rng);
    const corporationDeck = CorporationDeck.deserialize(d.corporationDeck, rng);
    const preludeDeck = PreludeDeck.deserialize(d.preludeDeck, rng);

    const ceoDeck = CeoDeck.deserialize(d.ceoDeck, rng);

    const game = new Game(d.id, d.name, players, marsBotPlayer, d.first, d.activePlayer, d.spectatorId, gameOptions, rng, board, projectDeck, corporationDeck, preludeDeck, ceoDeck, d.tags, options.saveGame, options.environment);
    game.simulationMode = options.simulation === true || options.viewOnly === true;
    game.resettable = true;
    game.spectatorId = d.spectatorId;
    game.createdTime = new Date(d.createdTimeMs);

    const milestones: Array<IMilestone> = [];
    d.milestones.forEach((milestoneName) => {
      milestoneName = maybeRenamedMilestone(milestoneName);
      const milestone = milestoneManifest.create(milestoneName);
      if (milestone !== undefined) {
        milestones.push(milestone);
      }
    });

    game.milestones = milestones;
    game.claimedMilestones = deserializeClaimedMilestones(d.claimedMilestones, game.playersPlusMarsBot, milestones);

    const awards: Array<IAward> = [];
    d.awards.forEach((awardName) => {
      awardName = maybeRenamedAward(awardName);
      const award = awardManifest.create(awardName);
      if (award !== undefined) {
        awards.push(award);
      }
    });

    game.awards = awards;
    game.fundedAwards = deserializeFundedAwards(d.fundedAwards, game.playersPlusMarsBot, awards);

    if (gameOptions.expansions.ares) {
      game.aresData = d.aresData;
    }
    // Reload colonies elements if needed
    if (gameOptions.expansions.colonies) {
      game.colonies = ColonyDeserializer.deserializeAndFilter(d.colonies);
      const colonyDealer = new ColonyDealer(rng, gameOptions);
      colonyDealer.restore(game.colonies);
      game.discardedColonies = colonyDealer.discardedColonies;
    }

    // Reload turmoil elements if needed
    if (d.turmoil && gameOptions.expansions.turmoil) {
      game.turmoil = Turmoil.deserialize(d.turmoil, game.playersPlusMarsBot, gameOptions, game.rng);
    }

    // Reload moon elements if needed
    if (d.moonData !== undefined && gameOptions.expansions.moon === true) {
      game.moonData = MoonData.deserialize(d.moonData, players);
    }

    if (d.venusPhase2Data !== undefined && gameOptions.expansions.venusPhase2 === true) {
      game.venusPhase2Data = VenusPhase2Data.deserialize(d.venusPhase2Data, players);
    }
    game.board.restoreFlyingGarden(game.venusPhase2Data?.venusSurface);

    if (d.pathfindersData !== undefined && (gameOptions.expansions.pathfinders || gameOptions.epicOptions?.planetaryTracks)) {
      game.pathfindersData = PathfindersData.deserialize(d.pathfindersData);
    }

    if (d.underworldData !== undefined) {
      game.underworldData = d.underworldData;
    }
    if (d.conglomerates !== undefined) {
      game.conglomerates = d.conglomerates;
    }
    game.passedPlayers = new Set<PlayerId>(d.passedPlayers);
    game.donePlayers = new Set<PlayerId>(d.donePlayers);
    game.cardsPlayedThisGeneration = new Set<CardName>(d.cardsPlayedThisGeneration ?? []);
    game.highOrbitMarket = d.highOrbitMarket ?? [];
    game.highOrbitDeck = d.highOrbitDeck ?? [];
    game.assembledCards = d.assembledCards ?? [];
    game.resourceRemovalBlockedThisGeneration = d.resourceRemovalBlockedThisGeneration ?? false;
    game.researchedPlayers = new Set<PlayerId>(d.researchedPlayers);

    game.lastSaveId = d.lastSaveId;
    game.clonedGamedId = d.clonedGamedId;
    game.gameAge = d.gameAge;
    game.shadowInputSeq = d.shadowInputSeq ?? 0;
    game.turnUndo = d.turnUndo;
    game.gameLog = d.gameLog;
    game.generation = d.generation;
    game.phase = d.phase;
    game.oxygenLevel = d.oxygenLevel;
    game.undoCount = d.undoCount ?? 0;
    game.aiDecisionCount = d.aiDecisionCount ?? 0;
    game.temperature = d.temperature;
    game.venusScaleLevel = d.venusScaleLevel;
    if (d.automaState !== undefined) {
      game.marsBot = AutomaGameSetup.deserialize(d.automaState, game);
    }
    game.activePlayer = game.getPlayerById(d.activePlayer);
    game.draftRound = d.draftRound;
    game.initialDraftIteration = d.initialDraftIteration;
    game.someoneHasRemovedOtherPlayersPlants = d.someoneHasRemovedOtherPlayersPlants;
    game.syndicatePirateRaider = d.syndicatePirateRaider;
    game.gagarinBase = d.gagarinBase;
    // TODO(kberg): Remove after 2028-01-01
    // Cathedrals can sit on space colony cities, whose ids used to lack the leading 'c'.
    game.stJosephCathedrals = d.stJosephCathedrals.map((id) => board.spaces.some((space) => space.id === id) ? id : `c${id}` as SpaceId);
    game.nomadSpace = d.nomadSpace;
    game.tradeEmbargo = d.tradeEmbargo ?? false;
    game.beholdTheEmperor = d.beholdTheEmperor ?? false;
    game.backstabbingPlayer = d.backstabbingPlayer;
    game.botPlayerIds.clear();
    for (const playerId of d.botPlayerIds ?? []) {
      game.botPlayerIds.add(playerId);
    }
    game.surrenderedPlayerIds.clear();
    for (const playerId of d.surrenderedPlayerIds ?? []) {
      game.surrenderedPlayerIds.add(playerId);
    }
    game.globalsPerGeneration = d.globalsPerGeneration;
    game.verminInEffect = d.verminInEffect;
    game.exploitationOfVenusInEffect = d.exploitationOfVenusInEffect;
    game.additionalResearch = d.additionalResearch;
    game.initialResearch = d.initialResearch;
    if (options.viewOnly) {
      return game;
    }
    // Still in Draft or Research of generation 1
    if (game.additionalResearch !== undefined) {
      if (game.additionalResearch.pending) {
        game.activePlayer.takeAction(false);
      } else if (game.phase === Phase.DRAFTING) {
        newStandardDraft(game).restoreDraft();
      } else {
        game.restoreResearchOffers();
      }
    } else if (game.generation === 1 && players.some((p) => p.playedCards.filter(isICorporationCard).length === 0)) {
      if (game.phase === Phase.INITIALDRAFTING) {
        switch (game.initialDraftIteration) {
        case 1:
        case 2:
          newInitialDraft(game).restoreDraft();
          break;
        case 3:
          newPreludeDraft(game).restoreDraft();
          break;
        case 4:
          newCEOsDraft(game).restoreDraft();
        }
      } else if (game.initialResearch === 'choosing') {
        if (options.resumeSavedAction) {
          game.lastSaveId++;
        }
        game.offerStartingHands();
      } else {
        game.gotoInitialResearchPhase();
      }
    } else if (game.phase === Phase.DRAFTING) {
      newStandardDraft(game).restoreDraft();
    } else if (game.phase === Phase.RESEARCH) {
      if (d.players.some((player) => player.researchOffer !== undefined)) {
        game.restoreResearchOffers();
      } else {
        game.gotoResearchPhase();
      }
    } else if (game.phase === Phase.PRODUCTION) {
      if (game.gameIsOver() && game.isDoneWithFinalProduction()) {
        game.takeNextFinalGreeneryAction();
      }
    } else if (game.phase === Phase.END) {
      // There's nowhere that we need to go for end game.
    } else if (game.phase === Phase.SOLAR) {
      game.restoreSolarPhase();
    } else if (game.phase === Phase.INTERGENERATION) {
      game.restoreIntergenerationPhase();
    } else if (game.phase === Phase.ACTION && options.resumeSavedAction) {
      // The database stores the id before incrementing it. Resume at the next id
      // without rewriting this checkpoint and clearing its step-undo journal.
      game.lastSaveId++;
      game.activePlayer.takeAction(false);
    } else {
      game.activePlayer.takeAction();
    }

    if (game.phase === Phase.END) {
      if (game.engine !== undefined) {
        game.engine.persistence.markCompleted?.(game.id);
      } else if (!game.simulationMode) {
        const {GameLoader} = require('./database/GameLoader') as GameLoaderModule;
        GameLoader.getInstance().mark(game.id);
      }
    }
    return game;
  }

  public logIllegalState(description: string, metadata: {}) {
    const gameMetadata = {
      gameId: this.id,
      lastSaveId: this.lastSaveId,
      logAge: this.gameLog.length,
      currentPlayer: this.activePlayer.id,

      metadata: metadata,
    };
    console.warn('Illegal state: ' + description, JSON.stringify(gameMetadata, null, ' '));
  }

  public getActionCount() {
    return sum(this.players.map((p) => p.actionsTakenThisGame));
  }

  public retireTelegramTurnNotices(): void {
    for (const player of this.players) {
      player.retireTelegramTurnNotices();
    }
  }
}
