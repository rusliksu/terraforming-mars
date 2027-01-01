import {SeededRandom} from '@/common/utils/Random';
import {expect} from 'chai';
import {BoardName} from '../../src/common/boards/BoardName';
import {boardOptions} from '../../src/common/boards/randomBoardOptions';
import {RandomBoardOption} from '../../src/common/boards/RandomBoardOption';
import {ApiCreateGame, isTelegramIdValid, maskIpForLog, maskUaForLog, normalizeTelegramId} from '../../src/server/routes/ApiCreateGame';
import {MockRequest, MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {statusCode} from '../../src/common/http/statusCode';
import {NewGameConfig} from '../../src/common/game/NewGameConfig';
import {RandomMAOptionType} from '../../src/common/ma/RandomMAOptionType';
import {SimpleGameModel} from '../../src/common/models/SimpleGameModel';
import {IGame} from '../../src/server/IGame';
import {FakeGameLoader} from './FakeGameLoader';
import {
  GENUINE_GOLD_NAME,
} from '../../src/common/Color';
import * as constants from '../../src/common/constants';
import {FakeClock} from '../common/FakeClock';
import {blankCustomBoard} from '../../src/common/boards/CustomBoardDefinition';
import {encodeCustomBoard} from '../../src/common/boards/customBoardCodec';
import {SpaceType} from '../../src/common/boards/SpaceType';
import {blankSimpleBoard} from '../../src/common/boards/SimpleCustomBoardDefinition';
import {encodeSimpleBoard} from '../../src/common/boards/simpleBoardCodec';

import {DEFAULT_EXPANSIONS} from '../../src/common/cards/GameModule';
import {CardName} from '../../src/common/cards/CardName';
import {definedOrThrow} from '@/common/utils/utils';

// A complete create-game request for a one-player game.
function newGameConfigForTest(): NewGameConfig {
  return {
    showVP: 'yours',
    players: [{
      name: 'a',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
      discordId: '100000000000000001',
    }],
    expansions: {
      ...DEFAULT_EXPANSIONS,
      corpera: true,
      promo: false,
      venus: false,
      colonies: false,
      prelude: false,
      prelude2: false,
      turmoil: false,
      community: false,
      ares: false,
      moon: false,
      pathfinders: false,
      ceo: false,
      starwars: false,
      underworld: false,
      deltaProject: false,
      extras: false,
    },
    boards: [BoardName.THARSIS],
    seed: 0,
    randomFirstPlayer: false,
    clonedGamedId: undefined,
    undoOption: false,
    showTimers: false,
    fastModeOption: false,
    showOtherPlayersVP: false,
    privateHands: true,
    noEloGame: false,
    turnBasedGame: false,
    botGame: false,
    aresExtremeVariant: false,
    politicalAgendasExtension: 'Standard',
    solarPhaseOption: false,
    removeNegativeGlobalEventsOption: false,
    modularMA: false,
    draftVariant: false,
    initialDraft: false,
    initialDraftOneWay: false,
    preludeDraftVariant: false,
    ceosDraftVariant: false,
    startingCorporations: 0,
    shuffleMapOption: false,
    randomMA: RandomMAOptionType.NONE,
    includeFanMA: false,
    soloTR: false,
    customCorporationsList: [],
    bannedCards: [],
    includedCards: [],
    customColoniesList: [],
    customPreludes: [],
    requiresMoonTrackCompletion: false,
    requiresVenusTrackCompletion: false,
    moonStandardProjectVariant: false,
    moonStandardProjectVariant1: false,
    altVenusBoard: false,
    escapeVelocity: undefined,
    twoCorpsVariant: false,
    customCeos: [],
    startingCeos: 0,
    startingPreludes: 0,
  };
}

function newGameConfig(players: NewGameConfig['players']): NewGameConfig {
  const playersWithDiscordIds = players.map((player, index) => {
    if (player.isBot === true || player.aiLevel !== undefined || player.discordId !== undefined) {
      return player;
    }
    return {...player, discordId: '1000000000000000' + index};
  });
  return {
    showVP: 'yours',
    players: playersWithDiscordIds,
    expansions: {
      ...DEFAULT_EXPANSIONS,
      corpera: true,
      promo: false,
      venus: false,
      colonies: false,
      prelude: false,
      prelude2: false,
      turmoil: false,
      community: false,
      ares: false,
      moon: false,
      pathfinders: false,
      ceo: false,
      starwars: false,
      underworld: false,
      deltaProject: false,
    },
    boards: boardOptions(RandomBoardOption.OFFICIAL),
    seed: 0,
    randomFirstPlayer: false,
    clonedGamedId: undefined,
    undoOption: false,
    showTimers: false,
    fastModeOption: false,
    showOtherPlayersVP: false,
    privateHands: true,
    noEloGame: false,
    turnBasedGame: false,
    botGame: false,
    aresExtremeVariant: false,
    politicalAgendasExtension: 'Standard',
    solarPhaseOption: false,
    removeNegativeGlobalEventsOption: false,
    modularMA: false,
    draftVariant: false,
    initialDraft: false,
    initialDraftOneWay: false,
    preludeDraftVariant: false,
    ceosDraftVariant: false,
    startingCorporations: 0,
    shuffleMapOption: false,
    randomMA: RandomMAOptionType.NONE,
    includeFanMA: false,
    soloTR: false,
    customCorporationsList: [],
    bannedCards: [],
    includedCards: [],
    customColoniesList: [],
    customPreludes: [],
    requiresMoonTrackCompletion: false,
    requiresVenusTrackCompletion: false,
    moonStandardProjectVariant: false,
    moonStandardProjectVariant1: false,
    altVenusBoard: false,
    escapeVelocity: undefined,
    twoCorpsVariant: false,
    customCeos: [],
    startingCeos: 0,
    startingPreludes: 0,
  };
}

class DelayedAddGameLoader extends FakeGameLoader {
  public addFinished = false;

  public override async add(game: IGame): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    await super.add(game);
    this.addFinished = true;
  }
}
function customBoardGameConfig(customBoardCode: string): NewGameConfig {
  return {...newGameConfigForTest(), boards: [BoardName.CUSTOM], customBoardCode};
}

