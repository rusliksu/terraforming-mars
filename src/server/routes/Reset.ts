import * as responses from '../server/responses';
import {Server} from '../models/ServerModel';
import {Handler} from './Handler';
import {Context} from './IHandler';
import type {IGame} from '@/server/IGame';
import {IPlayer} from '../IPlayer';
import {Request} from '../Request';
import {Response} from '../Response';
import {appendCanceledLogMessages} from '../logs/appendCanceledLogMessages';
import {hasRevealedHiddenInformation} from '../game/hasRevealedHiddenInformation';
import {ActionReplayMismatch, stepBackActionInput} from '../game/ActionReplay';
import {HIDDEN_INFORMATION_UNDO_CONFIRMATION_REQUIRED} from '../../common/undo';
import {AppErrorResponse, UNDO_REVEALED_HIDDEN_INFORMATION} from '../../common/app/AppErrorId';
import {statusCode} from '../../common/http/statusCode';
import {logIrreversibleUndo} from '../logs/logIrreversibleUndo';
import {availableTurnUndo, beginTurnRestore, cancelTurnRestore, isRestoringTurn} from '@/server/game/TurnUndo';
import {sendTurnUndoNotice} from '@/server/TelegramBot';
import {Phase} from '@/common/Phase';
import {RouteError} from './RouteError';

/**
 * Reloads the game from the last action.
 *
 * The active player can reset an action. In async games the previous player
 * can also reclaim an unanswered turn through a separate POST.
 *
 * Crossing a hidden-information boundary requires explicit confirmation.
 */
export class Reset extends Handler {
  public static readonly INSTANCE = new Reset();
  private constructor() {
    super();
  }

  /** Takes back the last action only while the recipient is still on their first prompt. */
  public override async post(_req: Request, res: Response, ctx: Context): Promise<void> {
    const playerId = ctx.urlParams.playerId('id');
    const game = await ctx.gameLoader.getGame(playerId);
    if (!game || ctx.urlParams.get('mode') !== 'handoff') {
      throw RouteError.notFound();
    }
    const player = game.getPlayerById(playerId);
    if (!this.isPlayerUser(player, ctx) && !this.hasServerIdAccess(ctx)) {
      throw RouteError.forbidden();
    }
    const undo = availableTurnUndo(player);
    if (!undo || undo.id !== ctx.urlParams.get('turnUndoId')) {
      throw RouteError.badRequest('This action can no longer be taken back. Refresh the game.');
    }
    const recipient = game.activePlayer;
    beginTurnRestore(game);
    let restored: IGame | undefined;
    try {
      await game.saveGamePromise;
      const before = await ctx.gameLoader.getGameAt(game.id, undo.saveId);
      if (before.activePlayer.id !== playerId || before.generation !== game.generation ||
          before.phase !== Phase.ACTION || before.shadowInputSeq >= undo.inputSeq) {
        throw RouteError.badRequest('The previous action is no longer available.');
      }
      const hidden = hasRevealedHiddenInformation(game, before, player);
      if (hidden && ctx.url.searchParams.get('confirmHiddenInformation') !== 'true') {
        writeHiddenInformationWarning(res);
        return;
      }
      restored = await ctx.gameLoader.restoreGameAt(game.id, undo.saveId, {current: game, hidden});
    } finally {
      if (!restored) {
        cancelTurnRestore(game);
      }
    }
    const previousRecipient = restored.getPlayerById(recipient.id);
    previousRecipient.clearTelegramTurnNotices();
    if (previousRecipient.telegramID) {
      void sendTurnUndoNotice({
        id: previousRecipient.id,
        name: previousRecipient.name,
        telegramID: previousRecipient.telegramID,
        lastNoticeMessageId: previousRecipient.lastNoticeMessageId,
        game: restored,
      }, player.name);
    }
    responses.writeJson(res, ctx, Server.getPlayerModel(restored.getPlayerById(playerId)));
  }

