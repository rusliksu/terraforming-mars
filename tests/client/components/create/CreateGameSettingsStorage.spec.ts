import {expect} from 'chai';
import {CreateGameSettingsStorage} from '@/client/components/create/CreateGameSettingsStorage';
import {FakeLocalStorage} from '../FakeLocalStorage';
import {BoardName} from '@/common/boards/BoardName';
import {RandomBoardOption} from '@/common/boards/RandomBoardOption';
import {JSONProcessor} from '@/client/components/create/JSONProcessor';
import {defaultCreateGameModel} from '@/client/components/create/defaultCreateGameModel';
import {JSONObject} from '@/common/Types';

const PLAYER = {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: true};

describe('CreateGameSettingsStorage', () => {
  let localStorage: FakeLocalStorage;
  let storage: CreateGameSettingsStorage;

  beforeEach(() => {
    localStorage = new FakeLocalStorage();
    storage = new CreateGameSettingsStorage(localStorage);
  });

  it('saves and reloads game settings', () => {
    const config = {
      players: [PLAYER],
      board: BoardName.HELLAS,
      solarPhaseOption: true,
      clonedGamedId: 'g123',
    };

    storage.saveSettings(config);

    expect(storage.loadSettings()).deep.eq({
      players: [{...PLAYER, isBot: false}],
      board: BoardName.HELLAS,
      solarPhaseOption: true,
      turnBasedGame: false,
      botGame: false,
    });
  });

  it('keeps game modes and bot seats but strips contacts and the cloned game', () => {
    storage.saveSettings({
      turnBasedGame: true,
      botGame: true,
      clonedGamedId: 'g123',
      players: [
        {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: false, isBot: true, telegramID: '111', discordId: '222'},
      ],
    });

    const settings = storage.loadSettings()!;
    const players = settings.players as Array<Record<string, unknown>>;

    expect(settings.turnBasedGame).eq(true);
    expect(settings.botGame).eq(true);
    expect(settings).not.to.have.property('clonedGamedId');
    expect(players[0]).not.to.have.property('telegramID');
    expect(players[0]).not.to.have.property('discordId');
    expect(players[0].isBot).eq(true);
    expect(localStorage.getItem('tm_last_settings')).not.to.contain('discordId');
    expect(localStorage.getItem('tm_last_settings')).not.to.contain('telegramID');
  });

  it('migrates old settings that already contain transient custom fields', () => {
    localStorage.setItem('tm_last_settings', JSON.stringify({
      clonedGameId: 'g123',
      players: [
        {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: false, isBot: false, telegramID: '111'},
      ],
    }));

    const settings = storage.loadSettings()!;
    const players = settings.players as Array<Record<string, unknown>>;
    const migrated = JSON.parse(localStorage.getItem('tm_last_settings') ?? '{}');

    expect(settings).not.to.have.property('clonedGameId');
    expect(players[0]).not.to.have.property('telegramID');
    expect(migrated).not.to.have.property('clonedGameId');
    expect(migrated.players[0]).not.to.have.property('telegramID');
  });

  it('ignores invalid saved data', () => {
    const warnings: Array<Array<unknown>> = [];
    const originalWarn = console.warn;
    console.warn = (...args) => {
      warnings.push(args);
    };
    localStorage.setItem('tm_last_settings', '{bad json');

    try {
      expect(storage.loadSettings()).eq(undefined);
    } finally {
      console.warn = originalWarn;
    }
    expect(warnings[0][0]).eq('Unable to load create game settings:');
  });

  it('clears saved settings', () => {
    storage.saveSettings({
      players: [PLAYER],
      board: BoardName.HELLAS,
      solarPhaseOption: true,
    });

    storage.clearSettings();

    expect(storage.loadSettings()).eq(undefined);
  });

  it('loads old fashioned settings correctly', () => {
    storage.saveSettings({
      players: [PLAYER],
      board: RandomBoardOption.OFFICIAL,
      solarPhaseOption: true,
    });

    const model = defaultCreateGameModel();
    const processor = new JSONProcessor(model);
    processor.applyJSON(storage.loadSettings()!);

    expect(processor.warnings).is.empty;
    expect(model.boards).deep.eq([
      BoardName.THARSIS,
      BoardName.HELLAS,
      BoardName.ELYSIUM,
      BoardName.UTOPIA_PLANITIA,
      BoardName.VASTITAS_BOREALIS,
      BoardName.TERRA_CIMMERIA,
    ]);
  });

  it('loads old fashioned settings correctly - b', () => {
    storage.saveSettings({
      players: [PLAYER],
      board: BoardName.TERRA_CIMMERIA_FAN,
      solarPhaseOption: true,
    });

    const model = defaultCreateGameModel();
    const processor = new JSONProcessor(model);
    processor.applyJSON(storage.loadSettings()!);

    expect(processor.warnings).is.empty;
    expect(model.boards).deep.eq([BoardName.TERRA_CIMMERIA_FAN]);
  });

  for (const run of [
    {saved: {boards: ['tharsis', 't. cimmeria', BoardName.HELLAS]}, expected: [BoardName.THARSIS, BoardName.TERRA_CIMMERIA_FAN, BoardName.HELLAS]},
    {saved: {board: 'elysium'}, expected: [BoardName.ELYSIUM]},
  ]) {
    it('loads renamed boards without a warning: ' + JSON.stringify(run), () => {
      storage.saveSettings({players: [PLAYER], solarPhaseOption: true, ...run.saved} as JSONObject);

      const model = defaultCreateGameModel();
      const processor = new JSONProcessor(model);
      processor.applyJSON(storage.loadSettings()!);

      expect(processor.warnings).is.empty;
      expect(model.boards).deep.eq(run.expected);
    });
  }
});