function simpleBoardGameConfig(overrides: {moon?: boolean, venusPhase2?: boolean, customMoonBoardCode?: string, customVenusSurfaceBoardCode?: string}): NewGameConfig {
  return {
    ...customBoardGameConfig(''),
    boards: [BoardName.THARSIS],
    customBoardCode: undefined,
    expansions: {
      ...DEFAULT_EXPANSIONS,
      corpera: true, promo: false, venus: false, colonies: false, prelude: false, prelude2: false,
      turmoil: false, community: false, ares: false, moon: overrides.moon ?? false, pathfinders: false, ceo: false,
      starwars: false, underworld: false, deltaProject: false, sillyfication: false, betterMars: false,
      customCards: false, conglomerates: false,
      corporateBetterments: false, idesOfMars: false, robAntilles: false, moreParties: false,
      venusPhase2: overrides.venusPhase2 ?? false, industries: false, highOrbit: false, solaris: false,
    },
    customMoonBoardCode: overrides.customMoonBoardCode,
    customVenusSurfaceBoardCode: overrides.customVenusSurfaceBoardCode,
  };
}

describe('ApiCreateGame', () => {
  let scaffolding: RouteTestScaffolding;
  let req: MockRequest;
  let res: MockResponse;
  let apiCreateGame: ApiCreateGame;

  beforeEach(() => {
    req = new MockRequest();
    res = new MockResponse();
    scaffolding = new RouteTestScaffolding(req);
    apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}]);
  });

  it('no get', async () => {
    await scaffolding.get(apiCreateGame, res);
    expect(res.statusCode).eq(statusCode.notFound);
    expect(res.content).eq('Not found');
  });

  it('normalizes telegram ids in shared helper', () => {
    expect(normalizeTelegramId(' 123456789 ')).eq('123456789');
    expect(normalizeTelegramId(undefined)).eq('');
    expect(isTelegramIdValid(' 123456789 ')).is.true;
    expect(isTelegramIdValid('   ')).is.true;
    expect(isTelegramIdValid('@bad-id')).is.false;
  });

  it('simple create', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    config.seed = 0.123456789;
    config.undoStepOption = true;
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);
    expect(res.headers.get('Content-Type')).eq('application/json');
    const model = JSON.parse(res.content) as SimpleGameModel;
    expect(model.id).is.not.undefined;
    expect(model.id.startsWith('g')).is.true;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].name).eq('Robot');
    expect(model).not.have.property('botTakeoverToken');
    expect(model.players[0]).not.have.property('botTakeoverToken');
    expect((game!.rng as SeededRandom).seed).eq(config.seed);
    expect(game!.gameOptions.undoStepOption).is.true;
    expect(game!.gameOptions.boardSelection).deep.eq(boardOptions(RandomBoardOption.OFFICIAL));
    expect(boardOptions(RandomBoardOption.OFFICIAL)).contains(game!.gameOptions.boardName);
  });

  async function postNewGameConfig(config: NewGameConfig): Promise<void> {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
  }

  it('keeps printed Amazonis tracks when only EPIC oxygen is selected', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    config.boards = [BoardName.AMAZONIS_PLANITIA];
    config.epicOptions = {oxygen: true, temperature: false};
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const game = await scaffolding.ctx.gameLoader.getGame(JSON.parse(res.content).id);
    expect(game!.max).deep.eq({oxygen: 15, temperature: 14, venus: 33, oceans: 11});
    expect(game!.globalParameterTracks.temperature.some((t) => t.bonus === 'plant')).is.true;
    expect(game!.globalParameterTracks.oxygen).deep.eq([{value: 6, bonus: 'temperature'}]);
  });

  it('rejects EPIC ocean overflow before creating a game', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    config.epicOptions = {oceans: true};
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).to.contain('21 ocean spaces');
    expect(await scaffolding.ctx.gameLoader.getIds()).to.be.empty;
  });

  it('rejects EPIC without the Moon before creating a game', async () => {
    const config = newGameConfig([
      {name: 'First', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false},
      {name: 'Second', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
    ]);
    config.expansions.turmoil = true;
    config.expansions.moreParties = true;
    config.politicalAgendasExtension = 'Epic';
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).to.contain('EPIC parliament requires');
    expect(await scaffolding.ctx.gameLoader.getIds()).to.be.empty;
  });

  it('allows guest games without a session', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    delete config.players[0].discordId;
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.players[0].user).is.undefined;
    expect(game!.gameOptions.requiresDiscordLogin).is.false;
  });

  it('treats an empty discord ID as a guest seat', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    config.players[0].discordId = '';
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.players[0].user).is.undefined;
  });

  it('expands a random board option instead of failing on an unknown board', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    config.boards = [RandomBoardOption.OFFICIAL] as unknown as BoardName[];
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(boardOptions(RandomBoardOption.OFFICIAL)).includes(game!.gameOptions.boardName);
  });

  it('requires a session when the game requires Discord login', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false, discordId: '123456789012345678'}]);
    config.requiresDiscordLogin = true;
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.unauthorized);
    expect(res.content).eq('Unauthorized');
  });

  it('creates a protected game and binds seats when logged in', async () => {
    scaffolding.ctx.user = {id: 'discord:test-user', provider: 'discord', name: 'test'};
    const discordId = '123456789012345678';
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false, discordId}]);
    config.requiresDiscordLogin = true;
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.requiresDiscordLogin).is.true;
    expect(game!.gameOptions.experiment?.auth).is.true;
    expect(game!.players[0].user).eq('discord:' + discordId);
  });

  it('binds human players to their Discord IDs', async () => {
    const discordId = '123456789012345678';
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false, discordId}]);
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.players[0].user).eq('discord:' + discordId);
  });

  it('rejects a missing Discord ID when the game requires Discord login', async () => {
    scaffolding.ctx.user = {id: 'discord:test-user', provider: 'discord', name: 'test'};
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false}]);
    config.requiresDiscordLogin = true;
    delete config.players[0].discordId;
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('missing Discord ID for player 1');
  });

  it('rejects an invalid Discord ID for a human player', async () => {
    const config = newGameConfig([{name: 'Player', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false, discordId: 'not-a-snowflake'}]);
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('invalid Discord ID for player 1');
  });

  it('rejects duplicate Discord IDs', async () => {
    const config = newGameConfig([
      {name: 'One', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false, discordId: '123456789012345678'},
      {name: 'Two', color: 'red', beginner: false, handicap: 0, first: false, isBot: false, discordId: '123456789012345678'},
    ]);
    await postNewGameConfig(config);
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('duplicate Discord ID for player 2');
  });

  it('does not create bot takeover capabilities', async () => {
    const config = newGameConfig([
      {name: 'One', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false},
      {name: 'Two', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
    ]);
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all([emit, post]);

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    expect(model).not.have.property('botTakeoverToken');
    expect(model.players.every((player) => Object.prototype.hasOwnProperty.call(player, 'botTakeoverToken') === false)).is.true;
  });

  it('creates games with per-player prelude handicap', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      preludeHandicap: 1,
      first: true,
      isBot: false,
    }]);
    config.expansions.prelude = true;
    config.startingCorporations = 2;
    config.startingPreludes = constants.PRELUDE_CARDS_DEALT_PER_PLAYER;

    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].preludeHandicap).eq(1);
  });

  it('creates training games with no ELO enabled', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    config.noEloGame = true;
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.noEloGame).eq(true);
  });

  it('creates games with private hands disabled', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    config.privateHands = false;
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.privateHands).eq(false);
  });

  it('creates games with one-way 10-card initial draft enabled', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot 1',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }, {
      name: 'Robot 2',
      color: 'red',
      beginner: false,
      handicap: 0,
      first: false,
      isBot: false,
    }]);
    config.initialDraft = true;
    config.initialDraftOneWay = true;
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.initialDraftOneWay).eq(true);
  });

  it('ignores one-way 10-card initial draft when initial draft is disabled', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot 1',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }, {
      name: 'Robot 2',
      color: 'red',
      beginner: false,
      handicap: 0,
      first: false,
      isBot: false,
    }]);
    config.initialDraft = false;
    config.initialDraftOneWay = true;
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.initialDraftOneWay).eq(false);
  });

  it('waits for player links to be registered before returning', async () => {
    const gameLoader = new DelayedAddGameLoader();
    scaffolding.ctx.gameLoader = gameLoader;
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
      }])));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    expect(gameLoader.addFinished).is.true;
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.players[0].id);
    expect(game).is.not.undefined;
  });

  it('treats null cloned game id like no cloned game id', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    (config as unknown as {clonedGamedId: null}).clonedGamedId = null;

    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].name).eq('Robot');
  });

  it('treats null escape velocity like disabled escape velocity', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    (config as unknown as {escapeVelocity: null}).escapeVelocity = null;

    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.escapeVelocity).eq(undefined);
  });

  it('normalizes out-of-range escape velocity options to defaults', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const config = newGameConfig([{
      name: 'Robot',
      color: 'blue',
      beginner: false,
      handicap: 0,
      first: true,
      isBot: false,
    }]);
    config.escapeVelocity = {
      thresholdMinutes: 9999,
      bonusSectionsPerAction: 9999,
      penaltyPeriodMinutes: 12,
      penaltyVPPerPeriod: 999999,
    };

    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.gameOptions.escapeVelocity).deep.eq({
      thresholdMinutes: constants.DEFAULT_ESCAPE_VELOCITY_THRESHOLD,
      bonusSectionsPerAction: constants.DEFAULT_ESCAPE_VELOCITY_BONUS_SECONDS,
      penaltyPeriodMinutes: constants.DEFAULT_ESCAPE_VELOCITY_PERIOD,
      penaltyVPPerPeriod: constants.DEFAULT_ESCAPE_VELOCITY_PENALTY,
    });
  });

  it('forces GenuineGold name for gold players', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([{
        name: 'Ilya',
        color: 'gold',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
      }])));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].name).eq(GENUINE_GOLD_NAME);
    expect(game!.players[0].color).eq('gold');
  });

  it('keeps typed player names from changing the selected colors', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([
        {name: 'GydRo', color: 'blue', beginner: false, handicap: 0, first: true, isBot: false},
        {name: 'Олеся', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'Паша', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'Тома', color: 'black', beginner: false, handicap: 0, first: false, isBot: false},
      ])));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);

    expect(game!.players.map((player) => [player.name, player.color])).deep.eq([
      ['GydRo', 'blue'],
      ['Олеся', 'green'],
      ['Паша', 'red'],
      ['Тома', 'black'],
    ]);
  });

  it('rejects invalid telegram ids in async mode with bad request', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      const config = newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
        telegramID: '@bad-id',
      }]);
      config.turnBasedGame = true;
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).to.contain('invalid telegram id for player 1');
  });

  it('rejects missing telegram ids in async mode with bad request', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      const config = newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
        telegramID: '   ',
      }]);
      config.turnBasedGame = true;
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).to.contain('missing telegram id for player 1');
  });

  it('ignores telegram ids when async mode is disabled', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
        telegramID: '@bad-id',
      }])));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].telegramID).eq('');
    expect(game!.gameOptions.turnBasedGame).is.false;
  });

  it('trims blank telegram ids before game creation', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: false,
        telegramID: '   ',
      }])));
      req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game).is.not.undefined;
    expect(game!.players[0].telegramID).eq('');
  });

  it('rejects unsupported bot games before saving or spawning', async () => {
    let saved = false;
    let started = false;
    scaffolding.ctx.gameLoader.saveGame = async () => {
      saved = true;
    };
    apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}], {
      start: () => {
        started = true; throw new Error('must not spawn');
      }, stop: () => undefined,
    });
    const config = newGameConfigForTest();
    config.botGame = true;
    config.players[0].isBot = true;
    config.expansions.sillyfication = true;
    const post = scaffolding.post(apiCreateGame, res);
    req.emitString(JSON.stringify(config));
    req.emitter.emit('end');
    await post;
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('not supported');
    expect(saved).eq(false);
    expect(started).eq(false);
  });

  it('starts bot takeover for bot players during game creation', async () => {
    const starts = new Array<{gameId: string; playerId: string; serverId: string}>();
    apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}], {
      start: ({gameId, playerId, serverId}) => {
        starts.push({gameId, playerId, serverId});
        return {gameId, playerId, pid: 321, startedAtMs: 1, logFile: 'bot.log'};
      },
      stop: () => undefined,
    });

    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      const config = newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: true,
      }]);
      config.botGame = true;
      req.emitString(JSON.stringify(config));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);

    const model = JSON.parse(res.content) as SimpleGameModel;
    expect(starts).deep.eq([{
      gameId: model.id,
      playerId: model.players[0].id,
      serverId: scaffolding.ctx.ids.serverId,
    }]);
    expect(model.botPlayers).deep.eq([model.players[0].id]);
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(Array.from(game!.botPlayerIds)).deep.eq([model.players[0].id]);
    expect(model).not.have.property('botTakeoverToken');
    expect(model.players[0]).not.have.property('botTakeoverToken');
  });

  it('ignores bot player flags when bot mode is disabled', async () => {
    const starts = new Array<{gameId: string; playerId: string; serverId: string}>();
    apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}], {
      start: ({gameId, playerId, serverId}) => {
        starts.push({gameId, playerId, serverId});
        return {gameId, playerId, pid: 321, startedAtMs: 1, logFile: 'bot.log'};
      },
      stop: () => undefined,
    });

    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(newGameConfig([{
        name: 'Robot',
        color: 'blue',
        beginner: false,
        handicap: 0,
        first: true,
        isBot: true,
      }])));
      req.emitter.emit('end');
    });

    await Promise.all(([emit, post]));
    expect(res.statusCode).eq(statusCode.ok);

    const model = JSON.parse(res.content) as SimpleGameModel;
    expect(starts).deep.eq([]);
    expect(model.botPlayers).deep.eq([]);
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(Array.from(game!.botPlayerIds)).deep.eq([]);
  });

  it('creates a game from a custom board code', async () => {
    const def = blankCustomBoard(9, 'Route Test');
    def.spaces[0].spaceType = SpaceType.OCEAN;
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(customBoardGameConfig(encodeCustomBoard(def))));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.boardName).eq(BoardName.CUSTOM);
    expect(game!.gameOptions.customBoard?.name).eq('Route Test');
    expect(game!.board.getSpaceOrThrow('100').spaceType).eq(SpaceType.OCEAN);
  });

  it('rejects a custom board with a broken code', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(customBoardGameConfig('TMB2-not-valid')));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).not.eq(statusCode.ok);
  });

  it('creates a game from a custom Moon board code', async () => {
    const def = blankSimpleBoard('moon', 'Custom Moon');
    def.spaces[0].spaceType = SpaceType.LUNAR_MINE;
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(simpleBoardGameConfig({moon: true, customMoonBoardCode: encodeSimpleBoard(def)})));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.customMoonBoard?.name).eq('Custom Moon');
    const gridSpaces = game!.moonData!.moon.spaces.filter((s) => s.spaceType !== SpaceType.COLONY);
    expect(gridSpaces[0].spaceType).to.eq(SpaceType.LUNAR_MINE);
  });

  it('creates a game from a custom Venus Phase 2 board code', async () => {
    const def = blankSimpleBoard('venusPhase2', 'Custom Venus');
    def.spaces[0].spaceType = SpaceType.GASLIGHT;
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(simpleBoardGameConfig({venusPhase2: true, customVenusSurfaceBoardCode: encodeSimpleBoard(def)})));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.customVenusSurfaceBoard?.name).eq('Custom Venus');
    const gridSpaces = game!.venusPhase2Data!.venusSurface.spaces.filter((s) => s.spaceType !== SpaceType.COLONY);
    expect(gridSpaces[0].spaceType).to.eq(SpaceType.GASLIGHT);
  });

  it('rejects a custom Moon board with a broken code', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(simpleBoardGameConfig({moon: true, customMoonBoardCode: 'TMBS1-not-valid'})));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).not.eq(statusCode.ok);
  });

  it('rejects a custom board code meant for the other simple board type', async () => {
    const wrongType = blankSimpleBoard('venusPhase2', 'Wrong Type');
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(simpleBoardGameConfig({moon: true, customMoonBoardCode: encodeSimpleBoard(wrongType)})));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).not.eq(statusCode.ok);
  });

  it('ignores a custom Moon board code when the Moon expansion is not enabled', async () => {
    const def = blankSimpleBoard('moon', 'Should Be Ignored');
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      req.emitString(JSON.stringify(simpleBoardGameConfig({moon: false, customMoonBoardCode: encodeSimpleBoard(def)})));
      req.emitter.emit('end');
    });
    await Promise.all([emit, post]);
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.customMoonBoard).is.undefined;
  });

  it('red rover solo game', async () => {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      scaffolding.req.emitString(JSON.stringify({players: [{name: 'a player', color: 'red', discordId: '100000000000000001'}]}));
      scaffolding.req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));

    expect(res.statusCode).eq(statusCode.internalServerError);
  });

  async function postConfig(config: object) {
    const post = scaffolding.post(apiCreateGame, res);
    const emit = Promise.resolve().then(() => {
      scaffolding.req.emitString(JSON.stringify(config));
      scaffolding.req.emitter.emit('end');
    });
    await Promise.all(([emit, post]));
  }

  /** Returns the game the last request created. */
  async function createdGame(): Promise<IGame> {
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    return definedOrThrow(await scaffolding.ctx.gameLoader.getGame(model.id));
  }

  it('rejects a custom corporation list smaller than players × starting corporations', async () => {
    await postConfig({
      ...twoPlayerConfig(),
      startingCorporations: 2,
      customCorporationsList: [CardName.CREDICOR, CardName.ECOLINE, CardName.HELION],
    });
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('at least 4 corporations');
  });

  it('accepts a custom corporation list of exactly players × starting corporations', async () => {
    await postConfig({
      ...twoPlayerConfig(),
      startingCorporations: 2,
      customCorporationsList: [CardName.CREDICOR, CardName.ECOLINE, CardName.HELION, CardName.INVENTRIX],
    });
    expect(res.statusCode).eq(statusCode.ok);
  });

  it('rejects a custom prelude list smaller than players × starting preludes', async () => {
    await postConfig({
      ...twoPlayerConfig(),
      startingPreludes: 4,
      customPreludes: [CardName.ALLIED_BANK, CardName.AQUIFER_TURBINES, CardName.BIOFUELS, CardName.BIOLAB, CardName.BIOSPHERE_SUPPORT, CardName.BUSINESS_EMPIRE, CardName.DOME_FARMING],
    });
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('at least 8 preludes');
  });

  it('rejects a custom CEO list smaller than players × CEOs dealt', async () => {
    await postConfig({
      ...twoPlayerConfig(),
      startingCeos: 1,
      customCeos: [CardName.FLOYD, CardName.HAL9000, CardName.KAREN, CardName.GORDON, CardName.ULRICH],
    });
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('at least 6 CEOs');
  });

  const customMA = {
    milestones: ['Terraformer', 'Gardener', 'Builder', 'Mayor', 'Planner'],
    awards: ['Banker', 'Scientist', 'Thermalist', 'Miner', 'Celebrity'],
  };

  // One-player games ignore milestones and awards.
  function twoPlayerConfig() {
    const config = newGameConfigForTest();
    // Discord seats are unique per game, so the second seat keeps no Discord identity.
    return {...config, players: [config.players[0], {...config.players[0], name: 'Robot 2', color: 'red', first: false, discordId: undefined}]};
  }

  it('uses custom milestones and awards', async () => {
    await postConfig({...twoPlayerConfig(), randomMA: RandomMAOptionType.MANUAL, customMA});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.milestones.map((m) => m.name)).deep.eq(customMA.milestones);
    expect(game!.awards.map((a) => a.name)).deep.eq(customMA.awards);
  });

  it('rejects custom milestones and awards of the wrong size', async () => {
    await postConfig({...twoPlayerConfig(), randomMA: RandomMAOptionType.MANUAL, customMA: {...customMA, awards: ['Banker']}});
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('You must have between 3 and 8 custom awards');
  });

  it('rejects custom milestones and awards from missing expansions', async () => {
    await postConfig({
      ...twoPlayerConfig(),
      expansions: {...twoPlayerConfig().expansions, turmoil: false},
      randomMA: RandomMAOptionType.MANUAL,
      customMA: {...customMA, awards: ['Banker', 'Scientist', 'Thermalist', 'Miner', 'Politician']},
    });
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('Politician needs the Turmoil expansion');
  });

  async function createdEscapeVelocity(escapeVelocity: object) {
    await postConfig({...newGameConfigForTest(), escapeVelocity});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    return game?.gameOptions.escapeVelocity;
  }

  it('keeps valid escape velocity options', async () => {
    const options = {
      thresholdMinutes: 35,
      bonusSectionsPerAction: 2,
      penaltyPeriodMinutes: 3,
      penaltyVPPerPeriod: 1,
    };
    expect(await createdEscapeVelocity(options)).deep.eq(options);
  });

  it('replaces invalid escape velocity options with defaults', async () => {
    expect(await createdEscapeVelocity({
      thresholdMinutes: '35',
      bonusSectionsPerAction: 'x',
      penaltyPeriodMinutes: '',
      penaltyVPPerPeriod: 1,
    })).deep.eq({
      thresholdMinutes: 35,
      bonusSectionsPerAction: 2,
      penaltyPeriodMinutes: 2,
      penaltyVPPerPeriod: 1,
    });
  });

  it('rejects negative escape velocity options', async () => {
    await postConfig({
      ...newGameConfigForTest(),
      escapeVelocity: {
        thresholdMinutes: -5,
        bonusSectionsPerAction: 2,
        penaltyPeriodMinutes: 2,
        penaltyVPPerPeriod: 1,
      },
    });
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('Escape Velocity values cannot be negative');
  });

  // Issues one create-game POST against `handler`, using fresh request/response objects,
  // reusing `scaffolding.ctx` (and therefore its ip and clock) across calls.
  function postGame(handler: ApiCreateGame, request: MockRequest, response: MockResponse, config: object = newGameConfigForTest()) {
    request.method = 'POST';
    const post = handler.processRequest(request, response, scaffolding.ctx);
    const emit = Promise.resolve().then(() => {
      request.emitString(JSON.stringify(config));
      request.emitter.emit('end');
    });
    return Promise.all([emit, post]);
  }

  it('a quota handler does not block while under its limit', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 1, perMs: 120_000}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);
  });

  it('a quota handler blocks once its limit is exceeded', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 1, perMs: 120_000}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);

    const req2 = new MockRequest();
    const res2 = new MockResponse();
    await postGame(apiCreateGame, req2, res2);
    expect(res2.statusCode).eq(statusCode.tooManyRequests);
    expect(res2.content).eq('Quota exceeded');
  });

  it('a rejected game does not count against the quota', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 1, perMs: 120_000}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1, {...newGameConfigForTest(), boards: []});
    expect(res1.statusCode).eq(statusCode.badRequest);

    const req2 = new MockRequest();
    const res2 = new MockResponse();
    await postGame(apiCreateGame, req2, res2);
    expect(res2.statusCode).eq(statusCode.ok);
  });

  it('two quota handlers do not block while both are under their limits', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}, {limit: 99999, perMs: 1}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);
  });

  it('two quota handlers block when the first exceeds its limit and the second does not', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 1, perMs: 120_000}, {limit: 99999, perMs: 1}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);

    const req2 = new MockRequest();
    const res2 = new MockResponse();
    await postGame(apiCreateGame, req2, res2);
    expect(res2.statusCode).eq(statusCode.tooManyRequests);
    expect(res2.content).eq('Quota exceeded');
  });

  it('two quota handlers block when the first does not exceed its limit but the second does', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 99999, perMs: 1}, {limit: 1, perMs: 120_000}]);

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);

    const req2 = new MockRequest();
    const res2 = new MockResponse();
    await postGame(apiCreateGame, req2, res2);
    expect(res2.statusCode).eq(statusCode.tooManyRequests);
    expect(res2.content).eq('Quota exceeded');
  });

  // Pre-'boards' create-game payload: a single 'board' value and no 'boards' array.
  function legacyGameConfig(board: unknown): NewGameConfig {
    const config = {...newGameConfigForTest()} as unknown as Record<string, unknown>;
    delete config.boards;
    config.board = board;
    return config as unknown as NewGameConfig;
  }

  it('normalizes a legacy single-board request into boards', async () => {
    await postConfig(legacyGameConfig(BoardName.HELLAS));
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.boardName).eq(BoardName.HELLAS);
    expect(game!.gameOptions.boardSelection).deep.eq([BoardName.HELLAS]);
  });

  it('expands a legacy random-official board request', async () => {
    await postConfig(legacyGameConfig(RandomBoardOption.OFFICIAL));
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(boardOptions(RandomBoardOption.OFFICIAL)).include(game!.gameOptions.boardName);
  });

  it('rejects a legacy request naming an unknown board', async () => {
    await postConfig(legacyGameConfig('not a board'));
    expect(res.statusCode).eq(statusCode.badRequest);
  });

  it('elapsed time restores a blocked quota', async () => {
    const apiCreateGame = new ApiCreateGame([{limit: 1, perMs: 120_000}]);
    const clock = scaffolding.ctx.clock as FakeClock;

    const req1 = new MockRequest();
    const res1 = new MockResponse();
    await postGame(apiCreateGame, req1, res1);
    expect(res1.statusCode).not.eq(statusCode.tooManyRequests);

    const req2 = new MockRequest();
    const res2 = new MockResponse();
    await postGame(apiCreateGame, req2, res2);
    expect(res2.statusCode).eq(statusCode.tooManyRequests);

    clock.millis += 120_001;

    const req3 = new MockRequest();
    const res3 = new MockResponse();
    await postGame(apiCreateGame, req3, res3);
    expect(res3.statusCode).not.eq(statusCode.tooManyRequests);
  });

  it('creates a MarsBot game', async () => {
    await postConfig({...newGameConfigForTest(), automa: {enabled: true}});

    const game = await createdGame();
    expect(game.marsBot).is.not.undefined;
  });

  for (const run of [
    {automa: false, expected: statusCode.ok},
    {automa: true, expected: statusCode.badRequest},
  ] as const) {
    it('leaves Mons Insurance out of the custom corporations it counts in a MarsBot game, ' + JSON.stringify(run), async () => {
      await postConfig({
        ...newGameConfigForTest(),
        automa: {enabled: run.automa},
        customCorporationsList: [CardName.MONS_INSURANCE],
        startingCorporations: 1,
      });

      expect(res.statusCode).eq(run.expected);
    });
  }

  it('rejects MarsBot with more than one player', async () => {
    await postConfig({...twoPlayerConfig(), automa: {enabled: true}});

    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('MarsBot plays against one player only');
  });

  it('ignores an automa that is not a boolean', async () => {
    await postConfig({...twoPlayerConfig(), automa: {enabled: 'yes'}});

    const game = await createdGame();
    expect(game.gameOptions.automa.enabled).is.false;
    expect(game.marsBotPlayer).is.undefined;
  });

  it('rejects what MarsBot cannot play', async () => {
    await postConfig({...newGameConfigForTest(), boards: [BoardName.HELLAS], draftVariant: true, automa: {enabled: true}});

    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('MarsBot cannot play with: Hellas, Draft variant');
  });

  it('rejects an empty board list', async () => {
    await postConfig({...newGameConfigForTest(), boards: []});
    expect(res.statusCode).eq(statusCode.badRequest);
    expect(res.content).contains('Must select at least one board');
  });

  it('login required, refuses a creator who is not logged in', async () => {
    scaffolding.ctx.requireLoginEnabled = true;
    await postConfig({...newGameConfigForTest(), experiment: {auth: true}});
    expect(res.statusCode).eq(statusCode.forbidden);
  });

  it('login required, creates the game for a logged-in creator', async () => {
    scaffolding.ctx.requireLoginEnabled = true;
    scaffolding.ctx.user = {id: 'discord:111', provider: 'discord', name: 'alice'};
    await postConfig({...newGameConfigForTest(), experiment: {auth: true}});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.experiment).deep.eq({auth: true});
    expect(game!.players[0].owner).is.undefined;
  });

  it('login required, turned off for the server, creates a normal game', async () => {
    await postConfig({...newGameConfigForTest(), experiment: {auth: true}});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.experiment).is.undefined;
  });

  it('login required, ignores player names and handicaps', async () => {
    scaffolding.ctx.requireLoginEnabled = true;
    scaffolding.ctx.user = {id: 'discord:111', provider: 'discord', name: 'alice'};
    const config = newGameConfigForTest();
    config.players[0].handicap = 5;
    await postConfig({...config, experiment: {auth: true}});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.players[0].name).eq('Blue');
    expect(game!.players[0].handicap).eq(0);
  });

  it('login required, ignores explicit player Discord IDs and leaves seats unclaimed', async () => {
    scaffolding.ctx.requireLoginEnabled = true;
    scaffolding.ctx.user = {id: 'discord:111', provider: 'discord', name: 'alice'};
    const config = newGameConfigForTest();
    config.players[0].discordId = '123456789012345678';
    await postConfig({...config, experiment: {auth: true}});
    expect(res.statusCode).eq(statusCode.ok);
    const model = JSON.parse(res.content) as SimpleGameModel;
    const game = await scaffolding.ctx.gameLoader.getGame(model.id);
    expect(game!.gameOptions.experiment?.auth).is.true;
    expect(game!.gameOptions.requiresDiscordLogin).is.false;
    expect(game!.players[0].user).is.undefined;
  });
});

describe('ApiCreateGame creation log masking', () => {
  it('masks IPv4, IPv6-mapped and unknown addresses', () => {
    expect(maskIpForLog('58.136.12.34')).to.eq('58.136.x.x');
    expect(maskIpForLog('::ffff:109.252.1.2')).to.eq('109.252.x.x');
    expect(maskIpForLog('2001:db8:1:2:3:4:5:6')).to.eq('2001:db8:1:2:xxxx');
    expect(maskIpForLog('')).to.eq('unknown');
  });

  it('truncates the user agent and drops quotes', () => {
    expect(maskUaForLog('Mozilla/5.0 "x" ' + 'y'.repeat(200))).to.have.length(120);
    expect(maskUaForLog(undefined)).to.eq('none');
  });
});
