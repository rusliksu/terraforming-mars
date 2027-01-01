import {expect} from 'chai';
import {JSONProcessor} from '@/client/components/create/JSONProcessor';
import {defaultCreateGameModel} from '@/client/components/create/defaultCreateGameModel';
import {BoardName} from '@/common/boards/BoardName';
import {RandomBoardOption} from '@/common/boards/RandomBoardOption';
import {boardOptions} from '@/common/boards/randomBoardOptions';
import {JSONObject} from '@/common/Types';
import {CreateGameModel} from '@/client/components/create/CreateGameModel';
import {CardName} from '@/common/cards/CardName';
import {DEFAULT_EXPANSIONS} from '@/common/cards/GameModule';
import {ANTISTRESS_NAME, CATHARSIS_NAME, EMERALD_RAV_NAME, GAMBIT_GIRL_NAME, GENUINE_GOLD_NAME, GYDRO_NAME, PAVEL_TURQUOISE_NAME, TOMA_NAME} from '@/common/Color';

type Case = {
  description: string,
  input: JSONObject,
  expected: CreateGameModel,
  expectedWarnings?: Array<string>,
}

const TEMPLATE_INPUT = {
  players: [
    {
      name: 'You',
      color: 'red',
      beginner: false,
      handicap: 0,
      first: false,
    },
  ],
  expansions: {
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
    sillyfication: false,
    betterMars: false,
    rebalanced: false,
    customCards: false,
    conglomerates: false,
    corporateBetterments: false,
    idesOfMars: false,
    robAntilles: false,
    moreParties: false,
    venusPhase2: false,
    industries: false,
    highOrbit: false,
    solaris: false,
    assembler: false,
    extras: false,
  },
  draftVariant: true,
  showOtherPlayersVP: false,
  showVP: 'yours',
  customCorporationsList: [],
  customColoniesList: [],
  customPreludes: [],
  bannedCards: [],
  includedCards: [],
  board: BoardName.THARSIS,
  seed: 0.40189423667985547,
  solarPhaseOption: false,
  aresExtremeVariant: false,
  politicalAgendasExtension: 'Standard',
  undoOption: false,
  undoStepOption: false,
  showTimers: true,
  fastModeOption: false,
  removeNegativeGlobalEventsOption: false,
  includeFanMA: false,
  modularMA: false,
  noEloGame: false,
  privateHands: true,
  requiresDiscordLogin: false,
  turnBasedGame: false,
  botGame: false,
  startingCorporations: 2,
  soloTR: false,
  initialDraft: false,
  initialDraftOneWay: false,
  preludeDraftVariant: false,
  ceosDraftVariant: false,
  randomMA: 'No randomization',
  shuffleMapOption: false,
  randomFirstPlayer: true,
  requiresVenusTrackCompletion: false,
  requiresMoonTrackCompletion: false,
  moonStandardProjectVariant: false,
  moonStandardProjectVariant1: false,
  altVenusBoard: false,
  escapeVelocityMode: false,
  escapeVelocityBonusSeconds: 2,
  twoCorpsVariant: false,
  customCeos: [],
  startingCeos: 3,
  startingPreludes: 4,
};

