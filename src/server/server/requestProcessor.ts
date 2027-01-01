import prometheus from '@prometheus-io/client';
import {Clock} from '../../common/Timer';
import {inputTraceId, receiveNetworkFailures} from './networkDiagnostics';
import {paths} from '../../common/app/paths';
import {Request} from '../Request';
import {Response} from '../Response';
import {SessionId} from '../auth/Session';
import {GameLoader} from '../database/GameLoader';
import {InputError} from '../inputs/InputError';
import {ApiSurrender} from '../routes/ApiSurrender';
import {ApiAiFeedback} from '../routes/ApiAiFeedback';
import {ApiCloneableGame} from '../routes/ApiCloneableGame';
import {ApiCreateGame} from '../routes/ApiCreateGame';
import {ApiDeleteGame} from '../routes/ApiDeleteGame';
import {ApiBoardPreview} from '../routes/ApiBoardPreview';
import {ApiCustomCardLibrary} from '../routes/ApiCustomCardLibrary';
import {ApiCustomCardLibraryReview} from '../routes/ApiCustomCardLibraryReview';
import {ApiGame} from '../routes/ApiGame';
import {ApiGameHistory} from '../routes/ApiGameHistory';
import {ApiGameLogs} from '../routes/ApiGameLogs';
import {ApiGames} from '../routes/ApiGames';
import {ApiHeapSnapshot} from '../routes/ApiHeapSnapshot';
import {ApiIPs} from '../routes/ApiIPs';
import {ApiLogout} from '../routes/ApiLogout';
import {ApiMapLibrary} from '../routes/ApiMapLibrary';
import {ApiMapLibraryReview} from '../routes/ApiMapLibraryReview';
import {ApiMe} from '../routes/ApiMe';
import {ApiMeGames} from '../routes/ApiMeGames';
import {ApiMetrics} from '../routes/ApiMetrics';
import {ApiMyGames} from '@/server/routes/ApiMyGames';
import {ApiPlayer} from '../routes/ApiPlayer';
import {ApiProfile} from '../routes/ApiProfile';
import {ApiReplay} from '../routes/ApiReplay';
import {ApiSpectator} from '../routes/ApiSpectator';
import {ApiStats} from '../routes/ApiStats';
import {ApiWaitingFor} from '../routes/ApiWaitingFor';
import {ApiWrybitStats} from '../routes/ApiWrybitStats';
import {Autopass} from '../routes/Autopass';
import {AuthDiscordCallback} from '../routes/AuthDiscordCallback';
import {AuthDiscordStart} from '../routes/AuthDiscordStart';
import {AuthGoogleCallback} from '@/server/routes/AuthGoogleCallback';
import {AuthGoogleStart} from '@/server/routes/AuthGoogleStart';
import {GameHandler} from '../routes/Game';
import {GamesOverview} from '../routes/GamesOverview';
import {Context, IHandler} from '../routes/IHandler';
import {Load} from '../routes/Load';
import {LoadGame} from '../routes/LoadGame';
import {Login} from '../routes/Login';
import {PlayerBootstrapV2} from '../routes/PlayerBootstrapV2';
import {PlayerInput} from '../routes/PlayerInput';
import {PlayerInputV2} from '../routes/PlayerInputV2';
import {PlayerUndoV2} from '../routes/PlayerUndoV2';
import {Reset} from '../routes/Reset';
import {ServeApp} from '../routes/ServeApp';
import {ApiAssembler, ApiAssemblerValues} from '../routes/ApiAssembler';
import {ServeAsset} from '../routes/ServeAsset';
import {serverId, statsId} from '../utils/server-ids';
import {newIpBlocklist} from './IPBlocklist';
import {newIpTracker} from './IPTracker';
import {accessAuditFromEnv, accessAuditWithClientId} from './AccessAudit';
import {SessionManager} from './auth/SessionManager';
import {Database} from '@/server/database/Database';
import {AuthCookies} from '@/server/server/auth/authcookies';
import {CookieName} from '@/server/server/auth/CookieName';
import {AuthUser, configuredLoginProviders} from '@/server/server/auth/AuthUser';
import {getOrSetAccessAuditClientId} from './accessAuditClientId';
import {getClientIp} from './clientIp';
import {Account} from '@/server/server/auth/Account';
import {EndGameLog} from '../routes/EndGameLog';
import {UrlParams} from '../routes/UrlParams';
import * as responses from './responses';
import {AppError} from './AppError';
import {capture, ErrorDiagnosticContext} from './SentryReporter';
import {isPromotionWriteBlocked} from './PromotionWriteGate';
import {stringToBoolean} from '@/server/database/utils';