  public override async get(req: Request, res: Response, ctx: Context): Promise<void> {
    const playerId = ctx.urlParams.playerId('id');

    // This is the exact same code as in `ApiPlayer`. I bet it's not the only place.
    const game = await ctx.gameLoader.getGame(playerId);
    if (game === undefined) {
      throw RouteError.notFound();
    }
    if (isRestoringTurn(game) || ctx.url.searchParams.get('mode') === 'handoff') {
      throw RouteError.badRequest('Cannot reset during a turn handoff.');
    }
    if (game.surrenderedPlayerIds.has(playerId) && !this.hasServerIdAccess(ctx)) {
      responses.badRequest(req, res, 'surrendered player is controlled by a bot');
      return;
    }

    const stepMode = ctx.url.searchParams.get('mode') === 'step';
    const researchMode = ctx.url.searchParams.get('mode') === 'research';
    const undoEnabled = stepMode ?
      game.gameOptions.undoStepOption === true :
      researchMode ?
        game.gameOptions.undoStepOption === true :
        game.players.length === 1 || game.gameOptions.undoOption === true || game.gameOptions.undoStepOption === true;
    if (!undoEnabled) {
      responses.badRequest(
        req,
        res,
        stepMode ? 'Undo one step requires the experimental game option to be enabled' :
          researchMode ? 'Undo card purchase requires the experimental game option to be enabled' :
            'Cancel action requires undo to be enabled',
      );
      return;
    }

    let player: IPlayer | undefined;
    try {
      player = game.getPlayerById(playerId);
    } catch (err) {
      console.warn(`unable to find player ${playerId}`, err);
    }
    if (player === undefined) {
      throw RouteError.notFound();
    }
    if (!this.isPlayerUser(player, ctx) && !this.hasServerIdAccess(ctx)) {
      throw RouteError.forbidden();
    }
    if (researchMode) {
      try {
        player.undoResearchPurchase();
        await ctx.gameLoader.add(game);
        responses.writeJson(res, ctx, Server.getPlayerModel(player));
      } catch (error) {
        responses.badRequest(req, res, error instanceof Error ? error.message : 'Could not undo card purchase');
      }
      return;
    }
    if (player.game.activePlayer.id !== player.id) {
      throw RouteError.badRequest('Not the active player');
    }

    if (stepMode) {
      try {
        const currentGame = player.game;
        const replayedGame = stepBackActionInput(currentGame, player.id);
        const crossedHiddenInformation = hasRevealedHiddenInformation(
          currentGame,
          replayedGame,
          player,
          {restoredPromptCardsAreKnown: true},
        );
        if (crossedHiddenInformation &&
            ctx.url.searchParams.get('confirmHiddenInformation') !== 'true') {
          writeHiddenInformationWarning(res);
          return;
        }
        appendCanceledLogMessages(currentGame, replayedGame, replayedGame.actionReplayState?.lastStepBackLogStartIndex);
        if (crossedHiddenInformation) {
          logIrreversibleUndo(replayedGame, player.id);
        }
        replayedGame.undoCount = Math.max(replayedGame.undoCount, currentGame.undoCount) + 1;
        await ctx.gameLoader.add(replayedGame);
        responses.writeJson(res, ctx, Server.getPlayerModel(replayedGame.getPlayerById(player.id)));
        return;
      } catch (error) {
        if (!(error instanceof ActionReplayMismatch)) {
          console.error(error);
        }
        responses.badRequest(req, res, error instanceof Error ? error.message : 'Could not step back');
        return;
      }
    }

    try {
      const currentGame = player.game;
      const reloadedGame = await ctx.gameLoader.getGame(currentGame.id, /** force reload */ true);
      if (reloadedGame !== undefined) {
        const crossedHiddenInformation = hasRevealedHiddenInformation(currentGame, reloadedGame, player);
        if (crossedHiddenInformation &&
            ctx.url.searchParams.get('confirmHiddenInformation') !== 'true') {
          await ctx.gameLoader.add(currentGame);
          writeHiddenInformationWarning(res);
          return;
        }

        appendCanceledLogMessages(currentGame, reloadedGame);
        if (crossedHiddenInformation) {
          logIrreversibleUndo(reloadedGame, player.id);
        }
        const reloadedPlayer = reloadedGame.getPlayerById(player.id);
        reloadedGame.inputsThisRound = 0;
        reloadedGame.undoCount = Math.max(reloadedGame.undoCount, currentGame.undoCount) + 1;
        responses.writeJson(res, ctx, Server.getPlayerModel(reloadedPlayer));
        return;
      }
    } catch (err) {
      console.error(err);
    }
    responses.badRequest(req, res, 'Could not reset');
  }
}

function writeHiddenInformationWarning(res: Response): void {
  const response: AppErrorResponse = {
    id: UNDO_REVEALED_HIDDEN_INFORMATION,
    message: HIDDEN_INFORMATION_UNDO_CONFIRMATION_REQUIRED,
  };
  res.writeHead(statusCode.badRequest, {'Content-Type': 'application/json'});
  res.end(JSON.stringify(response));
}
