import {Phase} from '@/common/Phase';
import {isPlayerId, PlayerId} from '@/common/Types';
import {IPlayer} from '@/server/IPlayer';
import {Request} from '@/server/Request';
import {Response} from '@/server/Response';
import {Handler} from '@/server/routes/Handler';
import {Context} from '@/server/routes/IHandler';
import {readBody} from '@/server/routes/readBody';
import {RouteError} from '@/server/routes/RouteError';
import {writeJson} from '@/server/server/responses';

const MAX_GAMES = 30;

function parsePlayerIds(body: string): Array<PlayerId> {
  let ids: unknown;
  try {
    ids = JSON.parse(body)?.playerIds;
  } catch {
    throw RouteError.badRequest('Invalid JSON');
  }
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_GAMES ||
      !ids.every((id): id is PlayerId => isPlayerId(id) && /^p[a-zA-Z0-9_-]{1,63}$/.test(id)) ||
      new Set(ids).size !== ids.length) {
    throw RouteError.badRequest('Invalid player links');
  }
  return ids;
}

function needsInput(player: IPlayer): boolean {
  const game = player.game;
  if (player.aiLevel !== undefined || game.botPlayerIds.has(player.id) || game.surrenderedPlayerIds.has(player.id)) {
    return false;
  }
  const input = player.getWaitingFor();
  return input !== undefined && !input.optional;
}

/** Returns the turn summaries for the Elo page in request order, without claiming seats or echoing private links. */
export class ApiMyGames extends Handler {
  public static readonly INSTANCE = new ApiMyGames();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    const playerIds = parsePlayerIds(await readBody(req, 2500));
    const games = [];
    for (const id of playerIds) {
      const game = await ctx.gameLoader.getGame(id);
      const player = game?.players.find((p) => p.id === id);
      if (game === undefined || player === undefined || !this.isPlayerUser(player, ctx)) {
        games.push({status: 'unavailable'});
        continue;
      }
      const waiting = game.phase === Phase.END ? [] : game.playersInGenerationOrder.filter(needsInput);
      games.push({
        status: game.phase === Phase.END ? 'over' : waiting.includes(player) ? 'your-turn' : 'waiting',
        playerName: player.name,
        opponents: game.players.filter((p) => p !== player).map((p) => p.name),
        generation: game.getGeneration(),
        board: game.gameOptions.boardName,
        waitingFor: waiting.map((p) => p.name),
      });
    }
    res.setHeader('Cache-Control', 'private, no-store');
    writeJson(res, ctx, {games});
  }
}
