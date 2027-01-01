import {LogMessage} from '../../common/logs/LogMessage';
import {LogMessageType} from '../../common/logs/LogMessageType';
import {LogCursor, LogUpdate} from '@/common/models/LogUpdate';
import {ParticipantId} from '../../common/Types';
import {IGame} from '../IGame';
import {Phase} from '../../common/Phase';
import {Log} from '../../common/logs/Log';
import {LogMessageData} from '../../common/logs/LogMessageData';
import {LogMessageDataType} from '../../common/logs/LogMessageDataType';
import {aiPlayerOfLine, isSharedAiLine, spoilsOpenChoice} from '../aiFeedback/aiLogLines';
import {AiFeedbackStore} from '../aiFeedback/AiFeedbackStore';
import {AI_FEEDBACK_EMOJI} from '../../common/ai/AiFeedback';
import {Color} from '@/common/Color';

export class GameLogs {
  /** Combines the public price and the buyer's private selection without changing the saved log. */
  private purchaseForBuyer(summary: LogMessage, selection: LogMessage, color: Color): LogMessage | undefined {
    const [buyer, action, count, price] = summary.data;
    if (summary.playerId !== undefined || summary.canceled !== selection.canceled || summary.actionId !== selection.actionId ||
      buyer?.type !== LogMessageDataType.PLAYER || buyer.value !== color || action?.value !== 'bought') {
      return undefined;
    }

    const [first, second] = selection.data;
    if (summary.message === '${0} ${1} ${2} card(s)' && count?.value === '0' &&
      selection.message === 'You skipped ${0}' && first?.type === LogMessageDataType.CARDS) {
      return {...selection, actionStart: summary.actionStart, message: '${0} skipped ${1}', data: [buyer, first]};
    }
    if (summary.message !== '${0} ${1} ${2} card(s) for ${3}:r:mc:' || price?.type !== LogMessageDataType.RAW_STRING) {
      return undefined;
    }

    const cost: LogMessageData = {type: LogMessageDataType.MARKDOWN, value: price.value + ':r:mc:'};
    if (selection.message === '${0} bought ${1}' && first?.value === 'You' &&
      second?.type === LogMessageDataType.CARDS && second.value.length === Number(count?.value)) {
      return {...selection, actionStart: summary.actionStart, message: '${0} bought ${1} for ${2}', data: [buyer, second, cost]};
    }
    if (selection.message === 'You bought ${0} skipping ${1}' && first?.type === LogMessageDataType.CARDS &&
      first.value.length === Number(count?.value) && second?.type === LogMessageDataType.CARDS) {
      return {
        ...selection,
        actionStart: summary.actionStart,
        message: '${0} bought ${1} for ${2}, skipping ${3}',
        data: [buyer, first, cost, second],
      };
    }
    return undefined;
  }

  private normalizeCorporationSelection(message: LogMessage): LogMessage {
    const [selected, offered] = message.data;
    if (message.message !== 'You selected ${0} from ${1}' || message.data.length !== 2 ||
      selected?.type !== LogMessageDataType.CARD || offered?.type !== LogMessageDataType.CARDS) {
      return message;
    }
    const skipped = offered.value.filter((name) => name !== selected.value);
    return {
      ...message,
      message: skipped.length > 0 ? 'You selected ${0} skipping ${1}' : 'You selected ${0}',
      data: skipped.length > 0 ? [selected, {...offered, value: skipped}] : [selected],
    };
  }

  private shiftDataPlaceholders(message: string): string {
    return message.replace(/\$\{(\d{1,2})\}/gi, (_match, idx) => {
      return '${' + (Number(idx) + 1) + '}';
    });
  }

  private cloneMessage(message: LogMessage, text: string, data: Array<LogMessageData>): LogMessage {
    const clone = new LogMessage(message.type ?? LogMessageType.DEFAULT, text, data, message.playerId);
    clone.timestamp = message.timestamp;
    clone.canceled = message.canceled;
    clone.hiddenFor = message.hiddenFor;
    clone.actionId = message.actionId;
    clone.actionStart = message.actionStart;
    clone.actionEnd = message.actionEnd;
    clone.effect = message.effect;
    return clone;
  }

