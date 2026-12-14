import {expect} from 'chai';
import {ApiSurrender} from '../../src/server/routes/ApiSurrender';
import {Game} from '../../src/server/Game';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {TestPlayer} from '../TestPlayer';
import {statusCode} from '../../src/common/http/statusCode';
import {AccessAuditRecordInput} from '../../src/server/server/AccessAudit';
import {Phase} from '../../src/common/Phase';
import {BotTakeoverManager} from '../../src/server/bot/BotTakeoverManager';
import {LogMessageType} from '../../src/common/logs/LogMessageType';
import {LogMessageDataType} from '../../src/common/logs/LogMessageDataType';
import {restoreTestGameLoader, setTestGameLoader} from '../testing/setup';

function newBotManager() {
  let active = false;
  const starts: Array<Parameters<BotTakeoverManager['start']>[0]> = [];
  const manager: Pick<BotTakeoverManager, 'isActive' | 'start' | 'stop'> = {
    isActive: () => active,
    start: (options) => {
      active = true;
      starts.push(options);
      return {
        gameId: options.gameId,
        playerId: options.playerId,
        pid: 123,
        startedAtMs: 1,
        logFile: 'bot.log',
      };
    },
    stop: () => {
      active = false;
      return undefined;
    },
  };
  return {manager, starts};
}

