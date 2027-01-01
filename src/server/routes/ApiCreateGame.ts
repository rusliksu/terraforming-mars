import {epicParameters, parseEpicOptions} from '@/common/game/EpicOptions';
import {getAutomationCompatibility, automationUnavailableReason} from '../bot/AutomationCompatibility';
import {sendGameStartNotice} from '../TelegramBot';
import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Database} from '../database/Database';
import {BoardName} from '../../common/boards/BoardName';
import {boardOptions} from '../../common/boards/randomBoardOptions';
import {RandomBoardOption} from '../../common/boards/RandomBoardOption';
import {decodeCustomBoard} from '../../common/boards/customBoardCodec';
import {decodeSimpleBoard} from '../../common/boards/simpleBoardCodec';
import {Cloner} from '../database/Cloner';
import {Game} from '../Game';
import {GameOptions, validateEpicParliament} from '../game/GameOptions';
import {aiUnsupportedReasons} from '../../common/ai/aiSupport';
import {aiPlayerName, isAiLevel} from '../../common/ai/AiLevel';
import {Player} from '../Player';
import {Server} from '../models/ServerModel';
import {NewGameConfig, NewPlayerModel, normalizePreludeHandicap} from '../../common/game/NewGameConfig';
import {normalizeEscapeVelocityOptions} from '../../common/game/EscapeVelocityOptions';
import {safeCast, isGameId, isSpectatorId, isPlayerId} from '../../common/Types';
import {generateRandomId} from '../utils/server-ids';
import {IGame} from '../IGame';
import {Request} from '../Request';
import {Response} from '../Response';
import {QuotaConfig, QuotaHandler, getQuotaConfigsFromEnv} from '../server/QuotaHandler';
import {BotTakeoverManager} from '../bot/BotTakeoverManager';
import {DEFAULT_EXPANSIONS} from '../../common/cards/GameModule';
import {readBody} from './readBody';
import {RouteError} from './RouteError';
import {CEO_CARDS_DEALT_PER_PLAYER, MAX_PLAYER_NAME_LENGTH} from '../../common/constants';
import {validateCustomMA} from '../../common/ma/CustomMA';
import {validateCustomMAExpansions} from '../ma/MilestoneAwardSelector';
import {hasNegativeEscapeVelocityOption} from '../../common/game/escapeVelocity';
import {authUserId} from '../server/auth/AuthUser';
import {CardName} from '@/common/cards/CardName';
import {Difficulty} from '@/common/automa/AutomaTypes';
import {settingsMarsBotCannotPlay} from '@/common/game/validateNewGameConfig';

export function normalizeTelegramId(telegramID: string | undefined): string {
  return (telegramID ?? '').trim();
}

/**
 * Normalizes the legacy single-board 'board' field into 'boards'.
 *
 * API callers and cached clients that predate the multi-board 'boards' array still send a
 * single 'board' value (a concrete BoardName or one of the random options). Without this the
 * create-game handler would read 'boards.length' off undefined and fail with a 500.
 */
export function normalizeLegacyBoardSelection(gameReq: NewGameConfig): void {
  let selection: Array<BoardName | RandomBoardOption>;
  if (Array.isArray(gameReq.boards) && gameReq.boards.length > 0) {
    selection = gameReq.boards;
  } else if (Array.isArray(gameReq.boards)) {
    // An explicitly empty selection is an error; the caller rejects it instead of
    // silently substituting a board. Only legacy requests without `boards` fall back.
    return;
  } else if (gameReq.board === undefined || gameReq.board === null) {
    selection = [BoardName.THARSIS];
  } else {
    selection = [gameReq.board];
  }

  const boards = new Set<BoardName>();
  for (const choice of selection) {
    if (choice === RandomBoardOption.OFFICIAL || choice === RandomBoardOption.ALL) {
      for (const board of boardOptions(choice)) {
        boards.add(board);
      }
      continue;
    }
    if (!Object.values(BoardName).includes(choice as BoardName)) {
      throw RouteError.badRequest('Invalid board: ' + String(choice));
    }
    boards.add(choice as BoardName);
  }
  gameReq.boards = [...boards];
}