const TEMPLATE_EXPECTED: CreateGameModel = {
  goals: {type: 'board', random: {pool: 'maps', randomness: 'limited'}, selected: {milestones: [], awards: []}},
  epicOptions: undefined,
  customBoardCode: undefined,
  customMoonBoardCode: undefined,
  customVenusSurfaceBoardCode: undefined,
  firstIndex: 1,
  playersCount: 1,
  players: [
    {name: 'You', color: 'red', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false},
    {name: '', color: 'green', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 1},
    {name: '', color: 'yellow', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 0},
    {name: '', color: 'blue', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 1},
    {name: '', color: 'black', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 0},
    {name: '', color: 'purple', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 1},
    {name: '', color: 'orange', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 0},
    {name: '', color: 'pink', beginner: false, handicap: 0, preludeHandicap: 2, first: false, isBot: false, telegramID: '', team: 1},
  ],
  expansions: {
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
    sillyfication: false,
    betterMars: false,
    rebalanced: false,
    customCards: false,
    conglomerates: false,
    corporateBetterments: false,
    idesOfMars: false,
    robAntilles: false,
    moreParties: false,
    venusPhase2: false,
    industries: false,
    highOrbit: false,
    solaris: false,
    assembler: false,
    extras: false,
  },
  draftVariant: true,
  initialDraft: false,
  initialDraftOneWay: false,
  randomFirstPlayer: true,
  showOtherPlayersVP: false,
  showVP: 'yours',
  showColoniesList: false,
  showCorporationList: false,
  showPreludesList: false,
  showBannedCards: false,
  showCeosList: false,
  clonedGameId: undefined,
  showIncludedCards: false,
  customColonies: [],
  customCorporations: [],
  customPreludes: [],
  bannedCards: [],
  bannedColonies: [],
  includedCards: [],
  boards: [BoardName.THARSIS],
  seed: 0.40189423667985547,
  seededGame: false,
  solarPhaseOption: false,
  shuffleMapOption: false,
  aresExtremeVariant: false,
  politicalAgendasExtension: 'Standard',
  undoOption: false,
  undoStepOption: false,
  showTimers: true,
  fastModeOption: false,
  removeNegativeGlobalEventsOption: false,
  startingCorporations: 2,
  noEloGame: false,
  privateHands: true,
  requiresDiscordLogin: false,
  turnBasedGame: false,
  botGame: false,
  soloTR: false,
  allOfficialExpansions: false,
  requiresVenusTrackCompletion: false,
  requiresMoonTrackCompletion: false,
  moonStandardProjectVariant: false,
  moonStandardProjectVariant1: false,
  altVenusBoard: false,
  escapeVelocityMode: false,
  escapeVelocityThreshold: 30,
  escapeVelocityBonusSeconds: 2,
  escapeVelocityPeriod: 2,
  escapeVelocityPenalty: 1,
  experiment: {},
  twoCorpsVariant: false,
  customCeos: [],
  startingCeos: 3,
  startingPreludes: 4,
  preludeDraftVariant: false,
  ceosDraftVariant: false,
  automa: false,
};

