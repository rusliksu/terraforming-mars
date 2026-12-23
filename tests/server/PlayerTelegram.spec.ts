import {expect} from 'chai';
import {EventEmitter} from 'events';
import {mock} from 'node:test';
import * as fs from 'fs';
import https from 'https';
import * as os from 'os';
import * as path from 'path';
import {Phase} from '../../src/common/Phase';
import {Game} from '../../src/server/Game';
import {Player} from '../../src/server/Player';
import {SelectOption} from '../../src/server/inputs/SelectOption';
import {FakeGameLoader} from '../routes/FakeGameLoader';
import {restoreTestGameLoader, setTestGameLoader} from '../testing/setup';
import {sendTurnNotice} from '../../src/server/TelegramBot';
import {testGame} from '../TestGame';
import {Pluto} from '@/server/colonies/Pluto';
import {Leavitt} from '@/server/cards/community/Leavitt';
import {SelectCard} from '@/server/inputs/SelectCard';
import {cast} from '@/common/utils/utils';

describe('Player telegram state', () => {
  function clearTelegramTimers(player: Player): void {
    const pendingTurnNoticeTimer = (player as any)._pendingTurnNoticeTimer;
    if (pendingTurnNoticeTimer) {
      clearTimeout(pendingTurnNoticeTimer);
      (player as any)._pendingTurnNoticeTimer = undefined;
    }
    const pendingTurnNoticeReminderTimer = (player as any)._pendingTurnNoticeReminderTimer;
    if (pendingTurnNoticeReminderTimer) {
      clearTimeout(pendingTurnNoticeReminderTimer);
      (player as any)._pendingTurnNoticeReminderTimer = undefined;
    }
  }

  function stubTelegramApi(nextMessageIds: number | Array<number>): {calls: Array<{path: string, body: any}>, restore: () => void} {
    const calls: Array<{path: string, body: any}> = [];
    const messageIds = Array.isArray(nextMessageIds) ? [...nextMessageIds] : [nextMessageIds];
    const originalRequest = https.request;
    (https as any).request = (options: {path: string}, cb: (res: EventEmitter) => void) => {
      let requestBody = '';
      const req = new EventEmitter() as any;
      req.write = (chunk: string) => {
        requestBody += chunk;
      };
      req.end = () => {
        const body = JSON.parse(requestBody);
        calls.push({path: options.path, body});
        const res = new EventEmitter();
        cb(res);
        const response = options.path.includes('/sendMessage') ?
          {ok: true, result: {message_id: messageIds.shift()}} :
          {ok: true, result: true};
        res.emit('data', JSON.stringify(response));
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

  it('preserves notice state across game serialization', () => {
    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    player1.telegramID = '123456';
    player1.lastNoticeMessageId = 77;
    player1.lastTurnNoticeKey = 'g-telegram:1:action:p-ruslan:0';
    player1.lastTurnReminderNoticeKey = 'g-telegram:1:action:p-ruslan:0';

    const restored = Game.deserialize(game.serialize());
    const restoredPlayer = restored.getPlayerById(player1.id) as Player;

    expect(restoredPlayer.telegramID).eq('123456');
    expect(restoredPlayer.lastNoticeMessageId).eq(77);
    expect(restoredPlayer.lastTurnNoticeKey).eq('g-telegram:1:action:p-ruslan:0');
    expect(restoredPlayer.lastTurnReminderNoticeKey).eq('g-telegram:1:action:p-ruslan:0');
  });

  it('uses a twelve hour reminder interval by default', () => {
    const originalReminderMs = process.env.TM_TURN_NOTICE_REMINDER_MS;
    const originalSetTimeout = global.setTimeout;
    const delays: Array<number | undefined> = [];
    delete process.env.TM_TURN_NOTICE_REMINDER_MS;

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      global.setTimeout = ((handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
        delays.push(timeout);
        return {unref: () => {}, handler} as unknown as ReturnType<typeof setTimeout>;
      }) as unknown as typeof setTimeout;
      player1.telegramID = '123456';
      (player1 as any).waitingFor = new SelectOption('Act');
      const turnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastTurnNoticeKey = turnNoticeKey;
      player1.lastNoticeMessageId = 77;

      (player1 as any).scheduleTurnNoticeReminder(turnNoticeKey);

      expect(delays).deep.eq([12 * 60 * 60 * 1000]);
    } finally {
      (player1 as any)._pendingTurnNoticeReminderTimer = undefined;
      (player1 as any)._pendingTurnNoticeReminderKey = undefined;
      global.setTimeout = originalSetTimeout;
      if (originalReminderMs === undefined) {
        delete process.env.TM_TURN_NOTICE_REMINDER_MS;
      } else {
        process.env.TM_TURN_NOTICE_REMINDER_MS = originalReminderMs;
      }
    }
  });

  it('repeats reminders during initial drafting while the player is still waiting', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const originalSetTimeout = global.setTimeout;
    const originalLog = console.log;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    const delays: Array<number | undefined> = [];
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);
    console.log = (() => {}) as typeof console.log;

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.INITIALDRAFTING;
    player1.needsToDraft = true;

    try {
      global.setTimeout = ((_handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
        delays.push(timeout);
        return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
      }) as unknown as typeof setTimeout;
      player1.telegramID = '123456';
      (player1 as any).waitingFor = new SelectOption('Keep');
      const turnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastTurnNoticeKey = turnNoticeKey;
      player1.lastNoticeMessageId = 77;

      (player1 as any).scheduleTurnNoticeReminder(turnNoticeKey);
      await (player1 as any).sendTurnNoticeReminder(turnNoticeKey);

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(delays).deep.eq([12 * 60 * 60 * 1000]);
      expect(sendCalls).has.length(1);
      expect(sendCalls[0].body.text).contains('Напоминание: нужно выбрать карту в начальном драфте!');
      expect(deleteCalls).has.length(1);
      expect(deleteCalls[0].body.message_id).eq(77);
      expect((player1 as any)._pendingTurnNoticeReminderTimer).not.to.be.undefined;
      expect(player1.lastNoticeMessageId).eq(101);
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
      console.log = originalLog;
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
    }
  });

  it('clears initial draft notices when the player can only change a submitted pick', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalSetTimeout = global.setTimeout;
    const delays: Array<number | undefined> = [];
    process.env.TM_BOT_TOKEN = 'token';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.INITIALDRAFTING;

    try {
      global.setTimeout = ((_handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
        delays.push(timeout);
        return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
      }) as unknown as typeof setTimeout;
      player1.telegramID = '123456';
      player1.needsToDraft = false;
      player1.lastTurnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastNoticeMessageId = 77;

      player1.setWaitingFor(new SelectOption('Change initial draft pick'));
      await new Promise((resolve) => setImmediate(resolve));

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(delays).deep.eq([]);
      expect(sendCalls).has.length(0);
      expect(deleteCalls).has.length(1);
      expect(deleteCalls[0].body.message_id).eq(77);
      expect(player1.lastNoticeMessageId).eq(-1);
      expect((player1 as any)._pendingTurnNoticeTimer).is.undefined;
      expect((player1 as any)._pendingTurnNoticeReminderTimer).is.undefined;
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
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
    }
  });

  it('clears standard draft notices when the player can only change a submitted pick', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalSetTimeout = global.setTimeout;
    const delays: Array<number | undefined> = [];
    process.env.TM_BOT_TOKEN = 'token';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.DRAFTING;

    try {
      global.setTimeout = ((_handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
        delays.push(timeout);
        return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
      }) as unknown as typeof setTimeout;
      player1.telegramID = '123456';
      player1.needsToDraft = false;
      player1.lastTurnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastNoticeMessageId = 77;

      player1.setWaitingFor(new SelectOption('Change draft pick'));
      await new Promise((resolve) => setImmediate(resolve));

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(delays).deep.eq([]);
      expect(sendCalls).has.length(0);
      expect(deleteCalls).has.length(1);
      expect(deleteCalls[0].body.message_id).eq(77);
      expect(player1.lastNoticeMessageId).eq(-1);
      expect((player1 as any)._pendingTurnNoticeTimer).is.undefined;
      expect((player1 as any)._pendingTurnNoticeReminderTimer).is.undefined;
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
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
    }
  });

  for (const {Colony, label} of [
    {Colony: Pluto, label: 'Плутон'},
    {Colony: Leavitt, label: 'Ливитт'},
  ]) {
    it(`notifies both ${Colony.name} owners and clears only the answering player's notice`, async () => {
      const [game, trader, first, second] = testGame(3, {turnBasedGame: true, expansions: {colonies: true}});
      game.phase = Phase.ACTION;
      const colony = new Colony();
      game.colonies = [colony];
      colony.addColony(first);
      colony.addColony(second);
      game.drainQueue(() => {});
      first.megaCredits = second.megaCredits = 5;
      trader.telegramID = '100';
      first.telegramID = '101';
      second.telegramID = '102';
      const env = process.env;
      const store = path.join(os.tmpdir(), `tm-colony-notices-${process.pid}-${Colony.name}.json`);
      const telegram = stubTelegramApi([71, 72, 73]);
      try {
        process.env = {...env, TM_BOT_TOKEN: 'token', TM_BOT_TOKEN_FILE: '', TM_DISABLE_TELEGRAM: '0', TM_TURN_NOTICE_STORE: store};
        mock.timers.enable({apis: ['setTimeout']});
        colony.trade(trader);
        game.drainQueue(() => trader.setWaitingFor(new SelectOption('Next action')));
        if (colony instanceof Leavitt) {
          const trade = cast(trader.getWaitingFor(), SelectCard);
          trader.process({type: 'card', cards: [trade.cards[0].name]});
        }
        mock.timers.tick(5000);
        await new Promise((resolve) => setImmediate(resolve));
        const notices = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
        expect(notices.map((call) => call.body.chat_id)).deep.eq(['101', '102']);
        for (const [index, owner] of [first, second].entries()) {
          expect(notices[index].body.text).contains(label).and.contains('/player?id=' + owner.id);
        }
        const answer = (owner: typeof first) => owner.process({
          type: 'card', cards: colony instanceof Pluto ? [owner.cardsInHand[0].name] : [],
        });
        answer(second);
        expect(telegram.calls.filter((call) => call.path.includes('/deleteMessage')).map((call) => call.body.message_id)).deep.eq([72]);
        expect(first.lastNoticeMessageId).eq(71);
        expect(trader.getWaitingFor()).is.undefined;
        answer(first);
        expect(first.lastNoticeMessageId).eq(-1);
        cast(trader.getWaitingFor(), SelectOption);
        mock.timers.tick(5000);
        await new Promise((resolve) => setImmediate(resolve));
        expect(telegram.calls.filter((call) => call.path.includes('/sendMessage')).map((call) => call.body.chat_id)).deep.eq(['101', '102', '100']);
      } finally {
        for (const player of [trader, first, second]) {
          clearTelegramTimers(player);
        }
        mock.timers.reset();
        process.env = env;
        telegram.restore();
        fs.rmSync(store, {force: true});
      }
    });
  }

  it('does not schedule turn notices for non-async games with stale telegram ids', () => {
    const originalSetTimeout = global.setTimeout;
    const delays: Array<number | undefined> = [];

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: false});

    try {
      global.setTimeout = ((_handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
        delays.push(timeout);
        return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
      }) as unknown as typeof setTimeout;
      player1.telegramID = '123456';

      player1.setWaitingFor(new SelectOption('Act'));

      expect(delays).deep.eq([]);
      expect((player1 as any)._pendingTurnNoticeTimer).is.undefined;
      expect((player1 as any)._pendingTurnNoticeReminderTimer).is.undefined;
    } finally {
      clearTelegramTimers(player1);
      global.setTimeout = originalSetTimeout;
    }
  });

  it('sends repeated reminders for a stale active turn notice', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    const originalLog = console.log;
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi([101, 102]);
    console.log = (() => {}) as typeof console.log;

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      (player1 as any).waitingFor = undefined;
      (player1 as any).waitingForCb = undefined;
      player1.setWaitingFor(new SelectOption('Act'));
      clearTelegramTimers(player1);
      const turnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastTurnNoticeKey = turnNoticeKey;
      player1.lastNoticeMessageId = 77;

      await (player1 as any).sendTurnNoticeReminder(turnNoticeKey);
      const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      store[`g-telegram:${player1.id}`].updatedAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
      await (player1 as any).sendTurnNoticeReminder(turnNoticeKey);

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(sendCalls).has.length(2);
      expect(deleteCalls).has.length(2);
      expect(deleteCalls[0].body.message_id).eq(77);
      expect(deleteCalls[1].body.message_id).eq(101);
      expect(player1.lastNoticeMessageId).eq(102);
      expect(player1.lastTurnReminderNoticeKey).eq(turnNoticeKey);
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      console.log = originalLog;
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
    }
  });

  it('does not send a reminder when the scheduled turn key is no longer current', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      (player1 as any).waitingFor = new SelectOption('Act');
      const staleTurnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastTurnNoticeKey = staleTurnNoticeKey;
      player1.lastNoticeMessageId = 77;
      game.generation++;

      await (player1 as any).sendTurnNoticeReminder(staleTurnNoticeKey);

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(sendCalls).has.length(0);
      expect(deleteCalls).has.length(0);
      expect(player1.lastNoticeMessageId).eq(77);
      expect(player1.lastTurnNoticeKey).eq(staleTurnNoticeKey);
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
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
    }
  });

  it('reschedules a reminder when an existing turn notice survives in the store', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const originalReminderMs = process.env.TM_TURN_NOTICE_REMINDER_MS;
    const originalSetTimeout = global.setTimeout;
    const originalLog = console.log;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    const delays: Array<number | undefined> = [];
    const handlers: Array<Parameters<typeof setTimeout>[0]> = [];
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    process.env.TM_TURN_NOTICE_REMINDER_MS = '7200000';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);
    console.log = (() => {}) as typeof console.log;

    global.setTimeout = ((handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
      delays.push(timeout);
      handlers.push(handler);
      return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout;

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      (player1 as any).waitingFor = undefined;
      (player1 as any).waitingForCb = undefined;
      player1.setWaitingFor(new SelectOption('Act'));
      const initialNoticeHandler = handlers.shift();
      expect(initialNoticeHandler).not.to.be.undefined;
      await (initialNoticeHandler as () => Promise<void>)();
      const turnNoticeKey = player1.lastTurnNoticeKey;

      delays.length = 0;
      handlers.length = 0;

      const restoredPlayer1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
      const restoredPlayer2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
      Game.newInstance('g-telegram', [restoredPlayer1, restoredPlayer2], restoredPlayer1, 'spectatorid', {turnBasedGame: true});
      restoredPlayer1.telegramID = '123456';
      (restoredPlayer1 as any).waitingFor = undefined;
      (restoredPlayer1 as any).waitingForCb = undefined;
      restoredPlayer1.setWaitingFor(new SelectOption('Act'));

      const restoredNoticeHandler = handlers.shift();
      expect(restoredNoticeHandler).not.to.be.undefined;
      await (restoredNoticeHandler as () => Promise<void>)();

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(restoredPlayer1.lastNoticeMessageId).eq(101);
      expect(restoredPlayer1.lastTurnNoticeKey).eq(turnNoticeKey);
      expect((restoredPlayer1 as any)._pendingTurnNoticeReminderKey).eq(turnNoticeKey);
      const reminderDelay = delays.find((delay) => delay !== 5000);
      expect(reminderDelay).not.to.be.undefined;
      expect(reminderDelay).lte(7200000);
      expect(reminderDelay).gt(7190000);
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
      console.log = originalLog;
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
      if (originalReminderMs === undefined) {
        delete process.env.TM_TURN_NOTICE_REMINDER_MS;
      } else {
        process.env.TM_TURN_NOTICE_REMINDER_MS = originalReminderMs;
      }
    }
  });

  it('sends the reminder immediately when a restored turn notice is already stale', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const originalReminderMs = process.env.TM_TURN_NOTICE_REMINDER_MS;
    const originalSetTimeout = global.setTimeout;
    const originalLog = console.log;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    const delays: Array<number | undefined> = [];
    const handlers: Array<Parameters<typeof setTimeout>[0]> = [];
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    process.env.TM_TURN_NOTICE_REMINDER_MS = '7200000';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);
    console.log = (() => {}) as typeof console.log;

    global.setTimeout = ((handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
      delays.push(timeout);
      handlers.push(handler);
      return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout;

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      (player1 as any).waitingFor = undefined;
      (player1 as any).waitingForCb = undefined;
      player1.setWaitingFor(new SelectOption('Act'));
      const initialNoticeHandler = handlers.shift();
      expect(initialNoticeHandler).not.to.be.undefined;
      await (initialNoticeHandler as () => Promise<void>)();
      const turnNoticeKey = player1.lastTurnNoticeKey;
      const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      store['g-telegram:p-ruslan'].updatedAt = new Date(Date.now() - 7200001).toISOString();
      fs.writeFileSync(storePath, JSON.stringify(store, null, 2));

      delays.length = 0;
      handlers.length = 0;

      const restoredPlayer1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
      const restoredPlayer2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
      Game.newInstance('g-telegram', [restoredPlayer1, restoredPlayer2], restoredPlayer1, 'spectatorid', {turnBasedGame: true});
      restoredPlayer1.telegramID = '123456';
      (restoredPlayer1 as any).waitingFor = undefined;
      (restoredPlayer1 as any).waitingForCb = undefined;
      restoredPlayer1.setWaitingFor(new SelectOption('Act'));

      const restoredNoticeHandler = handlers.shift();
      expect(restoredNoticeHandler).not.to.be.undefined;
      await (restoredNoticeHandler as () => Promise<void>)();

      const sendCalls = telegram.calls.filter((call) => call.path.includes('/sendMessage'));
      expect(sendCalls).has.length(1);
      expect(restoredPlayer1.lastNoticeMessageId).eq(101);
      expect(restoredPlayer1.lastTurnNoticeKey).eq(turnNoticeKey);
      expect((restoredPlayer1 as any)._pendingTurnNoticeReminderKey).eq(turnNoticeKey);
      expect(delays).contains(0);
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
      console.log = originalLog;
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
      if (originalReminderMs === undefined) {
        delete process.env.TM_TURN_NOTICE_REMINDER_MS;
      } else {
        process.env.TM_TURN_NOTICE_REMINDER_MS = originalReminderMs;
      }
    }
  });

  it('keeps the turn notice while the same player is still waiting for input', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    process.env.TM_BOT_TOKEN = 'token';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      player1.lastTurnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastNoticeMessageId = 77;
      (player1 as any).waitingFor = new SelectOption('First prompt');
      (player1 as any).waitingForCb = () => {
        player1.setWaitingFor(new SelectOption('Second prompt'));
      };

      player1.process({type: 'option'});

      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(deleteCalls).has.length(0);
      expect(player1.lastNoticeMessageId).eq(77);
      expect(player1.getWaitingFor()).not.to.be.undefined;
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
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
    }
  });

  it('deletes the turn notice after the player finishes waiting for input', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    process.env.TM_BOT_TOKEN = 'token';
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});

    try {
      player1.telegramID = '123456';
      player1.lastTurnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastNoticeMessageId = 77;
      (player1 as any).waitingFor = new SelectOption('Last prompt');
      (player1 as any).waitingForCb = () => {};

      player1.process({type: 'option'});
      await new Promise((resolve) => setImmediate(resolve));

      const deleteCalls = telegram.calls.filter((call) => call.path.includes('/deleteMessage'));
      expect(deleteCalls).has.length(1);
      expect(deleteCalls[0].body.message_id).eq(77);
      expect(player1.lastNoticeMessageId).eq(-1);
      expect(player1.getWaitingFor()).is.undefined;
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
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
    }
  });

  it('deletes the delivered turn notice when the game ends', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi(101);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.ACTION;

    try {
      player1.telegramID = '123456';
      await sendTurnNotice(player1, 'turn-key');
      expect(player1.lastNoticeMessageId).eq(101);

      setTestGameLoader(new FakeGameLoader());
      player1.clearWaitingFor();
      player2.clearWaitingFor();
      game.takeNextFinalGreeneryAction();
      await new Promise((resolve) => setImmediate(resolve));

      const deleteCalls = telegram.calls.filter((call) => call.path.endsWith('/deleteMessage'));
      expect(deleteCalls.map((call) => call.body.message_id)).deep.eq([101]);
      expect(player1.lastNoticeMessageId).eq(-1);
      expect(JSON.parse(fs.readFileSync(storePath, 'utf8'))).deep.eq({});
    } finally {
      restoreTestGameLoader();
      clearTelegramTimers(player1);
      telegram.restore();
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
    }
  });

  function stubSetTimeout(delays: Array<number | undefined>): typeof setTimeout {
    return ((_handler: Parameters<typeof setTimeout>[0], timeout?: number) => {
      delays.push(timeout);
      return {unref: () => {}} as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout;
  }

  it('stops reminders once the game instance is replaced', async () => {
    const originalToken = process.env.TM_BOT_TOKEN;
    const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
    const originalStore = process.env.TM_TURN_NOTICE_STORE;
    const originalSetTimeout = global.setTimeout;
    const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
    const delays: Array<number | undefined> = [];
    process.env.TM_BOT_TOKEN = 'token';
    process.env.TM_TURN_NOTICE_STORE = storePath;
    delete process.env.TM_DISABLE_TELEGRAM;
    const telegram = stubTelegramApi([101, 102]);

    const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
    const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
    const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.INITIALDRAFTING;
    player1.needsToDraft = true;

    try {
      global.setTimeout = stubSetTimeout(delays);
      player1.telegramID = '123456';
      (player1 as any).waitingFor = new SelectOption('Keep');
      const turnNoticeKey = (player1 as any).getTurnNoticeKey();
      player1.lastTurnNoticeKey = turnNoticeKey;
      player1.lastNoticeMessageId = 77;

      (player1 as any).scheduleTurnNoticeReminder(turnNoticeKey);
      await (player1 as any).sendTurnNoticeReminder(turnNoticeKey);
      expect((player1 as any).canSendTelegramTurnNotice()).eq(true);

      game.retireTelegramTurnNotices();
      await (player1 as any).sendTurnNoticeReminder(turnNoticeKey);

      expect((player1 as any).canSendTelegramTurnNotice()).eq(false);
      expect(telegram.calls.filter((call) => call.path.includes('/sendMessage'))).has.length(1);
      expect(delays).has.length(1);
      expect((player1 as any)._pendingTurnNoticeReminderTimer).to.be.undefined;
    } finally {
      clearTelegramTimers(player1);
      telegram.restore();
      global.setTimeout = originalSetTimeout;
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
    }
  });

  for (const run of [
    {label: 'a simulated copy', options: {simulation: true}},
    {label: 'a view-only copy', options: {viewOnly: true}},
  ] as const) {
    it(`does not mail turn notices from ${run.label}`, async () => {
      const originalToken = process.env.TM_BOT_TOKEN;
      const originalDisabled = process.env.TM_DISABLE_TELEGRAM;
      const originalStore = process.env.TM_TURN_NOTICE_STORE;
      const originalSetTimeout = global.setTimeout;
      const storePath = path.join(os.tmpdir(), `tm-turn-notices-${Date.now()}-${Math.random()}.json`);
      const delays: Array<number | undefined> = [];
      process.env.TM_BOT_TOKEN = 'token';
      process.env.TM_TURN_NOTICE_STORE = storePath;
      delete process.env.TM_DISABLE_TELEGRAM;
      const telegram = stubTelegramApi(101);

      const player1 = new Player('Руслан', 'red', false, 0, 'p-ruslan');
      const player2 = new Player('Паша', 'blue', false, 0, 'p-pasha');
      const game = Game.newInstance('g-telegram', [player1, player2], player1, 'spectatorid', {turnBasedGame: true});
      game.phase = Phase.INITIALDRAFTING;
      player1.telegramID = '123456';
      player1.needsToDraft = true;
      player1.lastNoticeMessageId = 77;
      player1.lastTurnNoticeKey = (player1 as any).getTurnNoticeKey();

      try {
        global.setTimeout = stubSetTimeout(delays);
        const copy = Game.deserialize(game.serialize(), run.options);
        const copyPlayer = copy.getPlayerById(player1.id) as Player;

        expect(copy.simulationMode).eq(true);
        expect(copyPlayer.telegramID).eq('123456');
        expect((copyPlayer as any).canSendTelegramTurnNotice()).eq(false);
        expect((copyPlayer as any)._pendingTurnNoticeTimer).to.be.undefined;
        expect((copyPlayer as any)._pendingTurnNoticeReminderTimer).to.be.undefined;

        await (copyPlayer as any).sendTurnNoticeReminder(copyPlayer.lastTurnNoticeKey);

        expect(telegram.calls.filter((call) => call.path.includes('/sendMessage'))).has.length(0);
      } finally {
        telegram.restore();
        global.setTimeout = originalSetTimeout;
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
      }
    });
  }
});