const metrics = {
  request_count: new prometheus.Counter({
    name: 'http_request_count',
    help: 'Request count',
    registers: [prometheus.register],
    labelNames: ['path', 'method', 'logged_in'] as const,
  }),
  request_bytes: new prometheus.Histogram({
    name: 'http_request_bytes',
    help: 'Request bytes',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304],
  }),
  latency: new prometheus.Histogram({
    name: 'http_request_latency',
    help: 'Request latency in milliseconds',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [0, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000, 2500, 5000, 10000, 20000],
  }),
  response_count: new prometheus.Counter({
    name: 'http_response_count',
    help: 'Response count',
    registers: [prometheus.register],
    labelNames: ['code', 'path', 'method'] as const,
  }),
  response_bytes: new prometheus.Histogram({
    name: 'http_response_bytes',
    help: 'Response bytes',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304],
  }),
};


const clock = new Clock();

const ips = (process.env.IP_BLOCKLIST ?? '').trim().split(' ');
const ipBlocklist = newIpBlocklist(ips);
const ipTracker = newIpTracker();
const accessAudit = accessAuditFromEnv(process.env);

const handlers: Map<string, IHandler> = new Map(
  [
    ['', ServeApp.INSTANCE],
    [paths.ADMIN, ServeApp.INSTANCE],
    [paths.ASSEMBLER, ServeApp.INSTANCE],
    [paths.API_ASSEMBLER, ApiAssembler.INSTANCE],
    [paths.API_ASSEMBLER_VALUES, ApiAssemblerValues.INSTANCE],
    [paths.API_SURRENDER, ApiSurrender.INSTANCE],
    [paths.API_AI_FEEDBACK, ApiAiFeedback.INSTANCE],
    [paths.API_CLONEABLEGAME, ApiCloneableGame.INSTANCE],
    [paths.API_CREATEGAME, ApiCreateGame.INSTANCE],
    [paths.API_DELETE_GAME, ApiDeleteGame.INSTANCE],
    [paths.API_BOARD_PREVIEW, ApiBoardPreview.INSTANCE],
    [paths.API_GAME, ApiGame.INSTANCE],
    [paths.API_GAME_HISTORY, ApiGameHistory.INSTANCE],
    [paths.API_GAME_LOGS, ApiGameLogs.INSTANCE],
    [paths.API_GAMES, ApiGames.INSTANCE],
    [paths.API_HEAP_SNAPSHOT, ApiHeapSnapshot.INSTANCE],
    [paths.API_IPS, ApiIPs.INSTANCE],
    [paths.API_LOGOUT, ApiLogout.INSTANCE],
    [paths.API_ME, ApiMe.INSTANCE],
    [paths.API_ME_GAMES, ApiMeGames.INSTANCE],
    [paths.API_METRICS, ApiMetrics.INSTANCE],
    [paths.API_MY_GAMES, ApiMyGames.INSTANCE],
    [paths.API_PLAYER, ApiPlayer.INSTANCE],
    [paths.API_REPLAY, ApiReplay.INSTANCE],
    [paths.API_PROFILE, ApiProfile.INSTANCE],
    [paths.API_SPECTATOR, ApiSpectator.INSTANCE],
    [paths.API_STATS, ApiStats.INSTANCE],
    [paths.API_WAITING_FOR, ApiWaitingFor.INSTANCE],
    [paths.API_WRYBIT_STATS, ApiWrybitStats.INSTANCE],
    [paths.AUTH_DISCORD_CALLBACK, AuthDiscordCallback.INSTANCE],
    [paths.AUTH_DISCORD_START, AuthDiscordStart.INSTANCE],
    [paths.AUTH_GOOGLE_CALLBACK, AuthGoogleCallback.INSTANCE],
    [paths.AUTH_GOOGLE_START, AuthGoogleStart.INSTANCE],
    [paths.AUTOPASS, Autopass.INSTANCE],
    [paths.CARD_LIBRARY, ServeApp.INSTANCE],
    [paths.CARDS, ServeApp.INSTANCE],
    [paths.CUSTOM_CARD_MAKER, ServeApp.INSTANCE],
    [paths.API_CUSTOM_CARD_LIBRARY, ApiCustomCardLibrary.INSTANCE],
    [paths.API_CUSTOM_CARD_LIBRARY_REVIEW, ApiCustomCardLibraryReview.INSTANCE],
    [paths.END_GAME_LOG, EndGameLog.INSTANCE],
    ['favicon.ico', ServeAsset.INSTANCE],
    [paths.GAME, GameHandler.INSTANCE],
    [paths.GAMES_OVERVIEW, GamesOverview.INSTANCE],
    [paths.HELP, ServeApp.INSTANCE],
    [paths.LOAD, Load.INSTANCE],
    [paths.LOAD_GAME, LoadGame.INSTANCE],
    [paths.LOGIN, Login.INSTANCE],
    [paths.MAP_EDITOR, ServeApp.INSTANCE],
    [paths.MAP_LIBRARY, ServeApp.INSTANCE],
    [paths.API_MAP_LIBRARY, ApiMapLibrary.INSTANCE],
    [paths.API_MAP_LIBRARY_REVIEW, ApiMapLibraryReview.INSTANCE],
    ['release.json', ServeAsset.INSTANCE],
    [paths.ME, ServeApp.INSTANCE],
    [paths.ME_GAMES, ServeApp.INSTANCE],
    [paths.NEW_GAME, ServeApp.INSTANCE],
    [paths.PLAYER, ServeApp.INSTANCE],
    [paths.PLAYER_INPUT, PlayerInput.INSTANCE],
    [paths.PLAYER_INPUT_V2, PlayerInputV2.INSTANCE],
    [paths.PLAYER_BOOTSTRAP_V2, PlayerBootstrapV2.INSTANCE],
    [paths.PLAYER_UNDO_V2, PlayerUndoV2.INSTANCE],
    [paths.RESET, Reset.INSTANCE],
    [paths.REPLAY, ServeApp.INSTANCE],
    [paths.SPECTATOR, ServeApp.INSTANCE],
    [paths.STATS, ServeApp.INSTANCE],
    ['sw.js', ServeAsset.INSTANCE],
    [paths.THE_END, ServeApp.INSTANCE],
  ],
);