const cases: Array<Case> = [
  {
    description: 'sanity',
    input: TEMPLATE_INPUT,
    expected: TEMPLATE_EXPECTED,
  },
  {
    description: 'outdated custom corporation list',
    input: {
      ...TEMPLATE_INPUT,
      customCorporationsList: [CardName.ECOLINE],
    }, expected: {
      ...TEMPLATE_EXPECTED,
      customCorporations: [CardName.ECOLINE],
    },
  },
  {
    description: 'warns on unrecognized card names in custom lists',
    input: {
      ...TEMPLATE_INPUT,
      // 'Thorgate' and 'EcoLine' are old names; CardName.ECOLINE is canonical and should not warn
      customCorporationsList: ['Thorgate', 'EcoLine', CardName.ECOLINE],
      customPreludes: ['Bad Prelude Name'],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      customCorporations: ['Thorgate', 'EcoLine', CardName.ECOLINE] as Array<CardName>,
      customPreludes: ['Bad Prelude Name'] as unknown as Array<CardName>,
    },
    expectedWarnings: [
      "Old card name 'Thorgate' in customCorporations; use 'ThorGate'",
      "Old card name 'EcoLine' in customCorporations; use 'Ecoline'",
      "Unknown card name 'Bad Prelude Name' in customPreludes",
    ],
  },
  {
    description: 'new escape velocity values',
    input: {
      ...TEMPLATE_INPUT,
      escapeVelocity: {
        thresholdMinutes: '35',
        bonusSectionsPerAction: 2,
        penaltyPeriodMinutes: 2,
        penaltyVPPerPeriod: 1,
      },
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      escapeVelocityBonusSeconds: 2,
      escapeVelocityMode: true,
      escapeVelocityPenalty: 1,
      escapeVelocityPeriod: 2,
      escapeVelocityThreshold: 35,
    },
  },
  {
    description: 'keeps custom async and bot modes off when applying JSON',
    input: {
      ...TEMPLATE_INPUT,
      turnBasedGame: true,
      botGame: true,
      players: [{
        name: 'You',
        color: 'red',
        beginner: false,
        handicap: 0,
        first: false,
        isBot: true,
        telegramID: '123456789',
      }],
    },
    expected: TEMPLATE_EXPECTED,
  },
  {
    description: 'invalid escape velocity values use defaults',
    input: {
      ...TEMPLATE_INPUT,
      escapeVelocity: {
        thresholdMinutes: '35',
        penaltyPeriodMinutes: '',
        penaltyVPPerPeriod: 3,
      },
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      escapeVelocityBonusSeconds: 2,
      escapeVelocityMode: true,
      escapeVelocityPenalty: 3,
      escapeVelocityPeriod: 2,
      escapeVelocityThreshold: 35,
    },
  },
  {
    description: 'empty boards loads as Tharsis',
    input: {
      ...TEMPLATE_INPUT,
      boards: [],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      boards: [BoardName.THARSIS],
    },
  },
  {
    description: 'a legacy random option inside boards expands to the boards it stands for',
    input: {
      ...TEMPLATE_INPUT,
      boards: [RandomBoardOption.ALL],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      boards: boardOptions(RandomBoardOption.ALL),
    },
  },
  {
    description: 'legacy random and concrete boards merge without duplicates',
    input: {
      ...TEMPLATE_INPUT,
      boards: [RandomBoardOption.OFFICIAL, BoardName.THARSIS, BoardName.HOLLANDIA],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      boards: [...boardOptions(RandomBoardOption.OFFICIAL), BoardName.HOLLANDIA],
    },
  },
  {
    description: 'renamed boards load under their current names',
    input: {
      ...TEMPLATE_INPUT,
      boards: ['vastitas borealis nova', 't. cimmeria', 'tharsis'],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      boards: [BoardName.VASTITAS_BOREALIS, BoardName.TERRA_CIMMERIA_FAN, BoardName.THARSIS],
    },
    expectedWarnings: [
      "Old board name 'vastitas borealis nova' in boards; use 'Vastitas Borealis'",
      "Old board name 't. cimmeria' in boards; use 'Terra Cimmeria Fan'",
      "Old board name 'tharsis' in boards; use 'Tharsis'",
    ],
  },
  {
    description: 'warns on unknown board names',
    input: {
      ...TEMPLATE_INPUT,
      boards: ['Mystery Board', BoardName.HELLAS],
    },
    expected: {
      ...TEMPLATE_EXPECTED,
      boards: [BoardName.HELLAS],
    },
    expectedWarnings: [
      "Unknown board name 'Mystery Board' in boards",
    ],
  },
];


