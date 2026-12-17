import * as responses from '../server/responses';
import {Server} from '../models/ServerModel';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {getUserAgent} from './auditRequest';
import {RouteError} from './RouteError';
import {IPlayer} from '@/server/IPlayer';
import {IGame} from '@/server/IGame';
import {stringToBoolean} from '@/server/database/utils';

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

    const serverIdAccess = this.hasServerIdAccess(ctx);
    // A game that requires login is governed by `isPlayerUser` below, including when the server
    // has Require Login turned off, which opens such a game to anyone.
    if (game.gameOptions.experiment?.auth !== true) {
      if (player.user !== undefined && ctx.user === undefined && !serverIdAccess) {
        this.recordDeniedView(req, ctx, game, player);
        responses.unauthorized(req, res);
        return;
      }
      if (!this.isUser(player.user, ctx) && !serverIdAccess) {
        this.recordDeniedView(req, ctx, game, player);
        responses.notAuthorized(req, res);
        return;
      }
    }

    await this.maybeClaimSeat(player, ctx);
    if (!this.isPlayerUser(player, ctx) && !serverIdAccess) {
      this.recordDeniedView(req, ctx, game, player);
      if (this.requiresLogin(game, ctx)) {
        if (ctx.user === undefined) {
          responses.unauthorized(req, res);
        } else {
          responses.loginRequired(req, res, game.spectatorId);
        }
        return;
      }
      throw RouteError.forbidden();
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
   * The seat takes the caller's Discord display name, or their username when they have none.
   *
   * A caller who already holds another seat in the game doesn't get this one, unless `allowMultipleSeats` is set.
   */
  private async maybeClaimSeat(player: IPlayer, ctx: Context): Promise<void> {
    const user = ctx.user;
    if (!this.requiresLogin(player.game, ctx) || player.user !== undefined || user === undefined) {
      return;
    }
    if (!this.allowMultipleSeats && player.game.players.some((p) => p.user === user.id)) {
      return;
    }
    const previousName = player.name;
    player.user = user.id;
    player.name = user.global_name ?? user.username;
    try {
      await ctx.gameLoader.saveGame(player.game);
    } catch (e) {
      player.user = undefined;
      player.name = previousName;
      throw e;
    }
  }
}
