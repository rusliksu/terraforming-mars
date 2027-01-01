import {expect} from 'chai';
import {ApiGameLogs} from '../../src/server/routes/ApiGameLogs';
import {Game} from '../../src/server/Game';
import {TestPlayer} from '../TestPlayer';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {use} from 'chai';
import chaiAsPromised from 'chai-as-promised';
import {LogMessageDataType} from '../../src/common/logs/LogMessageDataType';
import {CardName} from '../../src/common/cards/CardName';
import {Phase} from '../../src/common/Phase';
import {testGame} from '@tests/TestGame';
import {statusCode} from '@/common/http/statusCode';
import {cardsFromJSON} from '@/server/createCard';
import {keep, LogType} from '@/server/deferredActions/ChooseCards';
import {LogMessage} from '@/common/logs/LogMessage';
use(chaiAsPromised);

describe('ApiGameLogs', () => {
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;

  beforeEach(() => {
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
  });

  it('fails when id not provided', async () => {
    scaffolding.url = '/api/game/logs';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).eq('Bad request: missing id parameter');
  });

  it('fails with invalid id', async () => {
    scaffolding.url = '/api/game/logs?id=game-id';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).eq('Bad request: invalid participant id');
  });

  it('fails when game not found', async () => {
    scaffolding.url = '/api/game/logs?id=player-invalid-id';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.notFound);
    expect(res.content).eq('Not found: game not found');
  });

  it('pulls logs when no generation provided', async () => {
    const [game, player] = testGame(1);
    scaffolding.url = '/api/game/logs?id=' + player.id;
    await scaffolding.ctx.gameLoader.add(game);
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(50));
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages.length).gt(1);
    expect(messages[messages.length - 1].message).eq('Generation ${0}');
    expect(messages[messages.length - 1].data[0].value).eq('50');
  });

  it('filters private action effects before returning logs to another player', async () => {
    const [game, blue, red] = testGame(2);
    game.gameLog.length = 0;
    game.log('Public action');
    game.gameLog[0].actionId = 'action-1';
    game.gameLog[0].actionStart = true;
    game.log('Private result', () => {}, {reservedFor: red});
    game.gameLog[1].actionId = 'action-1';
    game.gameLog[1].actionEnd = true;
    game.gameLog[1].effect = {kind: 'resource', resource: 'megacredits', production: false, amount: 999, player: red.color};
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + blue.id;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages.map((message: {message: string}) => message.message)).deep.eq(['Public action']);
    expect(messages[0].actionId).eq('action-1');
    expect(messages[0]).not.to.have.property('effect');
  });

  it('shows a single priced purchase to its buyer and only the count and price to everyone else', async () => {
    const [game, buyer, other] = testGame(2);
    game.gameLog.length = 0;
    game.log('Previous line');
    const names = [CardName.ANTS, CardName.BIRDS, CardName.ALGAE, CardName.ADAPTED_LICHEN];
    keep(buyer, cardsFromJSON(names), [], LogType.BOUGHT, 12);
    const stored = JSON.stringify(game.gameLog);
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + buyer.id + '&limit=2';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const [previous, purchase] = JSON.parse(res.content);
    expect(previous.message).eq('Previous line');
    expect(purchase.playerId).eq(buyer.id);
    expect(purchase.message).eq('${0} bought ${1} for ${2}');
    expect(purchase.data).deep.eq([
      {type: LogMessageDataType.PLAYER, value: buyer.color},
      {type: LogMessageDataType.CARDS, value: names},
      {type: LogMessageDataType.MARKDOWN, value: '12:r:mc:'},
    ]);

    res = new MockResponse();
    scaffolding.url = '/api/game/logs?id=' + buyer.id + '&from=0';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(JSON.parse(res.content).messages).deep.eq([previous, purchase]);

    for (const id of [other.id, game.spectatorId]) {
      res = new MockResponse();
      scaffolding.url = '/api/game/logs?id=' + id + '&generation=1';
      await scaffolding.get(ApiGameLogs.INSTANCE, res);
      expect(JSON.parse(res.content)).deep.eq(JSON.parse(stored).slice(0, 2));

      res = new MockResponse();
      scaffolding.url = '/api/game/logs?id=' + id + '&from=0';
      await scaffolding.get(ApiGameLogs.INSTANCE, res);
      expect(JSON.parse(res.content).messages).deep.eq(JSON.parse(stored).slice(0, 2));
    }
    expect(JSON.stringify(game.gameLog)).eq(stored);
  });

  it('keeps skipped cards distinct and private, including after an undo or a zero-card choice', async () => {
    const [game, buyer, other] = testGame(2);
    game.gameLog.length = 0;
    const picked = cardsFromJSON([CardName.ANTS]);
    const skipped = cardsFromJSON([CardName.BIRDS]);
    keep(buyer, picked, skipped, LogType.BOUGHT, 2);
    for (const line of game.gameLog) {
      line.canceled = true;
    }
    keep(buyer, [], skipped, LogType.BOUGHT);
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + buyer.id + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages).has.length(2);
    expect(messages[0].canceled).is.true;
    expect(messages[0].message).eq('${0} bought ${1} for ${2}, skipping ${3}');
    expect(messages[0].data.map((d: {value: unknown}) => d.value)).deep.eq([buyer.color, [CardName.ANTS], '2:r:mc:', [CardName.BIRDS]]);
    expect(messages[1].message).eq('${0} skipped ${1}');
    expect(messages[1].data[1].value).deep.eq([CardName.BIRDS]);

    res = new MockResponse();
    scaffolding.url = '/api/game/logs?id=' + other.id;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.content).not.to.contain(CardName.ANTS);
    expect(res.content).not.to.contain(CardName.BIRDS);
  });

  it('pulls logs for most recent generation', async () => {
    const [game, player] = testGame(1);
    scaffolding.url = '/api/game/logs?id=' + player.id + '&generation=50';
    await scaffolding.ctx.gameLoader.add(game);
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(50));
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages).has.length(1);
    expect(messages[messages.length - 1].message).eq('Generation ${0}');
    expect(messages[messages.length - 1].data[0].value).eq('50');
  });

  it('pulls full current generation when explicitly requested', async () => {
    const [game, player] = testGame(1);
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(1));
    for (let i = 0; i < 60; i++) {
      game.log(`Log ${i}`);
    }

    scaffolding.url = '/api/game/logs?id=' + player.id + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages).has.length(61);
    expect(messages[0].message).eq('Generation ${0}');
    expect(messages[messages.length - 1].message).eq('Log 59');
  });

  it('pulls the most recent 100 logs when requested', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    for (let i = 0; i < 120; i++) {
      game.log(`Log ${i}`);
    }

    scaffolding.url = '/api/game/logs?id=' + player.id + '&limit=100';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages).has.length(100);
    expect(messages[0].message).eq('Log 20');
    expect(messages[messages.length - 1].message).eq('Log 119');
  });

  it('pulls logs for first generation', async () => {
    const [game, player] = testGame(1);
    scaffolding.url = '/api/game/logs?id=' + player.id;
    await scaffolding.ctx.gameLoader.add(game);
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages.length).gt(1);
    expect(messages[messages.length - 1].message).eq('Generation ${0}');
    expect(messages[messages.length - 1].data[0].value).eq('1');
  });

  it('pulls logs for missing generation', async () => {
    const [game, player] = testGame(1);
    scaffolding.url = '/api/game/logs?id=' + player.id + '&generation=2';
    await scaffolding.ctx.gameLoader.add(game);
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);
    expect(messages).is.empty;
  });

  it('does not use canceled generation messages as generation boundaries', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(1));
    game.log('Gen 1 before undo');
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(2));
    game.gameLog[2].canceled = true;
    game.log('Gen 1 after undo');
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(2));
    game.log('Gen 2 real');

    scaffolding.url = '/api/game/logs?id=' + player.id + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages.map((message: {message: string}) => message.message)).deep.eq([
      'Generation ${0}',
      'Gen 1 before undo',
      'Generation ${0}',
      'Gen 1 after undo',
    ]);
    expect(messages[2].canceled).eq(true);
  });

  [{idx: 0, color: 'Yellow'}, {idx: 1, color: 'Orange'}, {idx: 2, color: 'Blue'}].forEach((entry) => {
    it('omits private logs for other players: ' + entry.color, async () => {
      const yellowPlayer = TestPlayer.YELLOW.newPlayer();
      const orangePlayer = TestPlayer.ORANGE.newPlayer();
      const bluePlayer = TestPlayer.BLUE.newPlayer();

      const players = [yellowPlayer, orangePlayer, bluePlayer];
      const playerUnderTest = players[entry.idx];

      const game = Game.newInstance('game-id', players, yellowPlayer.id, 'spectatorid');
      await scaffolding.ctx.gameLoader.add(game);

      // Remove logs to-date to simplify the test
      game.gameLog.length = 0;
      game.log('All players see this.');
      game.log('Yellow player sees this.', (_b) => {}, {reservedFor: yellowPlayer});
      game.log('Orange player sees this.', (_b) => {}, {reservedFor: orangePlayer});
      game.log('Blue player sees this.', (_b) => {}, {reservedFor: bluePlayer});

      scaffolding.url = '/api/game/logs?id=' + playerUnderTest.id;
      await scaffolding.get(ApiGameLogs.INSTANCE, res);
      const messages = JSON.parse(res.content);

      expect(messages).has.length(2);
      expect(messages[0].message).eq('All players see this.');
      expect(messages[1].message).eq(`${entry.color} player sees this.`);
    });
  });

  it('includes private logs for all players when a finished game is viewed as spectator', async () => {
    const yellowPlayer = TestPlayer.YELLOW.newPlayer();
    const orangePlayer = TestPlayer.ORANGE.newPlayer();
    const spectatorId = 's-spectatorid' as any;
    const game = Game.newInstance('game-id', [yellowPlayer, orangePlayer], yellowPlayer, spectatorId);
    game.phase = Phase.END;
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    game.log('All players see this.');
    game.log('Yellow player sees this.', (_b) => {}, {reservedFor: yellowPlayer});
    game.log('Orange player sees this.', (_b) => {}, {reservedFor: orangePlayer});

    scaffolding.url = '/api/game/logs?id=' + spectatorId + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages.map((message: {message: string}) => message.message)).deep.eq([
      'All players see this.',
      'Yellow player sees this.',
      'Orange player sees this.',
    ]);
  });

  it('hides private logs from spectator during active games even when spectator hands are not private', async () => {
    const yellowPlayer = TestPlayer.YELLOW.newPlayer();
    const orangePlayer = TestPlayer.ORANGE.newPlayer();
    const spectatorId = 's-spectatorid' as any;
    const game = Game.newInstance('game-id', [yellowPlayer, orangePlayer], yellowPlayer, spectatorId, {privateHands: false});
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    game.log('All players see this.');
    game.log('Yellow player sees this.', (_b) => {}, {reservedFor: yellowPlayer});
    game.log('Orange player sees this.', (_b) => {}, {reservedFor: orangePlayer});

    scaffolding.url = '/api/game/logs?id=' + spectatorId + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages.map((message: {message: string}) => message.message)).deep.eq([
      'All players see this.',
    ]);
  });

  it('labels game-end spectator-visible private logs with the owning player', async () => {
    const yellowPlayer = TestPlayer.YELLOW.newPlayer();
    const orangePlayer = TestPlayer.ORANGE.newPlayer();
    const spectatorId = 's-spectatorid' as any;
    const game = Game.newInstance('game-id', [yellowPlayer, orangePlayer], yellowPlayer, spectatorId, {privateHands: false});
    game.phase = Phase.END;
    await scaffolding.ctx.gameLoader.add(game);

    game.gameLog.length = 0;
    game.log('You drafted ${0} passing ${1} to ${2}', (b) => b
      .cards([CardName.ALGAE])
      .cards([CardName.ANTS])
      .player(orangePlayer), {reservedFor: yellowPlayer});
    game.log('${0} drew ${1}', (b) => b
      .string('You')
      .cards([CardName.BIRDS]), {reservedFor: orangePlayer});

    scaffolding.url = '/api/game/logs?id=' + spectatorId + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const messages = JSON.parse(res.content);

    expect(messages[0].message).eq('${0} drafted ${1} passing ${2} to ${3}');
    expect(messages[0].data[0]).deep.eq({type: LogMessageDataType.PLAYER, value: yellowPlayer.color});
    expect(messages[1].message).eq('${0} drew ${1}');
    expect(messages[1].data[0]).deep.eq({type: LogMessageDataType.PLAYER, value: orangePlayer.color});
  });

  it('Cannot pull full logs before game end', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    scaffolding.url = '/api/game/logs?id=' + player.id + '&full';
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    await scaffolding.ctx.gameLoader.add(game);
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.content).eq('Bad request: cannot fetch game-end log');
  });

  it('separates legacy corporation choices without changing stored logs or their visibility', async () => {
    const [game, player, other] = testGame(2);
    game.gameLog.length = 0;
    game.log('You selected ${0} from ${1}', (b) => b
      .cardName(CardName.HELION)
      .cards([CardName.INVENTRIX, CardName.HELION, CardName.THARSIS_REPUBLIC]), {reservedFor: player});
    const stored = JSON.stringify(game.gameLog);
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + player.id;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const [message] = JSON.parse(res.content);
    expect(message.message).eq('You selected ${0} skipping ${1}');
    expect(message.playerId).eq(player.id);
    expect(message.data.map((datum: {value: unknown}) => datum.value)).deep.eq([
      CardName.HELION, [CardName.INVENTRIX, CardName.THARSIS_REPUBLIC],
    ]);

    for (const id of [other.id, game.spectatorId]) {
      res = new MockResponse();
      scaffolding.url = '/api/game/logs?id=' + id;
      await scaffolding.get(ApiGameLogs.INSTANCE, res);
      expect(JSON.parse(res.content)).is.empty;
    }

    game.phase = Phase.END;
    res = new MockResponse();
    scaffolding.url = '/api/game/logs?id=' + game.spectatorId + '&generation=1';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const [finished] = JSON.parse(res.content);
    expect(finished.message).eq('${0} selected ${1} skipping ${2}');
    expect(finished.data).deep.eq([
      {type: LogMessageDataType.PLAYER, value: player.color},
      {type: LogMessageDataType.CARD, value: CardName.HELION},
      {type: LogMessageDataType.CARDS, value: [CardName.INVENTRIX, CardName.THARSIS_REPUBLIC]},
    ]);

    res = new MockResponse();
    scaffolding.url = '/api/game/logs?id=' + player.id + '&full';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.content).eq(`${player.name} selected Helion skipping Inventrix,Tharsis Republic`);
    expect(JSON.stringify(game.gameLog)).eq(stored);
  });

  it('omits an empty skipped list from a legacy single-corporation choice', async () => {
    const [game, player] = testGame(1);
    game.gameLog.length = 0;
    game.log('You selected ${0} from ${1}', (b) => b.cardName(CardName.HELION).cards([CardName.HELION]), {reservedFor: player});
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + player.id;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const [message] = JSON.parse(res.content);
    expect(message.message).eq('You selected ${0}');
    expect(message.data).deep.eq([{type: LogMessageDataType.CARD, value: CardName.HELION}]);
  });

  it('Pulls full logs at game end', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const player2 = TestPlayer.BLUE.newPlayer();
    scaffolding.url = '/api/game/logs?id=' + player.id + '&full';
    const game = Game.newInstance('game-id', [player, player2], player, 'spectatorid');
    game.phase = Phase.END;
    await scaffolding.ctx.gameLoader.add(game);
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.content).to.match(/^First player this generation is player-black/);
  });

  it('omits canceled entries from the downloadable game-end log', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    game.phase = Phase.END;
    game.gameLog.length = 0;
    game.log('Kept entry');
    game.log('Canceled entry');
    game.gameLog[1].canceled = true;
    await scaffolding.ctx.gameLoader.add(game);

    scaffolding.url = '/api/game/logs?id=' + player.id + '&full';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);

    expect(res.content).eq('Kept entry');
  });

  it('refuses a seat claimed by someone else', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-id', [player], player.id, 'spectatorid', {experiment: {auth: true}});
    await scaffolding.ctx.gameLoader.add(game);
    player.owner = 'discord:111';
    scaffolding.ctx.requireLoginEnabled = true;
    scaffolding.ctx.user = {id: 'discord:222', provider: 'discord', name: 'bob'};

    scaffolding.url = '/api/game/logs?id=' + player.id;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.forbidden);
  });

  // Each run starts with a client that has lines a, b and c, with timestamps 1, 2 and 3.
  for (const run of [
    {
      description: 'first request',
      query: 'from=0',
      log: [['a', 1], ['b', 2], ['c', 3]],
      expected: {from: 0, messages: ['a', 'b', 'c'], cursor: {lines: 3, timestamp: 3}},
    },
    {
      description: 'empty log',
      query: 'from=0',
      log: [],
      expected: {from: 0, messages: [], cursor: undefined},
    },
    {
      description: 'nothing new',
      query: 'from=3&last=3',
      log: [['a', 1], ['b', 2], ['c', 3]],
      expected: {from: 3, messages: [], cursor: {lines: 3, timestamp: 3}},
    },
    {
      description: 'new lines',
      query: 'from=3&last=3',
      log: [['a', 1], ['b', 2], ['c', 3], ['d', 4], ['e', 5]],
      expected: {from: 3, messages: ['d', 'e'], cursor: {lines: 5, timestamp: 5}},
    },
    {
      description: 'undo',
      query: 'from=3&last=3',
      log: [['a', 1], ['b', 2]],
      expected: {from: 0, messages: ['a', 'b'], cursor: {lines: 2, timestamp: 2}},
    },
    {
      description: 'undo, then the same number of lines',
      query: 'from=3&last=3',
      log: [['a', 1], ['b', 2], ['x', 6]],
      expected: {from: 0, messages: ['a', 'b', 'x'], cursor: {lines: 3, timestamp: 6}},
    },
    {
      description: 'undo, then more lines',
      query: 'from=3&last=3',
      log: [['a', 1], ['b', 2], ['x', 6], ['y', 7]],
      expected: {from: 0, messages: ['a', 'b', 'x', 'y'], cursor: {lines: 4, timestamp: 7}},
    },
    {
      description: 'missing last',
      query: 'from=3',
      log: [['a', 1], ['b', 2], ['c', 3]],
      expected: {from: 0, messages: ['a', 'b', 'c'], cursor: {lines: 3, timestamp: 3}},
    },
  ] as const) {
    it('pulls a log update: ' + run.description, async () => {
      const [game, player] = testGame(1);
      await scaffolding.ctx.gameLoader.add(game);
      game.gameLog.length = 0;
      for (const [message, timestamp] of run.log) {
        game.log(message);
        game.gameLog[game.gameLog.length - 1].timestamp = timestamp;
      }

      scaffolding.url = `/api/game/logs?id=${player.id}&${run.query}`;
      await scaffolding.get(ApiGameLogs.INSTANCE, res);
      const update = JSON.parse(res.content);

      expect(update.from).eq(run.expected.from);
      expect(update.messages.map((message: LogMessage) => message.message)).deep.eq(run.expected.messages);
      expect(update.cursor).deep.eq(run.expected.cursor);
    });
  }

  it('refreshes an earlier cancellation once even when the last timestamp is unchanged', async () => {
    const [game, player] = testGame(1);
    await scaffolding.ctx.gameLoader.add(game);
    game.gameLog.length = 0;
    game.log('purchase');
    game.log('another action');
    game.gameLog[1].timestamp = 1234;
    game.gameLog[0].canceled = true;
    game.log('undo');

    scaffolding.url = `/api/game/logs?id=${player.id}&from=2&last=1234`;
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const update = JSON.parse(res.content);
    expect(update.from).eq(0);
    expect(update.messages[0].canceled).is.true;
    expect(update.cursor.canceled).eq(1);

    scaffolding.url = `/api/game/logs?id=${player.id}&from=3&last=${update.cursor.timestamp}&canceled=1`;
    const next = new MockResponse();
    await scaffolding.get(ApiGameLogs.INSTANCE, next);
    expect(JSON.parse(next.content).from).eq(3);
  });

  it('counts but omits private lines for other players in a log update', async () => {
    const [game, player, player2] = testGame(2);
    await scaffolding.ctx.gameLoader.add(game);
    game.gameLog.length = 0;
    game.log('Everyone sees this.');
    game.log('Only player 2 sees this.', (_b) => {}, {reservedFor: player2});
    game.gameLog[1].timestamp = 1234;

    scaffolding.url = '/api/game/logs?id=' + player.id + '&from=0';
    await scaffolding.get(ApiGameLogs.INSTANCE, res);
    const update = JSON.parse(res.content);

    expect(update.messages).has.length(1);
    expect(update.messages[0].message).eq('Everyone sees this.');
    expect(update.cursor).deep.eq({lines: 2, timestamp: 1234});
  });
});