export function isTelegramIdValid(telegramID: string | undefined): boolean {
  const normalized = normalizeTelegramId(telegramID);
  return normalized === '' || /^\d{5,20}$/.test(normalized);
}

function isTelegramIdRequired(player: NewGameConfig['players'][number]): boolean {
  // AI seats and bot-takeover seats are driven by the server: no chat id to notify.
  return player.isBot !== true && player.aiLevel === undefined;
}

function maskTelegramIdForLog(telegramID: string): string {
  if (telegramID === '') {
    return 'missing';
  }
  return `len=${telegramID.length} last4=${telegramID.slice(-4)}`;
}

/** Best-effort client IP: nginx sets X-Forwarded-For / X-Real-IP in front of the server. */
export function requestIpForLog(req: Request): string {
  const header = (value: string | string[] | undefined): string => {
    if (Array.isArray(value)) {
      return value[0] ?? '';
    }
    return value ?? '';
  };
  const forwarded = header(req.headers['x-forwarded-for']).split(',')[0];
  const real = header(req.headers['x-real-ip']);
  const socket = req.socket?.remoteAddress ?? '';
  return (forwarded || real || socket).trim();
}

/** Keeps the network part of an address so logs stay useful without storing a full IP. */
export function maskIpForLog(ip: string): string {
  const value = (ip || '').trim();
  if (value === '') {
    return 'unknown';
  }
  const v4 = value.startsWith('::ffff:') ? value.slice(7) : value;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v4)) {
    const parts = v4.split('.');
    return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (v4.includes(':')) {
    return `${v4.split(':').slice(0, 4).join(':')}:xxxx`;
  }
  return 'masked';
}

