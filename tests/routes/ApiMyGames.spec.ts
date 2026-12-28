import {expect} from 'chai';
import {Phase} from '@/common/Phase';
import {statusCode} from '@/common/http/statusCode';
import {SelectOption} from '@/server/inputs/SelectOption';
import {ApiMyGames} from '@/server/routes/ApiMyGames';
import {testGame} from '../TestGame';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';

describe('ApiMyGames', () => {
  let route: RouteTestScaffolding;

  beforeEach(() => {
    route = new RouteTestScaffolding();
    route.url = '/api/my-games';
  });

  async function post(body: string) {
    const res = new MockResponse();
    const response = route.post(ApiMyGames.INSTANCE, res);
    route.req.emitString(body);
    route.req.emitter.emit('end');
    await response;
    return res;
  }

  it('returns only turn summaries in link order, including simultaneous decisions', async () => {
    const [game, first, second, third] = testGame(3);
    game.generation = 4;
    first.setWaitingFor(new SelectOption('Private choice'));
    second.setWaitingFor(new SelectOption('Another choice'));
    await route.ctx.gameLoader.add(game);

    const res = await post(JSON.stringify({playerIds: [third.id, first.id]}));
    expect(res.statusCode).eq(statusCode.ok);
    expect(res.getHeader('Cache-Control')).eq('private, no-store');
    const summary = {generation: 4, board: game.gameOptions.boardName, waitingFor: [first.name, second.name]};
    expect(JSON.parse(res.content)).deep.eq({games: [
      {...summary, playerName: third.name, opponents: [first.name, second.name], status: 'waiting'},
      {...summary, playerName: first.name, opponents: [second.name, third.name], status: 'your-turn'},
    ]});
  });

  it('excludes optional inputs, AI, bot takeovers and surrendered seats', async () => {
    const [game, player, ai, bot, surrendered] = testGame(4, {skipInitialCardSelection: false});
    const input = new SelectOption('Optional');
    input.optional = true;
    player.setWaitingFor(input);
    ai.aiLevel = 'easy';
    game.setBotPlayerIds([bot.id]);
    game.surrenderedPlayerIds.add(surrendered.id);
    await route.ctx.gameLoader.add(game);

    const res = await post(JSON.stringify({playerIds: [player.id, ai.id, bot.id, surrendered.id]}));
    const {games} = JSON.parse(res.content);
    expect(games).to.have.length(4);
    for (const summary of games) {
      expect(summary.status).eq('waiting');
      expect(summary.waitingFor).deep.eq([]);
    }
  });

  it('shows a finished solo game even if an input is still present', async () => {
    const [game, player] = testGame(1, {skipInitialCardSelection: false});
    game.phase = Phase.END;
    await route.ctx.gameLoader.add(game);

    const res = await post(JSON.stringify({playerIds: [player.id]}));
    expect(JSON.parse(res.content).games).deep.eq([{
      status: 'over', playerName: player.name, opponents: [], generation: game.getGeneration(),
      board: game.gameOptions.boardName, waitingFor: [],
    }]);
  });

  it('checks each seat and neither claims an unowned seat nor reveals a protected one', async () => {
    const [game, mine, other, unclaimed] = testGame(3, {experiment: {auth: true}});
    route.ctx.requireLoginEnabled = true;
    route.ctx.user = {id: 'discord:111', provider: 'discord', name: 'Owner'};
    mine.user = route.ctx.user.id;
    other.user = 'discord:222';
    await route.ctx.gameLoader.add(game);

    const res = await post(JSON.stringify({playerIds: [mine.id, other.id, unclaimed.id, 'pdeadbeef']}));
    const [own, ...hidden] = JSON.parse(res.content).games;
    expect(own.playerName).eq(mine.name);
    expect(hidden).deep.eq([{status: 'unavailable'}, {status: 'unavailable'}, {status: 'unavailable'}]);
    expect(unclaimed.user).is.undefined;
  });

  it('keeps a bound seat private even when the game does not require login', async () => {
    const [game, player] = testGame(2);
    player.user = 'discord:111';
    await route.ctx.gameLoader.add(game);
    const res = await post(JSON.stringify({playerIds: [player.id]}));
    expect(JSON.parse(res.content)).deep.eq({games: [{status: 'unavailable'}]});
  });

  for (const run of [
    {name: 'bad JSON', body: '{'},
    {name: 'missing links', body: '{}'},
    {name: 'empty list', body: '{"playerIds":[]}'},
    {name: 'duplicate seats', body: '{"playerIds":["p1","p1"]}'},
    {name: 'a spectator', body: '{"playerIds":["p1","s1"]}'},
    {name: 'a game link', body: '{"playerIds":["g1"]}'},
    {name: 'an invalid ID', body: '{"playerIds":["p1&other"]}'},
    {name: 'too many links', body: JSON.stringify({playerIds: Array.from({length: 31}, (_, i) => 'p' + i)})},
  ]) {
    it('rejects ' + run.name + ' before loading any games', async () => {
      route.ctx.gameLoader.getGame = () => {
        throw new Error('Should not load a game');
      };
      expect((await post(run.body)).statusCode).eq(statusCode.badRequest);
    });
  }
});
