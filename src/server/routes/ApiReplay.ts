import {Handler} from './Handler';
import {Context} from './IHandler';
import {RouteError} from './RouteError';
import {Request} from '@/server/Request';
import {Response} from '@/server/Response';
import {Database} from '@/server/database/Database';
import {IDatabase} from '@/server/database/IDatabase';
import {GameId, SpectatorId, isGameId, isSpectatorId} from '@/common/Types';
import {ReplayFrame, ReplayIndex} from '@/common/models/ReplayModel';
import {toReplayFrame} from '@/server/replay/ReplayFrame';

export class ApiReplay extends Handler {
  public static readonly INSTANCE = new ApiReplay();
  private static readonly MAX_CONCURRENT = 4;
  private static readonly MAX_SAVES = 4096;
  private static readonly MAX_FRAME_BYTES = 8 * 1024 * 1024;
  private active = 0;

  private constructor() {
    super();
  }

  public override async processRequest(req: Request, res: Response, ctx: Context): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    await super.processRequest(req, res, ctx);
  }

  public override async get(_req: Request, res: Response, ctx: Context): Promise<void> {
    const rawId = ctx.urlParams.stringOrUndefined('id');
    const value = ctx.urlParams.stringOrUndefined('saveId');
    if (rawId === undefined || rawId.length === 0 || rawId.length > 64 ||
      (value !== undefined && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))))) {
      throw RouteError.badRequest('Invalid replay request');
    }
    const requestedGameId = isGameId(rawId) ? rawId : undefined;
    const requestedSpectatorId = isSpectatorId(rawId) ? rawId : undefined;
    if (requestedGameId === undefined && requestedSpectatorId === undefined) {
      throw RouteError.badRequest('Invalid replay request');
    }
    if (this.active >= ApiReplay.MAX_CONCURRENT) {
      res.setHeader('Retry-After', '1');
      res.writeHead(429);
      res.end('Replay busy');
      return;
    }
    this.active++;
    try {
      const db = Database.getInstance();
      const ledger = await db.getParticipants();
      let entry;
      if (requestedGameId !== undefined) {
        entry = ledger.find((entry) => entry.gameId === requestedGameId);
      } else if (requestedSpectatorId !== undefined) {
        entry = ledger.find((entry) => entry.participantIds.includes(requestedSpectatorId));
      }
      let result: ReplayFrame | ReplayIndex;
      if (entry === undefined) {
        if (requestedGameId === undefined) {
          throw RouteError.notFound('Replay unavailable');
        }
        result = await this.live(ctx, requestedGameId, value);
      } else {
        const latest = await this.current(db, entry.gameId, requestedSpectatorId);
        const expectedSpectatorId = latest.spectatorId;
        const saveIds = await db.getSaveIds(entry.gameId);
        if (saveIds.length === 0 || saveIds.length > ApiReplay.MAX_SAVES || saveIds.some((id) => !Number.isSafeInteger(id) || id < 0)) {
          throw new Error('Invalid replay index');
        }
        const orderedIds = Array.from(new Set(saveIds)).sort((a, b) => a - b);
        if (value === undefined) {
          result = {name: latest.name, gameId: entry.gameId, spectatorId: expectedSpectatorId, saveIds: orderedIds};
        } else {
          const saveId = Number(value);
          if (!orderedIds.includes(saveId)) {
            throw RouteError.notFound('Save unavailable');
          }
          const saved = await db.getGameVersion(entry.gameId, saveId);
          if (saved.id !== entry.gameId || saved.lastSaveId !== saveId || saved.spectatorId !== expectedSpectatorId ||
            Buffer.byteLength(JSON.stringify(saved)) > ApiReplay.MAX_FRAME_BYTES) {
            throw new Error('Invalid replay frame');
          }
          result = toReplayFrame(saved);
        }
        await this.current(db, entry.gameId, requestedSpectatorId, expectedSpectatorId);
      }
      const json = JSON.stringify(result);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Length', String(Buffer.byteLength(json)));
      res.end(json);
    } catch (error) {
      if (error instanceof RouteError) {
        throw error;
      }
      throw RouteError.internalServerError('Replay unavailable');
    } finally {
      this.active--;
    }
  }

  private async current(db: IDatabase, gameId: GameId, requestedSpectatorId?: SpectatorId, expectedSpectatorId?: SpectatorId) {
    const latest = await db.getGame(gameId);
    if (latest.id !== gameId ||
      (requestedSpectatorId !== undefined && latest.spectatorId !== requestedSpectatorId) ||
      (expectedSpectatorId !== undefined && latest.spectatorId !== expectedSpectatorId)) {
      throw RouteError.notFound('Replay unavailable');
    }
    return latest;
  }

  private async live(ctx: Context, gameId: GameId, value: string | undefined): Promise<ReplayFrame | ReplayIndex> {
    let game;
    try {
      game = await ctx.gameLoader.getGame(gameId);
    } catch {
      game = undefined;
    }
    if (game === undefined || game.id !== gameId) {
      throw RouteError.notFound('Replay unavailable');
    }
    if (!Number.isSafeInteger(game.lastSaveId) || game.lastSaveId < 0) {
      throw new Error('Invalid replay index');
    }
    const saveIds = [game.lastSaveId];
    if (value === undefined) {
      return {name: game.name, gameId, spectatorId: game.spectatorId, saveIds};
    }
    const saveId = Number(value);
    if (saveId !== game.lastSaveId) {
      throw RouteError.notFound('Save unavailable');
    }
    const saved = game.serialize();
    if (saved.id !== gameId || saved.lastSaveId !== saveId ||
      Buffer.byteLength(JSON.stringify(saved)) > ApiReplay.MAX_FRAME_BYTES) {
      throw new Error('Invalid replay frame');
    }
    return toReplayFrame(saved);
  }
}