describe('ApiSurrender', () => {
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;

  beforeEach(() => {
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
    scaffolding.req.method = 'POST';
  });

  it('rejects unsupported takeover before changing or saving the game', async () => {
    const players = [TestPlayer.BLACK.newPlayer(), TestPlayer.RED.newPlayer(), TestPlayer.YELLOW.newPlayer()];
    const game = Game.newInstance('g123456789abc', players, players[0], 'spectatorid', {sillyficationExpansion: true});
    game.phase = Phase.ACTION;
    await scaffolding.ctx.gameLoader.add(game);
    let saved = false;
    scaffolding.ctx.gameLoader.saveGame = async () => {
      saved = true;
    };
    const {manager, starts} = newBotManager();
    scaffolding.url = `/api/surrender?playerId=${players[0].id}`;
    await new ApiSurrender(manager).processRequest(scaffolding.req, res, scaffolding.ctx);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('not supported');
    expect(game.surrenderedPlayerIds.size).eq(0);
    expect(saved).eq(false);
    expect(starts).deep.eq([]);
  });

  it('records surrender and starts a bot without passing', async () => {
    const alice = TestPlayer.BLACK.newPlayer();
    const bob = TestPlayer.RED.newPlayer();
    const carol = TestPlayer.YELLOW.newPlayer();
    const game = Game.newInstance('g123456789abc', [alice, bob, carol], alice, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.ACTION;
    game.generation = 1;
    alice.clearWaitingFor();
    alice.takeAction(false);
    alice.telegramID = '123456';
    alice.lastNoticeMessageId = 123;
    await scaffolding.ctx.gameLoader.add(game);
    const auditEvents: Array<AccessAuditRecordInput> = [];
    scaffolding.ctx.accessAudit = {record: (event) => auditEvents.push(event)};
    const {manager, starts} = newBotManager();
    const route = new ApiSurrender(manager);

    scaffolding.url = `/api/surrender?playerId=${alice.id}`;
    await route.processRequest(scaffolding.req, res, scaffolding.ctx);

    expect(res.statusCode).eq(statusCode.ok);
    expect(alice.lastNoticeMessageId).eq(-1);
    expect(game.surrenderedPlayerIds.has(alice.id)).eq(true);
    expect(game.hasPassedThisActionPhase(alice)).eq(false);
    expect(starts).deep.eq([{compatibility: {version: 1, unsupportedFeatures: []}, gameId: game.id, playerId: alice.id, serverId: scaffolding.ctx.ids.serverId}]);
    expect(JSON.parse(res.content).surrenderedPlayers).deep.eq([alice.id]);
    expect(auditEvents[0].event).eq('surrender_accepted');
    expect(auditEvents[0].path).eq('api/surrender');
    expect(auditEvents[0].metadata).deep.eq({authorization: 'player', botTakeover: 'started'});
    const takeoverLog = game.gameLog[game.gameLog.length - 1];
    expect(takeoverLog.type).eq(LogMessageType.BOT_TAKEOVER);
    expect(takeoverLog.message).eq('${0} left the game; a bot is now playing');
    expect(takeoverLog.data).deep.eq([{type: LogMessageDataType.PLAYER, value: alice.color}]);
  });

  it('finishes when the last active player remains without starting a bot', async () => {
    const alice = TestPlayer.BLACK.newPlayer();
    const bob = TestPlayer.RED.newPlayer();
    const game = Game.newInstance('g123456789abc', [alice, bob], alice, 'spectatorid', {turnBasedGame: true});
    game.phase = Phase.ACTION;
    alice.clearWaitingFor();
    alice.takeAction(false);
    alice.telegramID = '123456';
    alice.lastNoticeMessageId = 123;
    await scaffolding.ctx.gameLoader.add(game);
    setTestGameLoader(scaffolding.ctx.gameLoader);
    const auditEvents: Array<AccessAuditRecordInput> = [];
    scaffolding.ctx.accessAudit = {record: (event) => auditEvents.push(event)};
    const {manager, starts} = newBotManager();
    const route = new ApiSurrender(manager);

    try {
      scaffolding.url = `/api/surrender?playerId=${alice.id}`;
      await route.processRequest(scaffolding.req, res, scaffolding.ctx);
    } finally {
      restoreTestGameLoader();
    }

    expect(res.statusCode).eq(statusCode.ok);
    expect(alice.lastNoticeMessageId).eq(-1);
    expect(game.phase).eq(Phase.END);
    expect(starts).deep.eq([]);
    expect(JSON.parse(res.content).surrenderedPlayers).deep.eq([alice.id]);
    expect(auditEvents[0].metadata).deep.eq({authorization: 'player', botTakeover: 'skipped-game-finished'});
  });

  it('rejects repeated surrender', async () => {
    const alice = TestPlayer.BLACK.newPlayer();
    const bob = TestPlayer.RED.newPlayer();
    const game = Game.newInstance('g123456789abc', [alice, bob], alice, 'spectatorid');
    game.phase = Phase.ACTION;
    game.surrenderedPlayerIds.add(alice.id);
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = `/api/surrender?playerId=${alice.id}`;
    await new ApiSurrender(newBotManager().manager).processRequest(scaffolding.req, res, scaffolding.ctx);

    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('player already surrendered');
  });

  it('rejects surrender for an automated player', async () => {
    const bot = TestPlayer.BLACK.newPlayer();
    const human = TestPlayer.RED.newPlayer();
    const game = Game.newInstance('g123456789abc', [bot, human], bot, 'spectatorid');
    game.phase = Phase.ACTION;
    game.setBotPlayerIds([bot.id]);
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = `/api/surrender?playerId=${bot.id}`;
    await new ApiSurrender(newBotManager().manager).processRequest(scaffolding.req, res, scaffolding.ctx);

    expect(res.statusCode).eq(statusCode.badRequest);
    expect(game.surrenderedPlayerIds.has(bot.id)).eq(false);
  });

  it('rejects surrender outside the active turn', async () => {
    const alice = TestPlayer.BLACK.newPlayer();
    const bob = TestPlayer.RED.newPlayer();
    const game = Game.newInstance('g123456789abc', [alice, bob], alice, 'spectatorid');
    game.phase = Phase.ACTION;
    await scaffolding.ctx.gameLoader.add(game);
    const route = new ApiSurrender(newBotManager().manager);

    scaffolding.url = `/api/surrender?playerId=${bob.id}`;
    await route.processRequest(scaffolding.req, res, scaffolding.ctx);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('only the active player');
  });

  it('rejects surrender after the game ended', async () => {
    const alice = TestPlayer.BLACK.newPlayer();
    const bob = TestPlayer.RED.newPlayer();
    const game = Game.newInstance('g123456789abc', [alice, bob], alice, 'spectatorid');
    game.phase = Phase.END;
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = `/api/surrender?playerId=${alice.id}`;
    await new ApiSurrender(newBotManager().manager).processRequest(scaffolding.req, res, scaffolding.ctx);

    expect(res.statusCode).eq(statusCode.badRequest);
    expect(game.surrenderedPlayerIds.has(alice.id)).eq(false);
  });
});