  private labelPrivateMessageOwner(message: LogMessage, game: IGame): LogMessage {
    if (message.playerId === undefined) {
      return message;
    }
    const player = game.players.find((player) => player.id === message.playerId);
    if (player === undefined) {
      return message;
    }

    const owner: LogMessageData = {type: LogMessageDataType.PLAYER, value: player.color};
    if (message.message.startsWith('You ')) {
      return this.cloneMessage(
        message,
        '${0} ' + this.shiftDataPlaceholders(message.message.substring(4)),
        [owner, ...message.data],
      );
    }
    const firstDatum = message.data[0];
    if (firstDatum?.type === LogMessageDataType.STRING && firstDatum.value === 'You') {
      return this.cloneMessage(message, message.message, [owner, ...message.data.slice(1)]);
    }
    return message;
  }

  private getRecentLogLimit(limit: string | null): number {
    if (limit === null) {
      return 50;
    }
    const parsed = Number(limit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return 50;
    }
    return Math.min(parsed, 100);
  }

  private getLogsForGeneration(messages: Array<LogMessage>, generation: number): Array<LogMessage> {
    let foundStart = generation === 1;
    const newMessages = [];
    for (const message of messages) {
      if (message.type === LogMessageType.NEW_GENERATION && message.canceled !== true) {
        const value = Number(message.data[0]?.value);
        if (value === generation) {
          foundStart = true;
        } else if (value === generation + 1) {
          break;
        }
      }
      if (foundStart === true) {
        newMessages.push(message);
      }
    }
    return newMessages;
  }

  public getLogsForGameView(playerId: ParticipantId, game: IGame, generation: string | number | null | undefined, limit: string | null = null): Array<LogMessage> {
    if (generation === null || generation === undefined) {
      return this.visibleMessages(playerId, game, game.gameLog, this.getRecentLogLimit(limit));
    }
    return this.visibleMessages(playerId, game, this.getLogsForGeneration(game.gameLog, Number(generation)));
  }

  private visibleMessages(playerId: ParticipantId, game: IGame, source: ReadonlyArray<LogMessage>, max = source.length): Array<LogMessage> {
    const showAllMessages = playerId === game.spectatorId && game.phase === Phase.END;
    const messagesForPlayer = (message: LogMessage) => {
      try {
        if (message === undefined || message === null) {
          return false;
        }
        if (message.hiddenFor?.includes(playerId)) {
          return false;
        }
        if (showAllMessages) {
          return true;
        }
        // Analysis game: the AI players' private lines are open to everyone – never those of humans
        if (isSharedAiLine(game, message) && !spoilsOpenChoice(game, message, playerId)) {
          return true;
        }
        return message.playerId === undefined || message.playerId === playerId;
      } catch (e) {
        console.error('Error checking message for player', e);
        return false;
      }
    };
    const labelOwner = (message: LogMessage): LogMessage => {
      const normalized = this.normalizeCorporationSelection(message);
      const labeled = showAllMessages ? this.labelPrivateMessageOwner(normalized, game) : normalized;
      let result = labeled;
      if (labeled.replayGlobalEffects !== undefined) {
        result = {...labeled};
        delete result.replayGlobalEffects;
      }
      return this.forReader(game, result, playerId);
    };
    const reader = game.players.find((player) => player.id === playerId);
    const visible: Array<LogMessage> = [];
    // Count displayed entries, including a complete purchase at the edge of the recent view.
    for (let index = source.length - 1; index >= 0 && visible.length < max; index--) {
      const message = source[index];
      if (!messagesForPlayer(message)) {
        continue;
      }
      const previous = source[index - 1];
      if (reader !== undefined && message.playerId === reader.id && index > 0 && messagesForPlayer(previous)) {
        const purchase = this.purchaseForBuyer(previous, message, reader.color);
        if (purchase !== undefined) {
          visible.push(purchase);
          index--;
          continue;
        }
      }
      visible.push(message);
    }
    return visible.reverse().map(labelOwner);
  }

