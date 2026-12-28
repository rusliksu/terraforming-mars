import {Phase} from '@/common/Phase';
import type {IGame} from '@/server/IGame';
import type {IPlayer} from '@/server/IPlayer';

// Keep replaced instances closed to requests whose body was still in flight at restore time.
const restoring = new WeakSet<IGame>();

export function isRestoringTurn(game: IGame): boolean {
  return restoring.has(game);
}

export function beginTurnRestore(game: IGame): void {
  restoring.add(game);
}

export function cancelTurnRestore(game: IGame): void {
  restoring.delete(game);
}

export function availableTurnUndo(player: IPlayer) {
  const game = player.game;
  const next = game.activePlayer;
  const undo = game.turnUndo;
  if (undo === undefined || undo.playerId !== player.id || game.phase !== Phase.ACTION ||
      !game.gameOptions.turnBasedGame || !(game.gameOptions.undoOption || game.gameOptions.undoStepOption) ||
      undo.generation !== game.generation || undo.inputSeq !== game.shadowInputSeq ||
      next === player || next.actionsTakenThisRound !== 0 || next.getWaitingFor()?.buttonLabel !== 'Take action' ||
      game.players.some((p) => p !== next && p.getWaitingFor() !== undefined) ||
      [player, next].some((p) => p.aiLevel !== undefined || game.botPlayerIds.has(p.id) || game.surrenderedPlayerIds.has(p.id)) ||
      isRestoringTurn(game)) {
    return undefined;
  }
  return undo;
}