function getHandler(pathname: string): IHandler | undefined {
  const handler: IHandler | undefined = handlers.get(pathname);
  if (handler !== undefined) {
    return handler;
  }
  if (pathname.startsWith('assets/')) {
    return ServeAsset.INSTANCE;
  }
  if (pathname.startsWith('chunks/')) {
    return ServeAsset.INSTANCE;
  }
  // Hashed Vite entry and component stylesheet (build/index.html points at them).
  if (/^main-[A-Za-z0-9_-]+\.js(\.map)?$/.test(pathname)) {
    return ServeAsset.INSTANCE;
  }
  if (/^client-[A-Za-z0-9_-]+\.css(\.map)?$/.test(pathname)) {
    return ServeAsset.INSTANCE;
  }
  // Dynamic ELO snapshots are public assets, but they are not under /assets/:
  // route them explicitly to ServeAsset so /elo/data.json does not fall through
  // to the generic 404 handler.
  if (pathname === 'elo' || pathname === 'solo' || pathname === 'elo-data.json' || pathname === 'solo-records.json' ||
      pathname === 'elo-data' || pathname === 'solo-records' || pathname === 'elo-data/' || pathname === 'solo-records/' ||
      pathname.startsWith('elo/') || pathname.startsWith('solo/')) {
    return ServeAsset.INSTANCE;
  }
  return undefined;
}

// Metrics labels must survive a deploy: strip the Vite content hash from build files.
// assets/ stays aggregated as before; chunks keep their logical name.
export function metricsPathOf(pathname: string): string {
  if (pathname.startsWith('assets/')) {
    return 'assets/';
  }
  // Remove the hash part from the name, eg: main-A1b2C3d4.js => main.js
  return pathname.replace(/-[A-Za-z0-9_-]{8}(?=\.(?:js|css)(?:\.map)?$)/, '');
}

const AUTH_ENABLED = stringToBoolean(process.env.AUTH_ENABLED, false);
const LOGIN_PROVIDERS = configuredLoginProviders();

