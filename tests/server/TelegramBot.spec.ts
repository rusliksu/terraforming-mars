import {expect} from 'chai';
import {EventEmitter} from 'events';
import * as fs from 'fs';
import https from 'https';
import * as os from 'os';
import * as path from 'path';
import {Phase} from '@/common/Phase';
import {newStandardDraft} from '@/server/Draft';
import {SelectCard} from '@/server/inputs/SelectCard';
import {SelectPayment} from '@/server/inputs/SelectPayment';
import {testGame} from '../TestGame';
import {TestPlayer} from '../TestPlayer';
import {Game} from '../../src/server/Game';
import {IGameLoader} from '../../src/server/database/IGameLoader';
import {InMemoryDatabase} from '../testing/InMemoryDatabase';
import {restoreTestDatabase, restoreTestGameLoader, setTestDatabase, setTestGameLoader} from '../testing/setup';
import {BotTakeoverManager} from '../../src/server/bot/BotTakeoverManager';
import {
  buildGameEndNoticeText,
  buildTurnNoticeText,
  deleteTurnNotice,
  pruneStaleTurnNotices,
  sendTurnUndoNotice,
  sendGameEndNotice,
  sendGameStartNotice,
  sendTurnNotice,
} from '../../src/server/TelegramBot';

describe('TelegramBot', () => {
  type TestTurnNoticeRecord = {
    gameId: string;
    playerId: string;
    chatId: string;
    messageId: number;
    turnNoticeKey?: string;
    updatedAt: string;
  };

  function withTelegramEnabled<T>(fn: (storePath: string) => Promise<T>): Promise<T> {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalTokenFile = process.env.TM_BOT_TOKEN_FILE;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_BOT_TOKEN_FILE;
    delete process.env.TM_DISABLE_TELEGRAM;
    return fn(storePath).finally(() => {
      fs.rmSync(storePath, {force: true});
      if (originalToken === undefined) {
        delete process.env.TM_BOT_TOKEN;
      } else {
        process.env.TM_BOT_TOKEN = originalToken;
      }
      if (originalDisabled === undefined) {
        delete process.env.TM_DISABLE_TELEGRAM;
      } else {
        process.env.TM_DISABLE_TELEGRAM = originalDisabled;
      }
      if (originalStore === undefined) {
        delete process.env.TM_TURN_NOTICE_STORE;
      } else {
        process.env.TM_TURN_NOTICE_STORE = originalStore;
      }
      if (originalTokenFile === undefined) {
        delete process.env.TM_BOT_TOKEN_FILE;
      } else {
        process.env.TM_BOT_TOKEN_FILE = originalTokenFile;
      }
    });
  }

  function writeTurnNoticeStore(storePath: string, key: string, record: TestTurnNoticeRecord): void {
    fs.writeFileSync(storePath, JSON.stringify({[key]: record}, null, 2));
  }

  function readTurnNoticeStore(storePath: string): Record<string, TestTurnNoticeRecord> {
    return JSON.parse(fs.readFileSync(storePath, 'utf8')) as Record<string, TestTurnNoticeRecord>;
  }

  function stubTelegramApi(response: object, ...nextResponses: Array<object>): {calls: Array<{path: string, body: any}>, restore: () => void} {
    const originalRequest = https.request;
    const calls: Array<{path: string, body: any}> = [];
    (https as any).request = (options: {path: string}, cb: (res: EventEmitter) => void) => {
      let requestBody = '';
      const req = new EventEmitter() as any;
      req.write = (chunk: string) => {
        requestBody += chunk;
      };
      req.end = () => {
        calls.push({path: options.path, body: JSON.parse(requestBody)});
        if (response instanceof Error) {
          req.emit('error', response);
          response = nextResponses.shift() ?? response;
          return;
        }
        const res = new EventEmitter();
        cb(res);
        res.emit('data', JSON.stringify(response));
        response = nextResponses.shift() ?? response;
        res.emit('end');
      };
      return req;
    };
    return {
      calls,
      restore: () => {
        (https as any).request = originalRequest;
      },
    };
  }

  function captureConsole(method: 'log' | 'warn'): {messages: Array<string>, restore: () => void} {
    const original = console[method];
    const messages: Array<string> = [];
    console[method] = ((...args: Array<unknown>) => {
      messages.push(args.map(String).join(' '));
    }) as typeof console[typeof method];
    return {
      messages,
      restore: () => {
        console[method] = original;
      },
    };
  }

  it('builds a useful turn notice with link and participants', () => {
    const text = buildTurnNoticeText({
      name: 'Руслан',
      id: 'p-ruslan',
      telegramID: '123456',
      lastNoticeMessageId: -1,
      game: {
        id: 'g5d00c8e62c26',
        name: 'Latent Hydrogen Mass',
        generation: 8,
        phase: 'action',
        players: [
          {name: 'Руслан', color: 'red'},
          {name: 'Паша', color: 'blue'},
          {name: 'Олеся', color: 'green'},
        ],
        gameOptions: {boardName: 'ELYSIUM'},
      },
    });

    expect(text).includes('Твой ход!');
    expect(text).includes('Игра Latent Hydrogen Mass · Gen 8 · action · elysium · 3P');
    expect(text).includes('Игроки: Руслан (красный), Паша (синий), Олеся (зеленый)');
    expect(text).includes('https://tm.knightbyte.win/player?id=p-ruslan');
  });

  it('uses the current action and payment prompts without exposing their contents', () => {
    const [game, player] = testGame(2);
    game.phase = Phase.ACTION;
    player.setWaitingFor(player.getActions());
    expect(buildTurnNoticeText(player)).includes('Твой ход! Выбери первое действие.');
    player.actionsTakenThisRound++;
    player.setWaitingFor(player.getActions());
    expect(buildTurnNoticeText(player)).includes('Выбери следующее действие.');
    player.setWaitingFor(new SelectPayment('Private project name', 12, {}));
    const reminder = buildTurnNoticeText(player, {reminder: true});
    expect(reminder).includes('Напоминание: твой ход! Выбери, как заплатить 12 М€.');
    expect(reminder).not.includes('Private project name');
  });

  it('includes the required draft pick count in reminders', () => {
    const [game, player] = testGame(2);
    game.phase = Phase.DRAFTING;
    newStandardDraft(game).startDraft(false);
    expect(buildTurnNoticeText(player)).includes('Нужно выбрать карту в драфте!');
    player.setWaitingFor(new SelectCard('Draft', 'Select', player.draftHand, {min: 2, max: 2}));
    const text = buildTurnNoticeText(player, {reminder: true});
    expect(text).includes('Напоминание: нужно выбрать две карты в драфте!');
  });

  it('describes initial draft notices as card selection instead of a normal turn', () => {
    const text = buildTurnNoticeText({
      name: 'Даша',
      id: 'p-dasha',
      telegramID: '123456',
      lastNoticeMessageId: -1,
      game: {
        id: 'g5d00c8e62c26',
        generation: 1,
        phase: 'initial_drafting',
        players: [
          {name: 'Фелькнер', color: 'green'},
          {name: 'Даша', color: 'pink'},
          {name: 'GydRo', color: 'pearl'},
        ],
        gameOptions: {boardName: 'mars'},
      },
    });

    expect(text).includes('Нужно выбрать карту в начальном драфте!');
    expect(text).not.includes('Твой ход!');
    expect(text).includes('Игра g5d00c8e · Gen 1 · initial_drafting · mars · 3P');
  });

  it('describes initial draft reminders as card selection instead of a normal turn', () => {
    const text = buildTurnNoticeText({
      name: 'Даша',
      id: 'p-dasha',
      telegramID: '123456',
      lastNoticeMessageId: -1,
      game: {
        id: 'g5d00c8e62c26',
        generation: 1,
        phase: 'initial_drafting',
        players: [{name: 'Даша', color: 'pink'}],
        gameOptions: {boardName: 'mars'},
      },
    }, {reminder: true});

    expect(text).includes('Напоминание: нужно выбрать карту в начальном драфте!');
    expect(text).not.includes('Напоминание: твой ход!');
  });

  it('suppresses turn notice while bot takeover is active', async () => {
    const original = BotTakeoverManager.INSTANCE.isActive;
    BotTakeoverManager.INSTANCE.isActive = (() => true) as typeof BotTakeoverManager.INSTANCE.isActive;
    try {
      const sent = await sendTurnNotice({
        name: 'Руслан',
        id: 'p-ruslan',
        telegramID: '123456',
        lastNoticeMessageId: -1,
      });
      expect(sent).eq(false);
    } finally {
      BotTakeoverManager.INSTANCE.isActive = original;
    }
  });

  it('suppresses turn notice when telegram is disabled', async () => {
    const original = process.env.TM_DISABLE_TELEGRAM;
    process.env.TM_DISABLE_TELEGRAM = '1';
    try {
      const sent = await sendTurnNotice({
        name: 'Руслан',
        id: 'p-ruslan',
        telegramID: '123456',
        lastNoticeMessageId: -1,
      });
      expect(sent).eq(false);
    } finally {
      if (original === undefined) {
        delete process.env.TM_DISABLE_TELEGRAM;
      } else {
        process.env.TM_DISABLE_TELEGRAM = original;
      }
    }
  });

  it('suppresses turn notice when telegram token is missing', async () => {
    const original = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const warnings = captureConsole('warn');
    delete process.env.TM_BOT_TOKEN;
    delete process.env.TM_DISABLE_TELEGRAM;
    try {
      const sent = await sendTurnNotice({
        name: 'Руслан',
        id: 'p-ruslan',
        telegramID: '123456',
        lastNoticeMessageId: -1,
      });
      expect(sent).eq(false);
      expect(warnings.messages).has.length(1);
      expect(warnings.messages[0]).contains('Telegram turn notice skipped');
      expect(warnings.messages[0]).contains('missing TM_BOT_TOKEN');
      expect(warnings.messages[0]).contains('player=p-ruslan');
      expect(warnings.messages[0]).does.not.contain('123456');
    } finally {
      warnings.restore();
      if (original === undefined) {
        delete process.env.TM_BOT_TOKEN;
      } else {
        process.env.TM_BOT_TOKEN = original;
      }
      if (originalDisabled === undefined) {
        delete process.env.TM_DISABLE_TELEGRAM;
      } else {
        process.env.TM_DISABLE_TELEGRAM = originalDisabled;
      }
    }
  });

  it('logs successful turn notice sends without telegram chat id', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
    const logs = captureConsole('log');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendTurnNotice({
          name: 'Руслан',
          id: 'p-ruslan',
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        }, 'turn-key', {reminder: true});

        expect(sent).eq(true);
      });

      expect(logs.messages).has.length(1);
      expect(logs.messages[0]).contains('Telegram turn notice sent');
      expect(logs.messages[0]).contains('game=g-telegram');
      expect(logs.messages[0]).contains('player=p-ruslan');
      expect(logs.messages[0]).contains('message=123');
      expect(logs.messages[0]).contains('reminder=true');
      expect(logs.messages[0]).does.not.contain('123456');
    } finally {
      logs.restore();
      telegram.restore();
    }
  });

  it('retries a reset connection once and deletes the delivered notice after the turn', async () => {
    const telegram = stubTelegramApi(new Error('read ECONNRESET'), {ok: true, result: {message_id: 321}}, {ok: true, result: true});
    try {
      await withTelegramEnabled(async () => {
        const [, player] = testGame(2, {turnBasedGame: true});
        player.telegramID = '123456';
        expect(await sendTurnNotice(player, 'turn-key')).eq(true);
        await deleteTurnNotice(player);
        expect(telegram.calls.map((call) => call.path.split('/').pop())).deep.eq(['sendMessage', 'sendMessage', 'deleteMessage']);
        expect(telegram.calls[1].body).deep.eq(telegram.calls[0].body);
        expect(telegram.calls[2].body).deep.eq({chat_id: '123456', message_id: 321});
      });
    } finally {
      telegram.restore();
    }
  });

  it('stops after one retry when Telegram keeps failing', async () => {
    const telegram = stubTelegramApi({ok: false, error_code: 429, parameters: {retry_after: 0}});
    try {
      await withTelegramEnabled(async () => {
        const [, player] = testGame(2, {turnBasedGame: true});
        player.telegramID = '123456';
        expect(await sendTurnNotice(player, 'turn-key')).eq(false);
        expect(telegram.calls).has.length(2);
        expect(player.lastNoticeMessageId).eq(-1);
      });
    } finally {
      telegram.restore();
    }
  });

  it('skips the retry if the turn ends during backoff', async () => {
    const telegram = stubTelegramApi({ok: false, error_code: 503, parameters: {retry_after: 0}}, {ok: true, result: {message_id: 321}});
    try {
      await withTelegramEnabled(async () => {
        const [, player] = testGame(2, {turnBasedGame: true});
        player.telegramID = '123456';
        const sending = sendTurnNotice(player, 'turn-key');
        await Promise.resolve();
        await deleteTurnNotice(player);
        expect(await sending).eq(false);
        expect(telegram.calls).has.length(1);
      });
    } finally {
      telegram.restore();
    }
  });

  it('warns when telegram rejects a turn notice', async () => {
    const telegram = stubTelegramApi({ok: false, error_code: 403, description: 'Forbidden'});
    const warnings = captureConsole('warn');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendTurnNotice({
          name: 'Руслан',
          id: 'p-ruslan',
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        }, 'turn-key');

        expect(sent).eq(false);
      });

      expect(warnings.messages).has.length(1);
      expect(telegram.calls).has.length(1);
      expect(warnings.messages[0]).contains('Telegram turn notice failed');
      expect(warnings.messages[0]).contains('game=g-telegram');
      expect(warnings.messages[0]).contains('player=p-ruslan');
      expect(warnings.messages[0]).contains('code=403');
      expect(warnings.messages[0]).contains('Forbidden');
      expect(warnings.messages[0]).does.not.contain('123456');
    } finally {
      warnings.restore();
      telegram.restore();
    }
  });

  it('sends a take-back notice with the recipient’s own link and no actionable reminder', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 456}});
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendTurnUndoNotice({
          id: 'p-next', name: 'Next', telegramID: '123456', lastNoticeMessageId: -1,
          game: {id: 'g-test', name: 'Orbital Fusion', generation: 6, players: []},
        }, 'Previous');
        expect(sent).eq(true);
        expect(telegram.calls).to.have.length(1);
        const {body} = telegram.calls[0];
        expect(body.chat_id).eq('123456');
        expect(body.text).includes('Orbital Fusion').and.includes('Previous').and.includes('/player?id=p-next');
        expect(body.reply_markup).eq(undefined);
      });
    } finally {
      telegram.restore();
    }
  });

  it('logs successful game start notice sends without telegram chat id', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 456}});
    const logs = captureConsole('log');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendGameStartNotice({
          name: 'Руслан',
          id: 'p-ruslan',
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            name: 'Latent Hydrogen Mass',
            generation: 1,
            phase: 'initial_drafting',
            players: [],
          },
        });

        expect(sent).eq(true);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(sendCalls[0].body.text).contains('Игра Latent Hydrogen Mass\nYour link: ');
      expect(sendCalls[0].body.text).contains('/player?id=p-ruslan');
      expect(sendCalls[0].body.text).not.contain('#botTakeoverToken=');
      expect(logs.messages).has.length(1);
      expect(logs.messages[0]).contains('Telegram start notice sent');
      expect(logs.messages[0]).contains('game=g-telegram');
      expect(logs.messages[0]).contains('player=p-ruslan');
      expect(logs.messages[0]).contains('message=456');
      expect(logs.messages[0]).does.not.contain('123456');
    } finally {
      logs.restore();
      telegram.restore();
    }
  });

  it('prefers TM_BOT_TOKEN_FILE over TM_BOT_TOKEN', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-bot-token-'));
    const tokenFile = path.join(dir, 'token');
    fs.writeFileSync(tokenFile, 'file-token\n', {mode: 0o600});
    const telegram = stubTelegramApi({ok: true, result: {message_id: 458}});
    try {
      await withTelegramEnabled(async () => {
        process.env.TM_BOT_TOKEN_FILE = tokenFile;
        const sent = await sendGameStartNotice({
          name: 'FileToken',
          id: 'p-file-token',
          telegramID: '123456',
          lastNoticeMessageId: -1,
        });
        expect(sent).eq(true);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(sendCalls[0].path).contains('file-token');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
      telegram.restore();
    }
  });

  it('falls back to TM_BOT_TOKEN when TM_BOT_TOKEN_FILE is missing', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 459}});
    try {
      await withTelegramEnabled(async () => {
        process.env.TM_BOT_TOKEN_FILE = path.join(os.tmpdir(), 'tm-missing-token-file-' + Date.now());
        const sent = await sendGameStartNotice({
          name: 'EnvToken',
          id: 'p-env-token',
          telegramID: '123456',
          lastNoticeMessageId: -1,
        });
        expect(sent).eq(true);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(sendCalls[0].path).contains('/bottoken/');
    } finally {
      telegram.restore();
    }
  });

  it('re-reads TM_BOT_TOKEN_FILE on every call (rotation without restart)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-bot-token-rotate-'));
    const tokenFile = path.join(dir, 'token');
    fs.writeFileSync(tokenFile, 'first-token\n', {mode: 0o600});
    const telegram = stubTelegramApi({ok: true, result: {message_id: 460}});
    try {
      await withTelegramEnabled(async () => {
        process.env.TM_BOT_TOKEN_FILE = tokenFile;
        const first = await sendGameStartNotice({
          name: 'Rotate',
          id: 'p-rotate-one',
          telegramID: '123456',
          lastNoticeMessageId: -1,
        });
        expect(first).eq(true);

        fs.writeFileSync(tokenFile, 'second-token\n', {mode: 0o600});
        const second = await sendGameStartNotice({
          name: 'Rotate',
          id: 'p-rotate-two',
          telegramID: '123456',
          lastNoticeMessageId: -1,
        });
        expect(second).eq(true);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(2);
      expect(sendCalls[0].path).contains('first-token');
      expect(sendCalls[1].path).contains('second-token');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
      telegram.restore();
    }
  });

  it('keeps legacy game start links bare when no capability exists', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 457}});
    const logs = captureConsole('log');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendGameStartNotice({
          name: 'Legacy',
          id: 'p-legacy',
          telegramID: '123456',
          lastNoticeMessageId: -1,
        });
        expect(sent).eq(true);
      });

      const text = telegram.calls[0].body.text as string;
      expect(text).contains('/player?id=p-legacy');
      expect(text).not.contain('#botTakeoverToken=');
    } finally {
      logs.restore();
      telegram.restore();
    }
  });

  it('warns when telegram rejects a game start notice', async () => {
    const telegram = stubTelegramApi({ok: false, error_code: 403, description: 'Forbidden'});
    const warnings = captureConsole('warn');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendGameStartNotice({
          name: 'Руслан',
          id: 'p-ruslan',
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'initial_drafting',
            players: [],
          },
        });

        expect(sent).eq(false);
      });

      expect(warnings.messages).has.length(1);
      expect(warnings.messages[0]).contains('Telegram start notice failed');
      expect(warnings.messages[0]).contains('game=g-telegram');
      expect(warnings.messages[0]).contains('player=p-ruslan');
      expect(warnings.messages[0]).contains('code=403');
      expect(warnings.messages[0]).contains('Forbidden');
      expect(warnings.messages[0]).does.not.contain('123456');
    } finally {
      warnings.restore();
      telegram.restore();
    }
  });

  it('warns when game start notice cannot send because telegram token is missing', async () => {
    const original = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const warnings = captureConsole('warn');
    delete process.env.TM_BOT_TOKEN;
    delete process.env.TM_DISABLE_TELEGRAM;
    try {
      const sent = await sendGameStartNotice({
        name: 'Руслан',
        id: 'p-ruslan',
        telegramID: '123456',
        lastNoticeMessageId: -1,
        game: {
          id: 'g-telegram',
          generation: 1,
          phase: 'initial_drafting',
          players: [],
        },
      });

      expect(sent).eq(false);
      expect(warnings.messages).has.length(1);
      expect(warnings.messages[0]).contains('Telegram start notice skipped');
      expect(warnings.messages[0]).contains('missing TM_BOT_TOKEN');
      expect(warnings.messages[0]).contains('player=p-ruslan');
      expect(warnings.messages[0]).does.not.contain('123456');
    } finally {
      warnings.restore();
      if (original === undefined) {
        delete process.env.TM_BOT_TOKEN;
      } else {
        process.env.TM_BOT_TOKEN = original;
      }
      if (originalDisabled === undefined) {
        delete process.env.TM_DISABLE_TELEGRAM;
      } else {
        process.env.TM_DISABLE_TELEGRAM = originalDisabled;
      }
    }
  });

  function notice(gameId: string, messageId: number, playerId = 'pa'): TestTurnNoticeRecord {
    return {gameId, playerId, chatId: '123456', messageId, updatedAt: '2020-01-01T00:00:00Z'};
  }

  it('prunes missing and finished games without touching active or unreadable games or calling Telegram', async () => {
    const telegram = stubTelegramApi({ok: true});
    try {
      await withTelegramEnabled(async (storePath) => {
        const [active] = testGame(2, {turnBasedGame: true}, '-live');
        active.phase = Phase.DRAFTING;
        const [finished] = testGame(2, {turnBasedGame: true}, '-done');
        finished.phase = Phase.END;
        const keep = {
          [`${active.id}:pa`]: notice(active.id, 11),
          'gunreadable:pa': notice('gunreadable', 12),
        };
        fs.writeFileSync(storePath, JSON.stringify({
          ...keep,
          [`${finished.id}:pa`]: notice(finished.id, 13),
          [`${finished.id}:pb`]: notice(finished.id, 14, 'pb'),
          'gmissing:pa': notice('gmissing', 15),
        }));

        await pruneStaleTurnNotices({
          getGameIds: async () => [active.id, finished.id, 'gunreadable'],
          getGame: async (id) => {
            if (id === active.id) {
              return active.serialize();
            }
            if (id === finished.id) {
              return finished.serialize();
            }
            throw new Error('Unreadable save');
          },
        });

        expect(readTurnNoticeStore(storePath)).deep.eq(keep);
        expect(telegram.calls).to.be.empty;
      });
    } finally {
      telegram.restore();
    }
  });

  it('leaves the store intact when the game list is unavailable', async () => {
    await withTelegramEnabled(async (storePath) => {
      const record = notice('glive', 21);
      writeTurnNoticeStore(storePath, 'glive:pa', record);
      await pruneStaleTurnNotices({
        getGameIds: async () => {
          throw new Error('Database unavailable');
        },
        getGame: async () => {
          throw new Error('Unexpected game read');
        },
      });
      expect(readTurnNoticeStore(storePath)).deep.eq({'glive:pa': record});
    });
  });

  it('keeps a notice replaced while the startup check is running', async () => {
    await withTelegramEnabled(async (storePath) => {
      const replacement = notice('greplaced', 32);
      writeTurnNoticeStore(storePath, 'greplaced:pa', notice('greplaced', 31));
      await pruneStaleTurnNotices({
        getGameIds: async () => {
          writeTurnNoticeStore(storePath, 'greplaced:pa', replacement);
          return [];
        },
        getGame: async () => {
          throw new Error('Unexpected game read');
        },
      });
      expect(readTurnNoticeStore(storePath)).deep.eq({'greplaced:pa': replacement});
    });
  });

  it('clears stored turn notice id before best-effort delete', async () => {
    const original = process.env.TM_BOT_TOKEN;
    delete process.env.TM_BOT_TOKEN;
    const player = {
      name: 'Руслан',
      id: 'p-ruslan' as const,
      telegramID: '123456',
      lastNoticeMessageId: 77,
    };
    try {
      await deleteTurnNotice(player);
      expect(player.lastNoticeMessageId).eq(-1);
    } finally {
      if (original === undefined) {
        delete process.env.TM_BOT_TOKEN;
      } else {
        process.env.TM_BOT_TOKEN = original;
      }
    }
  });

  it('deletes a notice from the persistent store when in-memory message id was lost', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
    try {
      await withTelegramEnabled(async () => {
        const player = {
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        };

        const sent = await sendTurnNotice(player, 'turn-key');
        expect(sent).eq(true);
        player.lastNoticeMessageId = -1;

        await deleteTurnNotice(player);
      });

      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(deleteCalls).has.length(1);
      expect(deleteCalls[0].body.message_id).eq(123);
    } finally {
      telegram.restore();
    }
  });

  for (const timing of ['after reload', 'during send', 'last'] as const) {
    it(`removes the draft notice when the player picks ${timing}`, async () => {
      const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
      try {
        await withTelegramEnabled(async (storePath) => {
          const [game, player, other] = testGame(2, {turnBasedGame: true});
          game.phase = Phase.DRAFTING;
          newStandardDraft(game).startDraft(false);
          player.telegramID = '123456';
          if (timing === 'last') {
            other.process({type: 'card', cards: [other.draftHand[0].name]});
          }
          const sending = sendTurnNotice(player, `${game.id}:${game.generation}:drafting:${player.id}:0:1:1`);
          if (timing !== 'during send') {
            await sending;
          }
          if (timing === 'after reload') {
            player.lastNoticeMessageId = -1;
            player.lastTurnNoticeKey = '';
          }

          player.process({type: 'card', cards: [player.draftHand[0].name]});
          await sending;
          game.retireTelegramTurnNotices();

          expect(player.getWaitingFor()?.optional).eq(timing !== 'last');
          const deleted = telegram.calls.filter((call) => call.path.endsWith('/deleteMessage'));
          expect(deleted.map((call) => call.body)).deep.eq([{chat_id: '123456', message_id: 123}]);
          expect(player.lastNoticeMessageId).eq(-1);
          if (fs.existsSync(storePath)) {
            expect(readTurnNoticeStore(storePath)).deep.eq({});
          }
        });
      } finally {
        telegram.restore();
      }
    });
  }

  it('retries deletion of the latest stored reminder after Telegram rate limits it', async () => {
    const telegram = stubTelegramApi(
      {ok: false, error_code: 429, parameters: {retry_after: 0}},
      {ok: true, result: true},
    );
    try {
      await withTelegramEnabled(async (storePath) => {
        const [game, player] = testGame(2, {turnBasedGame: true});
        player.telegramID = '123456';
        player.lastNoticeMessageId = 77;
        writeTurnNoticeStore(storePath, `${game.id}:${player.id}`, {
          gameId: game.id, playerId: player.id, chatId: '123456', messageId: 123, updatedAt: new Date().toISOString(),
        });

        await deleteTurnNotice(player);

        const deleted = telegram.calls.filter((call) => call.path.endsWith('/deleteMessage'));
        expect(deleted.map((call) => call.body.message_id)).deep.eq([123, 123]);
      });
    } finally {
      telegram.restore();
    }
  });

  it('does not resend the same turn notice after in-memory state was lost', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
    try {
      await withTelegramEnabled(async () => {
        const player = {
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        };

        const firstSend = await sendTurnNotice(player, 'turn-key');
        player.lastNoticeMessageId = -1;
        const duplicateSend = await sendTurnNotice(player, 'turn-key');

        expect(firstSend).eq(true);
        expect(duplicateSend).eq(false);
        expect(player.lastNoticeMessageId).eq(123);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
    } finally {
      telegram.restore();
    }
  });

  it('does not let a stale reminder replace a newer stored turn notice', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
    try {
      await withTelegramEnabled(async (storePath) => {
        const storeKey = 'g-telegram:p-ruslan';
        const currentRecord = {
          gameId: 'g-telegram',
          playerId: 'p-ruslan',
          chatId: '123456',
          messageId: 222,
          turnNoticeKey: 'current-key',
          updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        };
        writeTurnNoticeStore(storePath, storeKey, currentRecord);
        const player = {
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: 77,
          lastTurnNoticeKey: 'stale-key',
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        };

        const sent = await sendTurnNotice(player, 'stale-key', {reminder: true});

        expect(sent).eq(false);
        expect(readTurnNoticeStore(storePath)[storeKey]).deep.eq(currentRecord);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(sendCalls).has.length(0);
      expect(deleteCalls).has.length(0);
    } finally {
      telegram.restore();
    }
  });

  it('does not send duplicate reminders for a recently updated turn notice', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 123}});
    try {
      await withTelegramEnabled(async (storePath) => {
        writeTurnNoticeStore(storePath, 'g-telegram:p-ruslan', {
          gameId: 'g-telegram',
          playerId: 'p-ruslan',
          chatId: '123456',
          messageId: 222,
          turnNoticeKey: 'turn-key',
          updatedAt: new Date().toISOString(),
        });
        const player = {
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: 77,
          lastTurnNoticeKey: 'turn-key',
          game: {
            id: 'g-telegram',
            generation: 1,
            phase: 'action',
            players: [],
          },
        };

        const sent = await sendTurnNotice(player, 'turn-key', {reminder: true});

        expect(sent).eq(false);
        expect(player.lastNoticeMessageId).eq(222);
        expect(player.lastTurnNoticeKey).eq('turn-key');
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(sendCalls).has.length(0);
      expect(deleteCalls).has.length(0);
    } finally {
      telegram.restore();
    }
  });

  it('builds a game end notice with the game label and player link', () => {
    const text = buildGameEndNoticeText({
      name: 'Руслан',
      id: 'p-ruslan' as const,
      telegramID: '123456',
      lastNoticeMessageId: -1,
      game: {
        id: 'g-telegram',
        name: 'Latent Hydrogen Mass',
        generation: 8,
        phase: 'end',
        players: [],
      },
    });

    expect(text).contains('Руслан, игра закончилась!');
    expect(text).contains('Игра Latent Hydrogen Mass');
    expect(text).contains('/player?id=p-ruslan');
  });

  it('sends a game end notice and logs success without the chat id', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 789}});
    const logs = captureConsole('log');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendGameEndNotice({
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {
            id: 'g-telegram',
            name: 'Latent Hydrogen Mass',
            generation: 8,
            phase: 'end',
            players: [],
          },
        });

        expect(sent).eq(true);
      });

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(sendCalls[0].body.chat_id).eq('123456');
      expect(sendCalls[0].body.text).contains('Руслан, игра закончилась!');
      expect(sendCalls[0].body.text).contains('Игра Latent Hydrogen Mass');
      expect(sendCalls[0].body.text).contains('/player?id=p-ruslan');
      expect(logs.messages).has.length(1);
      expect(logs.messages[0]).contains('Telegram end notice sent');
      expect(logs.messages[0]).contains('game=g-telegram');
      expect(logs.messages[0]).contains('player=p-ruslan');
      expect(logs.messages[0]).contains('message=789');
      expect(logs.messages[0]).does.not.contain('123456');
    } finally {
      logs.restore();
      telegram.restore();
    }
  });

  it('warns when telegram rejects a game end notice', async () => {
    const telegram = stubTelegramApi({ok: false, error_code: 403, description: 'Forbidden'});
    const warnings = captureConsole('warn');
    try {
      await withTelegramEnabled(async () => {
        const sent = await sendGameEndNotice({
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {id: 'g-telegram', generation: 8, players: []},
        });
        expect(sent).eq(false);
      });

      expect(warnings.messages).has.length(1);
      expect(warnings.messages[0]).contains('Telegram end notice failed');
      expect(warnings.messages[0]).contains('code=403');
      expect(warnings.messages[0]).does.not.contain('123456');
    } finally {
      warnings.restore();
      telegram.restore();
    }
  });

  it('warns when a game end notice cannot be sent because the token is missing', async () => {
    const telegram = stubTelegramApi({ok: true, result: {message_id: 790}});
    const warnings = captureConsole('warn');
    const original = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    try {
      await withTelegramEnabled(async () => {
        delete process.env.TM_BOT_TOKEN;
        delete process.env.TM_BOT_TOKEN_FILE;
        delete process.env.TM_DISABLE_TELEGRAM;
        const sent = await sendGameEndNotice({
          name: 'Руслан',
          id: 'p-ruslan' as const,
          telegramID: '123456',
          lastNoticeMessageId: -1,
          game: {id: 'g-telegram', generation: 8, players: []},
        });
        expect(sent).eq(false);
      });

      expect(warnings.messages).has.length(1);
      expect(warnings.messages[0]).contains('Telegram end notice skipped');
      expect(warnings.messages[0]).contains('reason=missing TM_BOT_TOKEN');
      expect(warnings.messages[0]).does.not.contain('123456');
      expect(telegram.calls).has.length(0);
    } finally {
      warnings.restore();
      if (original === undefined) {
        delete process.env.TM_BOT_TOKEN;
      } else {
        process.env.TM_BOT_TOKEN = original;
      }
      if (originalDisabled === undefined) {
        delete process.env.TM_DISABLE_TELEGRAM;
      } else {
        process.env.TM_DISABLE_TELEGRAM = originalDisabled;
      }
      telegram.restore();
    }
  });

  it('sends a game end notice to turn-based players when the game finishes', async () => {
    const alice = TestPlayer.BLUE.newPlayer({name: 'Alice'});
    alice.telegramID = '111';
    const bob = TestPlayer.RED.newPlayer({name: 'Bob'});
    bob.telegramID = '';
    const game = Game.newInstance('g-telegram-end', [alice, bob], alice, 'spectatorid', {turnBasedGame: true});
    const telegram = stubTelegramApi({ok: true, result: {message_id: 901}});
    const gameLoader: IGameLoader = {
      add: () => Promise.resolve(),
      getIds: () => Promise.resolve([]),
      getGame: () => Promise.resolve(undefined),
      getGameAt: () => Promise.reject(new Error('not implemented')),
      getGameAtOrBefore: () => Promise.reject(new Error('not implemented')),
      restoreGameAt: () => Promise.reject(new Error('not implemented')),
      mark: () => {},
      saveGame: () => Promise.resolve(),
      completeGame: () => Promise.resolve(),
      maintenance: () => Promise.resolve(),
      deleteGame: () => Promise.resolve(),
      isCached: () => Promise.resolve(false),
      flush: () => Promise.resolve(),
    };
    const database = new InMemoryDatabase();
    database.saveGameResults = () => {};
    setTestDatabase(database);
    setTestGameLoader(gameLoader);
    try {
      await withTelegramEnabled(async () => {
        await (game as unknown as {gotoEndGame: () => Promise<void>}).gotoEndGame();
      });
    } finally {
      restoreTestGameLoader();
      restoreTestDatabase();
      telegram.restore();
    }

    const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
    expect(sendCalls).has.length(1);
    expect(sendCalls[0].body.chat_id).eq('111');
    expect(sendCalls[0].body.text).contains('Alice, игра закончилась!');
    expect(sendCalls[0].body.text).contains('/player?id=' + alice.id);
  });
});
