import * as responses from '../server/responses';
import {Server} from '../models/ServerModel';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {getUserAgent} from './auditRequest';
import {RouteError} from './RouteError';
import {IPlayer} from '../IPlayer';
import {IGame} from '../IGame';
import {stringToBoolean} from '@/server/database/utils';
import {Database} from '@/server/database/Database';

export class ApiPlayer extends Handler {
  public static readonly INSTANCE = new ApiPlayer();

  /**
   * `allowMultipleSeats` lets one user claim several seats in the same game, which is useful for testing.
   */
  public constructor(private readonly allowMultipleSeats = stringToBoolean(process.env.AUTH_ALLOW_MULTIPLE_SEATS, false)) {
    super();
  }

  private recordDeniedView(req: Request, ctx: Context, game: IGame, player: IPlayer): void {
    ctx.accessAudit.record({
      event: 'player_view_denied',
      method: req.method ?? '',
      path: 'api/player',
      gameId: game.id,
      participantId: player.id,
      participantKind: 'player',
      clientIp: ctx.clientIp,
      userAgent: getUserAgent(req),
    });
  }

  public override async get(req: Request, res: Response, ctx: Context): Promise<void> {
    const playerId = ctx.urlParams.playerId('id');
    const game = await ctx.gameLoader.getGame(playerId);
    if (game === undefined) {
      throw RouteError.notFound();
    }
    let player: IPlayer;
    try {
      player = game.getPlayerById(playerId);
    } catch (err) {
      console.warn(`unable to find player ${playerId}`, err);
      throw RouteError.notFound();
    }
    await this.maybeClaimSeat(player, ctx);
    const serverIdAccess = this.hasServerIdAccess(ctx);
    const authorized = serverIdAccess || this.isPlayerUser(player, ctx);
    if (!authorized) {
      this.recordDeniedView(req, ctx, game, player);
      if (this.requiresLogin(game, ctx)) {
        if (ctx.user === undefined) {
          responses.unauthorized(req, res);
        } else {
          responses.loginRequired(req, res, game.spectatorId);
        }
      } else if (player.owner !== undefined && ctx.user === undefined) {
        responses.unauthorized(req, res);
      } else {
        responses.notAuthorized(req, res);
      }
      return;
    }

    ctx.ipTracker.addParticipant(playerId, ctx.ip);
    ctx.accessAudit.record({
      event: 'player_view',
      method: req.method ?? '',
      path: 'api/player',
      gameId: game.id,
      participantId: playerId,
      participantKind: 'player',
      clientIp: ctx.clientIp,
      userAgent: getUserAgent(req),
    });
    responses.writeJson(res, ctx, Server.getPlayerModel(player));
  }

  /**
   * Gives an unclaimed seat in a game that requires login to the logged-in caller.
   *
   * The seat goes to the caller's account and takes its display name. Without an account, it goes to the caller's
   * login and takes the login's name, `AuthUser.name`. An account also records the seat among its seats.
   *
   * A caller who already holds another seat in the game doesn't get this one, unless `allowMultipleSeats` is set.
   */
  private async maybeClaimSeat(player: IPlayer, ctx: Context): Promise<void> {
    const login = ctx.user;
    if (!this.requiresLogin(player.game, ctx) || player.owner !== undefined || login === undefined) {
      return;
    }
    if (!this.allowMultipleSeats && player.game.players.some((p) => this.isOwner(p.owner, ctx))) {
      return;
    }
    const previousName = player.name;
    player.user = login.id;
    player.owner = ctx.account?.id ?? login.id;
    player.name = ctx.account?.displayName ?? login.name;
    try {
      await ctx.gameLoader.saveGame(player.game);
    } catch (e) {
      player.owner = undefined;
      player.name = previousName;
      throw e;
    }
    // TODO(kberg): Save the game and add the seat in one transaction. If adding the seat fails, the account holds a
    // seat it has no record of.
    if (ctx.account !== undefined) {
      await Database.getInstance().accounts?.addAccountSeat({
        accountId: ctx.account.id,
        gameId: player.game.id,
        playerId: player.id,
        claimedTimeMillis: ctx.clock.now(),
      });
    }
  }
}
