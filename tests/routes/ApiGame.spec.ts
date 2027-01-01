import {expect} from 'chai';
import {ApiGame} from '../../src/server/routes/ApiGame';
import {Game} from '../../src/server/Game';
import {MockResponse} from './HttpMocks';
import {TestPlayer} from '../TestPlayer';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {statusCode} from '../../src/common/http/statusCode';
import {AccessAuditRecordInput} from '../../src/server/server/AccessAudit';
import {Difficulty} from '@/common/automa/AutomaTypes';

describe('ApiGame', () => {
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;

  beforeEach(() => {
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
  });

  it('no parameter', async () => {
    scaffolding.url = '/api/game';
    await scaffolding.get(ApiGame.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).eq('Bad request: missing id parameter');
  });

  it('invalid id', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    scaffolding.ctx.gameLoader.add(Game.newInstance('game-valid-id', [player], player.id, 'spectatorid'));
    scaffolding.url = '/api/game?id=invalidId';
    await scaffolding.get(ApiGame.INSTANCE, res);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).eq('Bad request: invalid game id');
  });

  it('valid id', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-valid-id', [player], player, 'spectatorid');
    scaffolding.ctx.gameLoader.add(game);
    scaffolding.url = '/api/game?id=game-valid-id';
    await scaffolding.get(ApiGame.INSTANCE, res);
    // This test is probably brittle.
    const json = JSON.parse(res.content);
    json.expectedPurgeTimeMs = -1;
    json.createdTimeMs = -1;
    json.name = 'game-name';
    expect(json).deep.eq(
      {
        'automationCompatibility': {version: 1, unsupportedFeatures: []},
        'astraMechanicaReplayTargetExclusions': ['Patent Manipulation', 'Hostile Takeover'],
        'activePlayer': 'black',
        'createdTimeMs': -1,
        'expectedPurgeTimeMs': -1,
        'fanmadeCatalogRevision': 'fanmade:epic-giga-v1',
        'id': 'game-valid-id',
        'lastSoloGeneration': 14,
        'mode': 'solo',
        'name': 'game-name',
        'phase': 'research',
        'players': [
          {
            'color': 'black',
            'id': 'p-black-id',
            'isBotControlled': false,
            'isSurrendered': false,
            'name': 'player-black',
          },
        ],
        'spectatorId': 'spectatorid',
        'gameOptions': {
          'aiAnalysis': false,
          'altVenusBoard': false,
          'aresExtremeVariant': false,
          'bannedCards': [],
          'bannedColonies': [],
          'boardName': 'Tharsis',
          'draftVariant': false,
          'expansions': {
            'ares': false,
            'assembler': false,
            'betterMars': false,
            'customCards': false,
            'ceo': false,
            'colonies': false,
            'community': false,
            'conglomerates': false,
            'corpera': true,
            'corporateBetterments': false,
            'deltaProject': false,
            'highOrbit': false,
            'idesOfMars': false,
            'industries': false,
            'extras': false,
            'moon': false,
            'moreParties': false,
            'pathfinders': false,
            'prelude': false,
            'prelude2': false,
            'promo': false,
            'rebalanced': false,
            'robAntilles': false,
            'sillyfication': false,
            'solaris': false,
            'starwars': false,
            'turmoil': false,
            'underworld': false,
            'venus': false,
            'venusPhase2': false,
          },
          'fastModeOption': false,
          'includedCards': [],
          'includeFanMA': false,
          'initialDraftVariant': false,
          'initialDraftOneWay': false,
          'automa': {'enabled': false, 'difficulty': Difficulty.NORMAL},
          'ceosDraftVariant': false,
          'noEloGame': false,
          'privateHands': true,
          'turnBasedGame': false,
          'politicalAgendasExtension': 'Standard',
          'preludeDraftVariant': false,
          'randomMA': 'No randomization',
          'removeNegativeGlobalEvents': false,
          'requiresMoonTrackCompletion': false,
          'requiresVenusTrackCompletion': false,
          'showOtherPlayersVP': false,
          'showVP': 'yours',
          'showTimers': true,
          'shuffleMapOption': false,
          'solarPhaseOption': false,
          'soloTR': false,
          'twoCorpsVariant': false,
          'undoOption': false,
          'undoStepOption': false,

          'aresHazards': true,
          'customCeos': [],
          'customColoniesList': [],
          'customCorporationsList': [],
          'customPreludes': [],
          'modularMA': false,
          'moonStandardProjectVariant': false,
          'moonStandardProjectVariant1': false,
          'startingCeos': 3,
          'startingCorporations': 2,
          'startingPreludes': 4,
        },
      },
    );
    expect(res.content).not.contain('must-not-be-public');
  });

  it('audits successful game access', async () => {
    const auditEvents: Array<AccessAuditRecordInput> = [];
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-valid-id', [player], player, 'spectatorid');
    scaffolding.ctx.gameLoader.add(game);
    scaffolding.ctx.clientIp = {address: '203.0.113.10', source: 'cf-connecting-ip'};
    scaffolding.ctx.accessAudit = {record: (event) => auditEvents.push(event)};
    scaffolding.req.headers['user-agent'] = 'Browser A';
    scaffolding.url = '/api/game?id=game-valid-id';

    await scaffolding.get(ApiGame.INSTANCE, res);

    expect(auditEvents).deep.eq([{
      event: 'game_home',
      method: 'GET',
      path: 'api/game',
      gameId: game.id,
      participantId: game.id,
      participantKind: 'game',
      clientIp: scaffolding.ctx.clientIp,
      userAgent: 'Browser A',
    }]);
  });

  it('includes active bot players for admin requests', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    scaffolding.ctx.gameLoader.add(Game.newInstance('game-valid-id', [player], player, 'spectatorid'));
    scaffolding.url = '/api/game?id=game-valid-id&serverId=1';
    const route = new ApiGame({
      listPlayerIds: () => [player.id],
    } as any);
    await scaffolding.get(route, res);
    const json = JSON.parse(res.content);
    expect(json.botPlayers).deep.eq([player.id]);
  });

  it('does not expose null escape velocity options', async () => {
    const player = TestPlayer.BLACK.newPlayer();
    const game = Game.newInstance('game-valid-id', [player], player, 'spectatorid');
    (game.gameOptions as any).escapeVelocity = null;
    scaffolding.ctx.gameLoader.add(game);
    scaffolding.url = '/api/game?id=game-valid-id';

    await scaffolding.get(ApiGame.INSTANCE, res);

    expect(res.statusCode).eq(statusCode.ok);
    const json = JSON.parse(res.content);
    expect(json.gameOptions).not.have.property('escapeVelocity');
  });
});