/** User agents are truncated: only used for attribution, never for routing. */
export function maskUaForLog(ua: string | string[] | undefined): string {
  const raw = Array.isArray(ua) ? ua[0] : ua;
  if (!raw) {
    return 'none';
  }
  return raw.slice(0, 120).replace(/"/g, "'");
}

type CreateGameRouteDeps = Pick<BotTakeoverManager, 'start' | 'stop'>;

// GAME_QUOTA accepts either a single {limit, per} object, or a JSON array of
// them for multiple independent tiers (e.g. a burst limit and a daily limit).
// A request must satisfy every configured tier to succeed.
function getQuotaConfigs(): Array<QuotaConfig> {
  return getQuotaConfigsFromEnv('GAME_QUOTA', {limit: 1, perMs: 1}); // Effectively, no limit.
}

/**
 * Validates that each custom list can deal every player their starting cards.
 *
 * Throws a bad request `RouteError` naming the minimum size when a list is too small. Matches the checks in
 * CreateGameForm.
 */
function validateCustomLists(config: NewGameConfig): void {
  const playerCount = config.players.length;

  function validateList(list: ReadonlyArray<CardName> | undefined, perPlayerCount: number, type: string): void {
    if (list === undefined || list.length === 0) {
      return;
    }
    const required = playerCount * perPlayerCount;
    const available = config.automa?.enabled === true ? list.filter((name) => name !== CardName.MONS_INSURANCE) : list;
    if (available.length < required) {
      throw RouteError.badRequest(`Must select at least ${required} ${type}`);
    }
  }
  validateList(config.customCorporationsList, config.startingCorporations, 'corporations');
  validateList(config.customPreludes, config.startingPreludes, 'preludes');
  validateList(config.customCeos, Math.max(config.startingCeos ?? 0, CEO_CARDS_DEALT_PER_PLAYER), 'CEOs');
}


export class ApiCreateGame extends Handler {
  public static readonly INSTANCE = new ApiCreateGame();
  private quotaHandlers: Array<QuotaHandler>;

  public constructor(
    quotaConfigs: Array<QuotaConfig> = getQuotaConfigs(),
    private readonly botManager: CreateGameRouteDeps = BotTakeoverManager.INSTANCE,
  ) {
    super();
    this.quotaHandlers = quotaConfigs.map((config) => new QuotaHandler(config));
  }

  /**
   * Human seats are owned by Discord accounts. AI and bot seats never receive a user.
   * IDs are Discord snowflakes: positive decimal integers.
   */
  public validateDiscordIds(players: ReadonlyArray<NewPlayerModel>, requireAll: boolean): void {
    const seen = new Set<string>();
    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      if (player.isBot === true || isAiLevel(player.aiLevel)) {
        continue;
      }
      const discordId = player.discordId?.trim();
      if (discordId === undefined || discordId === '') {
        if (requireAll) {
          throw RouteError.badRequest(`missing Discord ID for player ${i + 1}`);
        }
        continue;
      }
      if (!/^[1-9][0-9]*$/.test(discordId)) {
        throw RouteError.badRequest(`invalid Discord ID for player ${i + 1}`);
      }
      if (seen.has(discordId)) {
        throw RouteError.badRequest(`duplicate Discord ID for player ${i + 1}`);
      }
      seen.add(discordId);
    }
  }

  // TODO(kberg): much of this code can be moved outside of handler, and that
  // would be better.
  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    const withinQuota = this.quotaHandlers.every((handler) => handler.isWithinQuota(ctx));
    if (!withinQuota) {
      responses.quotaExceeded(req, res);
      return;
    }

    const body = await readBody(req);
    try {
      const gameReq = JSON.parse(body) as NewGameConfig;
      gameReq.expansions = {...DEFAULT_EXPANSIONS, ...gameReq.expansions};
      gameReq.expansions.betterMars &&= gameReq.expansions.pathfinders;
      normalizeLegacyBoardSelection(gameReq);
      validateCustomLists(gameReq);
      if (gameReq.automa?.enabled === true && gameReq.players.length !== 1) {
        throw RouteError.badRequest('MarsBot plays against one player only');
      }
      const notPlayable = settingsMarsBotCannotPlay(gameReq);
      if (notPlayable.length > 0) {
        throw RouteError.badRequest('MarsBot cannot play with: ' + notPlayable.join(', '));
      }
      const requiresDiscordLogin = gameReq.requiresDiscordLogin === true;
      if (requiresDiscordLogin) {
        // Compatibility: the old custom-server flag is an alias for the canonical experiment option.
        gameReq.experiment = {...gameReq.experiment, auth: true};
      }
      if (gameReq.players.some((p) => typeof p.name === 'string' && p.name.length > MAX_PLAYER_NAME_LENGTH)) {
        throw RouteError.badRequest(`Player names can have at most ${MAX_PLAYER_NAME_LENGTH} characters`);
      }
      let requireLogin = gameReq.experiment?.auth === true;
      if (requireLogin) {
        if (requiresDiscordLogin) {
          // Legacy games keep their old authorization contract: a logged-in creator or server access.
          if (ctx.user === undefined && !this.hasServerIdAccess(ctx)) {
            responses.unauthorized(req, res);
            return;
          }
        } else if (!ctx.requireLoginEnabled) {
          gameReq.experiment = {...gameReq.experiment, auth: undefined};
          requireLogin = false;
        } else if (ctx.user === undefined) {
          throw RouteError.forbidden('Log in to create a game that requires login.');
        }
      }
      this.validateDiscordIds(gameReq.players, requiresDiscordLogin);
      const turnBasedGame = gameReq.turnBasedGame === true;
      const botGame = gameReq.botGame === true;
      if (turnBasedGame) {
        const invalidTelegramPlayerIndex = gameReq.players.findIndex((player) => !isTelegramIdValid(player.telegramID));
        if (invalidTelegramPlayerIndex !== -1) {
          responses.badRequest(req, res, `invalid telegram id for player ${invalidTelegramPlayerIndex + 1}`);
          return;
        }
        const missingTelegramPlayerIndex = gameReq.players.findIndex((player) => {
          return isTelegramIdRequired(player) && normalizeTelegramId(player.telegramID) === '';
        });
        if (missingTelegramPlayerIndex !== -1) {
          responses.badRequest(req, res, `missing telegram id for player ${missingTelegramPlayerIndex + 1}`);
          return;
        }
      }
      const normalizedTelegramIds = turnBasedGame ?
        gameReq.players.map((player) => normalizeTelegramId(player.telegramID)) :
        gameReq.players.map(() => '');
      if (gameReq.escapeVelocity !== undefined && gameReq.escapeVelocity !== null && hasNegativeEscapeVelocityOption(gameReq.escapeVelocity)) {
        throw RouteError.badRequest('Escape Velocity values cannot be negative.');
      }
      if (gameReq.boards.length === 0) {
        throw RouteError.badRequest('Must select at least one board');
      }
      const gameId = safeCast(generateRandomId('g'), isGameId);
      const spectatorId = safeCast(generateRandomId('s'), isSpectatorId);
      const requestedPlayers = gameReq.players.map((player) => ({...player, discordId: player.discordId?.trim()}));
      const aiBlockers = aiUnsupportedReasons({
        expansions: gameReq.expansions,
        twoCorpsVariant: gameReq.twoCorpsVariant,
      });
      if (aiBlockers.length > 0 && requestedPlayers.some((p) => isAiLevel(p.aiLevel))) {
        throw RouteError.badRequest(`AI players do not support: ${aiBlockers.join(', ')}.`);
      }
      const claimFlowRequireLogin = requireLogin && !requiresDiscordLogin;
      const players = requestedPlayers.map((p) => {
        const aiLevel = isAiLevel(p.aiLevel) ? p.aiLevel : undefined;
        const name = aiLevel !== undefined ? aiPlayerName(p.name, aiLevel) :
          claimFlowRequireLogin ? p.color.charAt(0).toUpperCase() + p.color.slice(1) : p.name;
        const player = new Player(
          name,
          p.color,
          p.beginner,
          claimFlowRequireLogin ? 0 : Number(p.handicap), // For some reason handicap is coming up a string.
          safeCast(generateRandomId('p'), isPlayerId),
          normalizePreludeHandicap(p.preludeHandicap),
        );
        player.aiLevel = aiLevel;
        // Canonical Require Login leaves seats unclaimed; legacy requiresDiscordLogin and regular
        // games keep binding an explicit Discord ID.
        if (!claimFlowRequireLogin && aiLevel === undefined && p.isBot !== true && p.discordId !== undefined && p.discordId !== '') {
          player.user = authUserId('discord', p.discordId);
        }
        return player;
      });
      // Assign telegramID from game request
      players.forEach((p, i) => {
        const telegramID = normalizedTelegramIds[i];
        if (telegramID) {
          p.telegramID = telegramID;
        }
      });
      if (turnBasedGame) {
        console.log(
          `Async Telegram game create game=${gameId} ` +
              `recipients=${players.filter((player) => player.telegramID !== '').length}/${players.length} ` +
              `players=${players.map((player) => `${player.id}:${maskTelegramIdForLog(player.telegramID)}`).join(',')}`,
        );
      }
      let firstPlayerIdx = 0;
      for (let i = 0; i < requestedPlayers.length; i++) {
        if (requestedPlayers[i].first === true) {
          firstPlayerIdx = i;
          break;
        }
      }

      const boardName = gameReq.boards[Math.floor(Math.random() * gameReq.boards.length)];

      let customBoard: GameOptions['customBoard'] = undefined;
      if (boardName === BoardName.CUSTOM) {
        if (gameReq.customBoardCode === undefined) {
          throw new Error('A custom board was selected but no map code was provided.');
        }
        customBoard = decodeCustomBoard(gameReq.customBoardCode);
      }

      // Unlike Mars's customBoard, these aren't a board *selection* -- Moon/Venus Phase 2 are
      // always-on secondary boards bundled with their expansion, so a code here is just an
      // optional override of that board's own hard-coded default layout, silently ignored (not
      // decoded at all) if the matching expansion isn't even on.
      let customMoonBoard: GameOptions['customMoonBoard'] = undefined;
      if (gameReq.expansions.moon && gameReq.customMoonBoardCode !== undefined) {
        customMoonBoard = decodeSimpleBoard(gameReq.customMoonBoardCode);
        if (customMoonBoard.boardType !== 'moon') {
          throw new Error(`That code is for ${customMoonBoard.boardType}, not the Moon.`);
        }
      }
      let customVenusSurfaceBoard: GameOptions['customVenusSurfaceBoard'] = undefined;
      if (gameReq.expansions.venusPhase2 && gameReq.customVenusSurfaceBoardCode !== undefined) {
        customVenusSurfaceBoard = decodeSimpleBoard(gameReq.customVenusSurfaceBoardCode);
        if (customVenusSurfaceBoard.boardType !== 'venusPhase2') {
          throw new Error(`That code is for ${customVenusSurfaceBoard.boardType}, not Venus Phase 2.`);
        }
      }

      let epicOptions;
      let globalParameters;
      try {
        epicOptions = parseEpicOptions(gameReq.epicOptions);
        globalParameters = epicParameters(customBoard, epicOptions, boardName);
      } catch (error) {
        responses.badRequest(req, res, error instanceof Error ? error.message : String(error));
        return;
      }
      const gameOptions: GameOptions = {
        altVenusBoard: gameReq.altVenusBoard,
        customBoard,
        customMoonBoard,
        customVenusSurfaceBoard,
        epicOptions,
        globalParameters,
        aresHazards: true, // Not a runtime option.
        aresExtremeVariant: gameReq.aresExtremeVariant,
        automa: {
          enabled: gameReq.automa?.enabled === true,
          difficulty: Difficulty.NORMAL,
        },
        bannedCards: gameReq.bannedCards,
        bannedColonies: gameReq.bannedColonies ?? [],
        boardName: boardName,
        boardSelection: gameReq.boards,
        clonedGamedId: gameReq.clonedGamedId ?? undefined,
        conglomeratesTeamAssignments: gameReq.expansions.conglomerates ? gameReq.players.map((p) => p.team ?? 0) : undefined,
        expansions: gameReq.expansions,
        experiment: requireLogin ? {auth: true} : undefined,
        ceosDraftVariant: gameReq.ceosDraftVariant,
        customCeos: gameReq.customCeos,
        customColoniesList: gameReq.customColoniesList,
        customCorporationsList: gameReq.customCorporationsList,
        customMA: gameReq.customMA,
        customPreludes: gameReq.customPreludes,
        draftVariant: gameReq.draftVariant,
        escapeVelocity: normalizeEscapeVelocityOptions(gameReq.escapeVelocity),
        fastModeOption: gameReq.fastModeOption,
        includedCards: gameReq.includedCards,
        includeFanMA: gameReq.includeFanMA,
        initialDraftVariant: gameReq.initialDraft,
        initialDraftOneWay: gameReq.initialDraftOneWay === true,
        modularMA: gameReq.modularMA,
        // AI games are training games by default: results against the computer never count for ELO.
        noEloGame: gameReq.noEloGame === true || gameReq.players.some((p) => isAiLevel(p.aiLevel)),
        turnBasedGame,
        moonStandardProjectVariant: gameReq.moonStandardProjectVariant,
        moonStandardProjectVariant1: gameReq.moonStandardProjectVariant1,
        politicalAgendasExtension: gameReq.politicalAgendasExtension,
        privateHands: gameReq.privateHands !== false,
        requiresDiscordLogin,
        preludeDraftVariant: gameReq.preludeDraftVariant,
        randomMA: gameReq.randomMA,
        removeNegativeGlobalEventsOption: gameReq.removeNegativeGlobalEventsOption,
        requiresMoonTrackCompletion: gameReq.requiresMoonTrackCompletion,
        requiresVenusTrackCompletion: gameReq.requiresVenusTrackCompletion,
        showVP: gameReq.showVP,
        showTimers: gameReq.showTimers,
        shuffleMapOption: gameReq.shuffleMapOption,
        solarPhaseOption: gameReq.solarPhaseOption,
        soloTR: gameReq.soloTR,
        startingCeos: gameReq.startingCeos,
        startingCorporations: gameReq.startingCorporations,
        startingPreludes: gameReq.startingPreludes,
        twoCorpsVariant: gameReq.twoCorpsVariant,
        undoOption: gameReq.undoOption,
        undoStepOption: gameReq.undoStepOption === true,
        aiAnalysis: gameReq.aiAnalysis === true && gameReq.players.some((p) => isAiLevel(p.aiLevel)),
      };

      const requireBotCompatibility = (options: Partial<GameOptions>, newGame: boolean) => {
        if (!botGame || !requestedPlayers.some((player) => player.isBot)) {
          return;
        }
        const reason = automationUnavailableReason(getAutomationCompatibility(options, newGame));
        if (reason !== undefined) {
          throw RouteError.badRequest(reason);
        }
      };
      try {
        validateEpicParliament(gameOptions, players.length);
        validateCustomMA(gameOptions.customMA, gameOptions.randomMA);
        validateCustomMAExpansions(gameOptions.customMA, gameOptions.expansions);
      } catch (e) {
        throw RouteError.badRequest(e instanceof Error ? e.message : String(e));
      }
      let game: IGame;
      if (gameOptions.clonedGamedId !== undefined && !gameOptions.clonedGamedId.startsWith('#')) {
        const serialized = await Database.getInstance().getGameVersion(gameOptions.clonedGamedId, 0);
        // Requiring login is a choice about the new game, not a part of the setup being cloned.
        serialized.gameOptions.experiment = gameOptions.experiment;
        requireBotCompatibility(serialized.gameOptions, false);
        game = Cloner.clone(gameId, spectatorId, players, players[firstPlayerIdx].id, serialized, ctx.gameLoader.saveGame.bind(ctx.gameLoader));
      } else {
        requireBotCompatibility(gameOptions, true);
        const seed = Number.isFinite(gameReq.seed) && gameReq.seed >= 0 && gameReq.seed < 1 ?
          gameReq.seed : Math.random();
        game = Game.newInstance(gameId, players, players[firstPlayerIdx].id, spectatorId, gameOptions, seed, ctx.gameLoader.saveGame.bind(ctx.gameLoader));
      }

      // One line per created game: who created it (player ids, names, ai/bot seats), from where
      // (masked IP) and what client (truncated UA). Game creation is the one request that starts
      // a match, and the socket.io traffic after it never shows up in access logs.
      console.log(
        `Game create game=${game.id} name="${game.name}" ` +
        `clonedFrom=${gameOptions.clonedGamedId ?? 'none'} ` +
        `turnBased=${turnBasedGame} botGame=${botGame} ` +
        `players=${players.map((player, index) => {
          const requested = requestedPlayers[index];
          const seat = requested?.aiLevel !== undefined ? '@ai:' + requested.aiLevel : (requested?.isBot === true ? '@bot' : '');
          return `${player.id}:${player.name}${seat}`;
        }).join(',')} ` +
        `ip=${maskIpForLog(requestIpForLog(req))} ua="${maskUaForLog(req.headers['user-agent'])}"`,
      );

      const botPlayers = botGame ? players.filter((_player, index) => requestedPlayers[index]?.isBot === true) : [];
      game.setBotPlayerIds(botPlayers.map((player) => player.id));
      const startedBotPlayerIds = new Array<string>();
      try {
        for (const botPlayer of botPlayers) {
          this.botManager.start({
            compatibility: getAutomationCompatibility(game.gameOptions),
            gameId: game.id,
            playerId: botPlayer.id,
            serverId: ctx.ids.serverId,
          });
          startedBotPlayerIds.push(botPlayer.id);
        }
      } catch (error) {
        for (const playerId of startedBotPlayerIds) {
          this.botManager.stop(safeCast(playerId, isPlayerId));
        }
        responses.badRequest(req, res, error instanceof Error ? error.message : String(error));
        return;
      }

      await ctx.gameLoader.add(game);
      // Only games that are actually created count against the quota.
      this.quotaHandlers.forEach((handler) => handler.record(ctx));
      // Send Telegram game start notifications
      if (game.gameOptions.turnBasedGame === true) {
        for (const p of game.players) {
          if (p.telegramID) {
            void sendGameStartNotice({
              name: p.name,
              id: p.id,
              telegramID: p.telegramID,
              lastNoticeMessageId: p.lastNoticeMessageId,
              lastTurnNoticeKey: p.lastTurnNoticeKey,
              game: p.game,
            });
          }
        }
      }
      responses.writeJson(res, ctx, Server.getSimpleGameModel(game, {
        botPlayers: botPlayers.map((player) => player.id),
      }));
    } catch (error) {
      if (error instanceof RouteError) {
        throw error;
      }
      responses.internalServerError(req, res, error);
    }
  }
}