  /**
   * Another player's (AI) private line goes out as a copy naming the AI by colour: its player id
   * would let the reader play the AI's seat.
   */
  private forReader(game: IGame, message: LogMessage, playerId: ParticipantId): LogMessage {
    if (message.playerId === undefined || message.playerId === playerId) {
      return message;
    }
    const owner = aiPlayerOfLine(game, message);
    if (owner === undefined) {
      return message;
    }
    const copy: LogMessage = {...message, aiInsight: owner.color};
    delete copy.playerId;
    return copy;
  }

  /**
   * The lines missing from a copy of the log that ends at `cursor`.
   *
   * If the cursor's timestamp doesn't match the game's log, some of the copy's lines were undone,
   * and the result is the whole log. An undefined `cursor` is an empty copy.
   */
  public getLogUpdate(playerId: ParticipantId, game: IGame, cursor: LogCursor | undefined): LogUpdate {
    const {gameLog} = game;
    // The caller expects the line at `cursor` to have the cursor's timestamp. If it doesn't, there was
    // an undo, so send the entire log.
    const canceled = gameLog.reduce((count, entry) => entry.canceled ? count + 1 : count, 0);
    const isCurrent = cursor !== undefined && gameLog[cursor.lines - 1]?.timestamp === cursor.timestamp &&
      (cursor.canceled ?? 0) === canceled;
    // Some earlier lines become visible when the AI makes a choice or the spectator reaches game end.
    const visibilityMayChange = game.gameOptions.aiAnalysis === true ||
      (game.phase === Phase.END && playerId === game.spectatorId);
    const start = isCurrent && !visibilityMayChange ? cursor.lines : 0;
    const finalLine = gameLog.at(-1);
    return {
      from: start,
      messages: this.visibleMessages(playerId, game, gameLog.slice(start)),
      cursor: finalLine === undefined ? undefined : {lines: gameLog.length, timestamp: finalLine.timestamp, canceled: canceled || undefined},
    };
  }

  public getLogsForGameEnd(game: IGame): Array<string> {
    if (game.phase !== Phase.END) {
      throw new Error('Game is not over');
    }

    // Analysis game: the ratings of a line follow it, so the evaluation reads them in place
    const ratings = game.gameOptions.aiAnalysis === true ? AiFeedbackStore.getInstance().entries(game.id) : [];
    const ratingLines = (message: LogMessage): Array<string> => ratings
      .filter((entry) => entry.messageId === message.id)
      .map((entry) => `    ${AI_FEEDBACK_EMOJI[entry.rating]} ${entry.name}${entry.text === '' ? '' : ': ' + entry.text}` +
        (entry.betterOptionLabel === undefined ? '' : ` → ${entry.betterOptionLabel}`));
    return game.gameLog.filter((message) => message.canceled !== true).flatMap((message) => [Log.applyData(this.labelPrivateMessageOwner(this.normalizeCorporationSelection(message), game), (datum: LogMessageData) => {
      if (datum.type === undefined || datum.value === undefined) {
        return '';
      }

      switch (datum.type) {
      case LogMessageDataType.PLAYER:
        for (const player of game.players) {
          if (datum.value === player.color) {
            return player.name;
          }
        }
        // Fall-back, show the player color.
        return datum.value;

      case LogMessageDataType.RESOURCE:
      case LogMessageDataType.PRODUCTION:
      case LogMessageDataType.CARD_RESOURCE:
        return Log.shortcode(datum) ?? datum.value.toString();

      case LogMessageDataType.CARD:
      case LogMessageDataType.GLOBAL_EVENT:
      case LogMessageDataType.TILE_TYPE:
      case LogMessageDataType.COLONY:
      default:
        return datum.value.toString();
      }
    }), ...ratingLines(message)]);
  }
}