async function getAuthenticatedUser(req: Request): Promise<{user: AuthUser | undefined, account: Account | undefined, sessionid: SessionId | undefined}> {
  const sessionManager = SessionManager.getInstance();
  let user: AuthUser | undefined = undefined;
  let account: Account | undefined = undefined;
  let sessionid: SessionId | undefined = undefined;
  try {
    sessionid = AuthCookies.extract(req, CookieName.sessionId);
    if (sessionid !== undefined) {
      const session = sessionManager.get(sessionid);
      user = session?.authUser;
      if (session?.accountId !== undefined) {
        account = await Database.getInstance().accounts?.getAccount(session.accountId);
      }
    }
  } catch (e) {
    console.error('While extracting cookies', e);
  }
  return {user, account, sessionid};
}

type CaptureError = (error: unknown, context: ErrorDiagnosticContext) => void;

export async function processRequest(
  req: Request,
  res: Response,
  captureError: CaptureError = capture,
): Promise<void> {
  const start = process.hrtime.bigint();
  let metricsPathname = '_unknown_';
  let requestRoute: string | undefined;
  let loggedIn = false;
  try {
    const clientIp = getClientIp(req);
    ipTracker.add(clientIp.address);
    if (ipBlocklist.isBlocked(clientIp.address)) {
      responses.notFound(req, res);
      return;
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    if (req.url === undefined) {
      responses.notFound(req, res);
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    if (isPromotionWriteBlocked(req.method)) {
      responses.serviceUnavailable(res);
      return;
    }
    const accessAuditClientId = process.env.TM_ACCESS_AUDIT === '1' ? getOrSetAccessAuditClientId(req, res) : undefined;

    const pathname = url.pathname.substring(1); // Remove leading '/'
    requestRoute = url.pathname;
    const handler = getHandler(pathname);
    if (handler !== undefined) {
      metricsPathname = metricsPathOf(pathname);
      const {user, account, sessionid} = await getAuthenticatedUser(req);
      const sessionManager = SessionManager.getInstance();
      loggedIn = user !== undefined;
      const ctx: Context = {
        url: url,
        clock,
        gameLoader: GameLoader.getInstance(),
        sessionManager,
        ip: clientIp.address,
        clientIp,
        ipTracker: ipTracker,
        accessAudit: accessAuditWithClientId(accessAudit, accessAuditClientId),
        ids: {
          serverId,
          statsId,
        },
        sessionid: sessionid,
        user: user,
        account: account,
        requireLoginEnabled: AUTH_ENABLED,
        loginProviders: LOGIN_PROVIDERS,
        urlParams: new UrlParams(url.searchParams),
      };

      receiveNetworkFailures(pathname, req, res);
      const trace = req.method === 'POST' && (pathname === paths.PLAYER_INPUT || pathname === paths.PLAYER_INPUT_V2) ?
        inputTraceId(req) : undefined;
      if (trace) {
        console.info('game_input_received', trace);
      }
      await handler.processRequest(req, res, ctx);
      if (trace) {
        console.info('game_input_response', trace, res.statusCode);
      }
    } else {
      responses.notFound(req, res);
    }
  } catch (error) {
    if (!(error instanceof AppError) && !(error instanceof InputError)) {
      const context: ErrorDiagnosticContext = {
        boundary: 'request',
        method: req.method?.trim().toUpperCase(),
      };
      if (requestRoute !== undefined) {
        context.route = requestRoute;
      }
      try {
        captureError(error, context);
      } catch (_reporterError) {
        // Reporting is best-effort and must never replace the request error.
      }
    }
    throw error;
  } finally {
    const durationNanos = Number(process.hrtime.bigint() - start);
    const durationMillis = durationNanos / 1_000_000;
    metrics.request_count.inc({path: metricsPathname, method: req.method, logged_in: String(loggedIn)});
    metrics.request_bytes.observe({path: metricsPathname}, Number(req.headers['content-length'] || 0));
    metrics.response_count.inc({code: res.statusCode.toString(), path: metricsPathname, method: req.method});
    metrics.response_bytes.observe({path: metricsPathname}, Number(res.getHeader('content-length') || 0));
    metrics.latency.observe({path: metricsPathname}, Number(durationMillis));
  }
}