describe('JSONProcessor', () => {
  it('fills a partial expansion map and disables absent Rebalanced in a previously enabled form', () => {
    const model = defaultCreateGameModel();
    model.expansions.rebalanced = true;
    model.expansions.colonies = true;
    new JSONProcessor(model).applyJSON({
      players: [{name: 'Template player', color: 'red', beginner: false, handicap: 0, first: false}],
      solarPhaseOption: false,
      expansions: {prelude: true},
    });
    expect(model.expansions).deep.eq({...DEFAULT_EXPANSIONS, prelude: true});
    expect(model.expansions.rebalanced).is.false;
  });

  it('preserves explicit legacy flags with nested Rebalanced taking precedence', () => {
    for (const [fields, expected] of [
      [{rebalancedExpansion: true}, true],
      [{rebalancedExpansion: false}, false],
      [{rebalancedExpansion: true, expansions: {rebalanced: false}}, false],
      [{rebalancedExpansion: false, expansions: {rebalanced: true}}, true],
      [{}, false],
    ] as const) {
      const model = defaultCreateGameModel();
      model.expansions.rebalanced = true;
      new JSONProcessor(model).applyJSON({
        players: [{name: 'Template player', color: 'red', beginner: false, handicap: 0, first: false}],
        solarPhaseOption: false,
        colonies: true,
        ...fields,
      });
      expect(model.expansions.rebalanced).eq(expected);
      expect(model.expansions.colonies).is.true;
    }
  });

  for (const testCase of cases) {
    it(testCase.description, () => {
      const model = defaultCreateGameModel();
      const processor = new JSONProcessor(model);
      processor.applyJSON(testCase.input);

      expect(processor.warnings).deep.eq(testCase.expectedWarnings ?? []);
      expect(model).deep.eq(testCase.expected);
    });
  }

  it('forces GenuineGold for gold players from JSON', () => {
    const model = defaultCreateGameModel();
    const processor = new JSONProcessor(model);
    processor.applyJSON({
      ...TEMPLATE_INPUT,
      players: [{
        name: 'Ilya',
        color: 'gold',
        beginner: false,
        handicap: 0,
        first: false,
      }],
    });

    expect(model.playersCount).to.eq(1);
    expect(model.players[0].color).to.eq('gold');
    expect(model.players[0].name).to.eq(GENUINE_GOLD_NAME);
  });

  it('forces reserved persona names from JSON', () => {
    for (const testCase of [
      {color: 'emerald', inputName: 'Rav', expectedName: EMERALD_RAV_NAME},
      {color: 'ginger', inputName: 'Catharsis', expectedName: CATHARSIS_NAME},
      {color: 'pearl', inputName: 'Ruslan', expectedName: GYDRO_NAME},
      {color: 'hydro', inputName: 'Ruslan', expectedName: GYDRO_NAME},
      {color: 'hydro', inputName: 'Sonya', expectedName: TOMA_NAME},
      {color: 'antistress', inputName: 'Anatoly', expectedName: ANTISTRESS_NAME},
      {color: 'gambit', inputName: 'Olesya', expectedName: GAMBIT_GIRL_NAME},
      {color: 'turquoise', inputName: 'Pavel', expectedName: PAVEL_TURQUOISE_NAME},
      {color: 'saturn', inputName: 'Sonya', expectedName: TOMA_NAME},
      {color: 'saturnrings', inputName: 'Sonya', expectedName: TOMA_NAME},
      {color: 'titan', inputName: 'Sonya', expectedName: TOMA_NAME},
      {color: 'saturnstorm', inputName: 'Sonya', expectedName: TOMA_NAME},
      {color: 'catseye', inputName: 'Sonya', expectedName: TOMA_NAME},
    ]) {
      const model = defaultCreateGameModel();
      const processor = new JSONProcessor(model);
      processor.applyJSON({
        ...TEMPLATE_INPUT,
        players: [{
          name: testCase.inputName,
          color: testCase.color,
          beginner: false,
          handicap: 0,
          first: false,
        }],
      });

      expect(model.playersCount).to.eq(1);
      expect(model.players[0].color).to.eq(testCase.color);
      expect(model.players[0].name).to.eq(testCase.expectedName);
    }
  });

  for (const run of [
    {automa: {enabled: true}, expected: true},
    {automa: {enabled: false}, expected: false},
    {automa: undefined, expected: false},
  ] as const) {
    it('loads whether MarsBot plays ' + JSON.stringify(run), () => {
      const model = {...defaultCreateGameModel(), automa: true};
      const processor = new JSONProcessor(model);
      processor.applyJSON({...TEMPLATE_INPUT, ...(run.automa && {automa: run.automa})});

      expect(processor.warnings).is.empty;
      expect(model.automa).eq(run.expected);
    });
  }
});
