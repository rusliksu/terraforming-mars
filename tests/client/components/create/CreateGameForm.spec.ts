import {flushPromises, mount, shallowMount} from '@vue/test-utils';
import {globalConfig} from '../getLocalVue';
import {expect} from 'chai';
import CreateGameForm from '@/client/components/create/CreateGameForm.vue';
import GoalPopup from '@/client/components/create/goals/GoalPopup.vue';
import BoardSelector from '@/client/components/create/BoardSelector.vue';
import {CreateGameSettingsStorage} from '@/client/components/create/CreateGameSettingsStorage';
import {LEGACY_EPIC_OVAL_CODE} from '@/client/components/create/epicOvalBoard';
import {defaultCreateGameModel} from '@/client/components/create/defaultCreateGameModel';
import {decodeSettingsHash, encodeSettingsHash} from '@/client/components/create/settingsLink';
import {sharedEloState} from '@/client/utils/elo';
import {ColonyName} from '@/common/colonies/ColonyName';
import {CardName} from '@/common/cards/CardName';
import {
  DEFAULT_PLAYER_COLORS,
} from '@/common/Color';
import {BoardName} from '@/common/boards/BoardName';
import {RandomBoardOption} from '@/common/boards/RandomBoardOption';
import {boardOptions} from '@/common/boards/randomBoardOptions';
import {DEFAULT_EXPANSIONS} from '@/common/cards/GameModule';
import {JSONObject} from '@/common/Types';
import {NewGameConfig} from '@/common/game/NewGameConfig';
import {CreateGameModel} from '@/client/components/create/CreateGameModel';
import {ValidationErrors} from '@/common/game/validateNewGameConfig';
import {RandomMAOptionType} from '@/common/ma/RandomMAOptionType';

function createGameSettings(overrides: JSONObject = {}): JSONObject {
  return {
    players: [
      {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: false},
      {name: 'Bob', color: 'blue', beginner: false, handicap: 0, first: true},
    ],
    expansions: DEFAULT_EXPANSIONS,
    boards: [BoardName.HELLAS],
    draftVariant: false,
    solarPhaseOption: true,
    ...overrides,
  };
}

/*
 * Returns `count` distinct card names of any type.
 *
 * Suitable only for checks that count a list's cards.
 */
function cardNames(count: number): Array<CardName> {
  return Object.values(CardName).slice(0, count);
}

/*
 * Serializes a two-player game after adjusting the form.
 */
async function serializeTwoPlayerGameSettings(setup: (model: CreateGameModel) => void): Promise<{config: NewGameConfig | undefined, alerts: Array<string>}> {
  const originalAlert = global.alert;
  const originalConfirm = global.confirm;
  const alerts: Array<string> = [];
  global.alert = ((message: string) => alerts.push(message)) as typeof alert;
  global.confirm = (() => true) as typeof confirm;

  try {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const model = wrapper.vm as unknown as CreateGameModel;
    model.playersCount = 2;
    setup(model);
    const serialized = await (wrapper.vm as any).serializeSettings();
    const config = serialized === undefined ? undefined : JSON.parse(serialized) as NewGameConfig;
    return {config, alerts};
  } finally {
    global.alert = originalAlert;
    global.confirm = originalConfirm;
  }
}

function validateTwoPlayerGame(setup: (model: CreateGameModel) => void): ValidationErrors {
  const wrapper = shallowMount(CreateGameForm, {
    ...globalConfig,
  });
  const model = wrapper.vm as unknown as CreateGameModel;
  model.playersCount = 2;
  setup(model);
  return (wrapper.vm as any).validationErrors;
}

describe('CreateGameForm', () => {
  let originalFetch: typeof fetch;
  let originalUrl: string;
  let originalMatchMedia: typeof window.matchMedia;
  let originalFocus: typeof window.HTMLInputElement.prototype.focus;

  beforeEach(() => {
    originalFetch = global.fetch;
    originalUrl = window.location.href;
    originalMatchMedia = window.matchMedia;
    originalFocus = window.HTMLInputElement.prototype.focus;
    global.localStorage = window.localStorage;
    window.localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.history.replaceState({}, '', originalUrl);
    window.matchMedia = originalMatchMedia;
    window.HTMLInputElement.prototype.focus = originalFocus;
    window.localStorage.clear();
    sharedEloState.loaded = false;
    sharedEloState.failed = false;
    sharedEloState.players = {};
    sharedEloState.games = [];
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    expect(wrapper.exists()).to.be.true;
    const text = wrapper.text();
    expect(text).to.contain('Knightbyte server settings');
    expect(text.indexOf('Knightbyte server settings')).to.be.lessThan(text.indexOf('Training game (no ELO)'));
    expect(text.indexOf('Training game (no ELO)')).to.be.lessThan(text.indexOf('Async game (Telegram)'));
    expect(text.indexOf('Async game (Telegram)')).to.be.lessThan(text.indexOf('Bot players'));
    expect(text.indexOf('Bot players')).to.be.lessThan(text.indexOf('Filter'));
    expect(wrapper.text()).not.to.contain('/start');
  });

  it('lets players opt out of Dutch Open under Promo and clears Extras with its parent', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    const promo = wrapper.get('#promo-checkbox');
    const extras = '[aria-labelledby="promo-label"] #extras-checkbox';
    expect(wrapper.find(extras).exists()).is.false;
    await promo.setValue(true);
    expect(vm.getSelectableCustomCorporations()).to.include(CardName.POLDERTECH_DUTCH);
    await wrapper.get(extras).setValue(false);
    expect(vm.newGameConfig.expansions.promo).is.true;
    expect(vm.getSelectableCustomCorporations()).not.to.include(CardName.POLDERTECH_DUTCH);
    await wrapper.get(extras).setValue(true);
    await promo.setValue(false);
    expect(wrapper.find(extras).exists()).is.false;
    expect(vm.newGameConfig.expansions.extras).is.false;
  });

  it('restores Promo with Extras explicitly disabled', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    wrapper.vm.applySettings(createGameSettings({expansions: {...DEFAULT_EXPANSIONS, promo: true, extras: false}}));
    await wrapper.vm.$nextTick();
    expect(wrapper.get<HTMLInputElement>('#extras-checkbox').element.checked).is.false;
  });

  it('sends the selected player as first player', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const model = wrapper.vm as any;
    model.playersCount = 3;
    model.randomFirstPlayer = false;
    model.firstIndex = 2;

    const config = JSON.parse(await model.serializeSettings());

    expect(config.players.map((player: {first: boolean}) => player.first)).deep.eq([false, true, false]);
  });

  it('links each fan expansion checkbox to its own rules page on this fork\'s own wiki', async () => {
    // None of these are part of the upstream project, so unlike the official expansions'
    // (whose info icons link to the shared upstream wiki), their links must point at this
    // fork's own wiki instead.
    const wrapper = mount(CreateGameForm, {...globalConfig});
    await wrapper.get('#pathfinders-checkbox').setValue(true);
    const expected: Record<string, string> = {
      'conglomerates-checkbox': 'Conglomerates',
      'sillyfication-checkbox': 'Sillyfication',
      'betterMars-checkbox': 'BetterMars',
    };
    for (const [id, page] of Object.entries(expected)) {
      const link = wrapper.find(`#${id}`).element.nextElementSibling!.querySelector('a');
      expect(link?.getAttribute('href')).to.eq(`https://github.com/JessyIsCute/terraforming-mars/wiki/${page}`);
    }
  });

  it('switches EPIC planetary tracks independently from the Pathfinders deck', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({expansions: {...DEFAULT_EXPANSIONS, pathfinders: false}}));
    await flushPromises();
    const tracks = wrapper.get<HTMLInputElement>('#epic-planetaryTracks');
    expect(tracks.element.checked).is.false;
    await tracks.setValue(true);
    expect(vm.expansions.pathfinders).is.false;
    expect(decodeSettingsHash(encodeSettingsHash(vm))?.epicOptions).deep.eq({planetaryTracks: true});
    await wrapper.get('#pathfinders-checkbox').setValue(true);
    await tracks.setValue(false);
    expect(vm.epicOptions?.planetaryTracks).is.false;
    expect(vm.expansions.pathfinders).is.true;
  });

  it('enables chairman rewards independently of 6 + 6 and clears them with Turmoil', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({expansions: {...DEFAULT_EXPANSIONS, turmoil: false}}));
    await flushPromises();
    const reward = wrapper.get<HTMLInputElement>('#epic-chairmanRewards');
    expect(reward.element.checked).is.false;
    await reward.setValue(true);
    expect(vm.expansions.turmoil).is.true;
    expect(vm.politicalAgendasExtension).eq('Standard');
    expect(decodeSettingsHash(encodeSettingsHash(vm))?.epicOptions).deep.eq({chairmanRewards: true});
    await wrapper.get('#epic-parliament').setValue(true);
    await wrapper.get('#epic-parliament').setValue(false);
    expect(reward.element.checked).is.true;
    await wrapper.get('#turmoil-checkbox').setValue(false);
    expect(reward.element.checked).is.false;
    expect(vm.epicOptions?.chairmanRewards).is.false;
  });

  it('keeps the other EPIC rules when removing the oval from a legacy preset', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({boards: [BoardName.CUSTOM], customBoardCode: LEGACY_EPIC_OVAL_CODE}));
    await flushPromises();
    await wrapper.get('#epic-oval').setValue(false);
    expect(vm.boards).deep.eq([BoardName.THARSIS]);
    expect(vm.epicOptions).deep.eq({temperature: true, oxygen: true, oceans: false, oceanRequirements: true});
  });

  it('keeps EPIC map, tracks and government rules independent across a settings link', async () => {
    global.fetch = async () => new Response(JSON.stringify({success: true, requireLoginEnabled: false}));
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({expansions: {...DEFAULT_EXPANSIONS}}));
    await flushPromises();
    const boards = [...vm.boards];
    expect(wrapper.get<HTMLInputElement>('#epic-oceans').element.disabled).is.true;
    await wrapper.get('#epic-oval').setValue(true);
    expect(vm.boards).deep.eq([BoardName.CUSTOM]);
    expect(vm.epicOptions).is.undefined;
    await wrapper.get('#epic-oceans').setValue(true);
    await wrapper.get('#epic-oxygen').setValue(true);
    await wrapper.get('#epic-parliament').setValue(true);
    await wrapper.get('#epic-openingBids').setValue(false);
    const expected = {oceans: true, oxygen: true, openingBids: false};
    expect(vm.epicOptions).deep.eq(expected);
    expect(JSON.parse((await vm.serializeSettings())!).epicOptions).deep.eq(expected);
    const link = encodeSettingsHash(vm);
    await wrapper.get('#epic-oval').setValue(false);
    expect(vm.boards).deep.eq(boards);
    expect(vm.epicOptions?.oceans).is.false;
    expect(vm.epicOptions?.oxygen).is.true;
    expect(vm.politicalAgendasExtension).eq('Epic');
    vm.applySettings(decodeSettingsHash(link)!);
    await flushPromises();
    expect(vm.epicOptions).deep.eq(expected);
    expect(wrapper.get<HTMLInputElement>('#epic-openingBids').element.checked).is.false;
    await wrapper.get('#epic-parliament').setValue(false);
    expect(vm.politicalAgendasExtension).eq('Chairman');
    expect(vm.epicOvalSelected).is.true;
    expect(vm.newGameConfig.epicOptions?.oxygen).is.true;
  });

  it('round-trips an EPIC government and clears it when a required expansion is missing', async () => {
    global.fetch = async () => new Response(JSON.stringify({success: true, requireLoginEnabled: false}));
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    const expansions = {...DEFAULT_EXPANSIONS, turmoil: true, moreParties: true, moon: true};
    vm.applySettings(createGameSettings({expansions, politicalAgendasExtension: 'Epic'}));
    await flushPromises();
    expect(wrapper.get<HTMLInputElement>('#epicAgendaStyle-radio').element.checked).is.true;
    expect(JSON.parse((await vm.serializeSettings())!).politicalAgendasExtension).eq('Epic');
    await wrapper.get('#themoon-checkbox').setValue(false);
    expect(vm.expansions.moon).is.false;
    expect(vm.epicParliamentAvailable).is.false;
    expect(vm.politicalAgendasExtension).eq('Chairman');
    expect(wrapper.find('#epicAgendaStyle-radio').exists()).is.false;
    vm.applySettings(createGameSettings({expansions: {...expansions, moon: false}, politicalAgendasExtension: 'Epic'}));
    await flushPromises();
    expect(vm.newGameConfig.politicalAgendasExtension).eq('Chairman');
    vm.applySettings(createGameSettings({expansions, politicalAgendasExtension: 'Epic'}));
    await wrapper.vm.$nextTick();
    vm.playersCount = 1;
    await wrapper.vm.$nextTick();
    expect(vm.politicalAgendasExtension).eq('Chairman');
  });

  it('shows the restored goals and agendas in the form', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;

    vm.applySettings(createGameSettings({randomMA: RandomMAOptionType.UNLIMITED, includeFanMA: true}));
    vm.expansions.turmoil = true;
    vm.politicalAgendasExtension = 'Random';
    await wrapper.vm.$nextTick();

    expect(wrapper.get('label[for="maSelector-checkbox"]').text()).contains('Random, Maps + Fan maps, Full random');
    expect(vm.newGameConfig).includes({randomMA: RandomMAOptionType.UNLIMITED, includeFanMA: true});
    expect((wrapper.find('#politicalAgendas-checkbox').element as HTMLInputElement).checked).to.be.true;

    await wrapper.get('#maSelector-checkbox').setValue(true);
    const popup = wrapper.getComponent(GoalPopup);
    await popup.get('#randomGoalType-board-radio').setValue();
    await popup.get('.close-button').trigger('click');
    vm.politicalAgendasExtension = 'Standard';
    await wrapper.vm.$nextTick();

    expect(wrapper.get('label[for="maSelector-checkbox"]').text()).contains('(Board)');
    expect(vm.newGameConfig).includes({randomMA: RandomMAOptionType.NONE, includeFanMA: false});
    expect((wrapper.find('#politicalAgendas-checkbox').element as HTMLInputElement).checked).to.be.false;
  });

  it('sends manual goals on rematch and drops them for solo play', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    const customMA = {milestones: ['Terraformer', 'Mayor', 'Gardener'], awards: ['Landlord', 'Banker', 'Scientist']};
    vm.applySettings(createGameSettings({randomMA: RandomMAOptionType.MANUAL, customMA}));
    await vm.$nextTick();
    const settings = JSON.parse((await vm.serializeSettings())!);
    expect(settings.randomMA).eq(RandomMAOptionType.MANUAL);
    expect(settings.customMA).deep.eq(customMA);
    vm.playersCount = 1;
    const solo = JSON.parse((await vm.serializeSettings())!);
    expect(solo.randomMA).eq(RandomMAOptionType.NONE);
    expect(solo.customMA).eq(undefined);
  });

  it('has a custom map code field that loads a board from a pasted code', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const field = wrapper.find('#custom-map-code');
    expect(field.exists()).to.be.true;

    const {encodeCustomBoard} = await import('@/common/boards/customBoardCodec');
    const {blankCustomBoard} = await import('@/common/boards/CustomBoardDefinition');
    const code = encodeCustomBoard(blankCustomBoard(9, 'Pasted Map'));

    await field.setValue(code);
    expect((wrapper.vm as any).boards).deep.eq([BoardName.CUSTOM]);
    expect((wrapper.vm as any).customBoardCode).to.eq(code);
    expect((wrapper.vm as any).customBoardName).to.eq('Pasted Map');
    const payload = JSON.parse(await (wrapper.vm as any).serializeSettings());
    expect(payload.customBoardCode).to.eq(code);

    await field.setValue('garbage');
    expect((wrapper.vm as any).customBoardCode).to.be.undefined;
    expect((wrapper.vm as any).customBoardCodeError).to.not.eq('');
  });

  it('picks the board with the selector instead of a board list', () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    expect(wrapper.findComponent(BoardSelector).exists()).is.true;
    expect(wrapper.find('#hellas-checkbox').exists()).is.false;
  });

  it('sends every selected board, so one of them is picked at random', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 2;
    vm.boards = [BoardName.HELLAS, BoardName.ELYSIUM];
    await wrapper.vm.$nextTick();

    expect(vm.newGameConfig.boards).deep.eq([BoardName.HELLAS, BoardName.ELYSIUM]);
    const payload = JSON.parse(await vm.serializeSettings());
    expect(payload.boards).deep.eq([BoardName.HELLAS, BoardName.ELYSIUM]);
  });


  it('restores a legacy random board selection as the boards it stands for', async () => {
    new CreateGameSettingsStorage(window.localStorage).saveSettings(createGameSettings({
      boards: [RandomBoardOption.ALL],
    }));

    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    await wrapper.vm.$nextTick();

    expect((wrapper.vm as any).boards).deep.eq(boardOptions(RandomBoardOption.ALL));
  });

  it('restores the last saved game settings on load', async () => {
    new CreateGameSettingsStorage(window.localStorage).saveSettings(createGameSettings({
      expansions: {...DEFAULT_EXPANSIONS, venus: true},
    }));

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.vm.$nextTick();

    expect((wrapper.vm as any).playersCount).eq(2);
    expect((wrapper.vm as any).players[0].name).eq('Alice');
    expect((wrapper.vm as any).players[1].name).eq('Bob');
    expect((wrapper.vm as any).boards).deep.eq([BoardName.HELLAS]);
    expect((wrapper.vm as any).draftVariant).eq(false);
    expect((wrapper.vm as any).expansions.venus).eq(true);
    expect((wrapper.vm as any).solarPhaseOption).eq(true);
  });

  it('remembers edits before submission, including the board pool and the first player', async () => {
    const form = shallowMount(CreateGameForm, {...globalConfig});
    await form.vm.$nextTick();
    const model = form.vm as unknown as CreateGameModel;
    model.playersCount = 3;
    model.expansions.prelude = true;
    model.startingCorporations = 4;
    model.randomFirstPlayer = false;
    model.firstIndex = 2;
    model.boards = [BoardName.HELLAS, BoardName.ELYSIUM];
    model.shuffleMapOption = true;
    await form.vm.$nextTick();
    form.unmount();

    const reopened = shallowMount(CreateGameForm, {...globalConfig});
    await reopened.vm.$nextTick();
    const restored = reopened.vm as unknown as CreateGameModel;
    expect(restored.playersCount).eq(3);
    expect(restored.expansions.prelude).is.true;
    expect(restored.startingCorporations).eq(4);
    expect(restored.randomFirstPlayer).is.false;
    expect(restored.firstIndex).eq(2);
    expect(restored.boards).deep.eq([BoardName.HELLAS, BoardName.ELYSIUM]);
    expect(restored.shuffleMapOption).is.true;
  });

  it('remembers local async and bot choices without carrying contact IDs to the next game', async () => {
    const form = shallowMount(CreateGameForm, {...globalConfig});
    await form.vm.$nextTick();
    const model = form.vm as unknown as CreateGameModel;
    model.playersCount = 2;
    model.turnBasedGame = true;
    model.botGame = true;
    model.players[0].telegramID = '12345';
    model.players[0].discordId = '123456789012345678';
    model.players[1].isBot = true;
    await form.vm.$nextTick();
    form.unmount();

    const reopened = shallowMount(CreateGameForm, {...globalConfig});
    await reopened.vm.$nextTick();
    const restored = reopened.vm as unknown as CreateGameModel;
    expect(restored.turnBasedGame).is.true;
    expect(restored.botGame).is.true;
    expect(restored.players[1].isBot).is.true;
    expect(restored.players[0].telegramID).is.undefined;
    expect(restored.players[0].discordId).is.undefined;
  });

  it('does not replace the usual setup just by opening a board from the library', async () => {
    const storage = new CreateGameSettingsStorage(window.localStorage);
    storage.saveSettings(createGameSettings());
    window.history.replaceState({}, '', '/new-game?board=Elysium');
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    await flushPromises();
    expect((wrapper.vm as unknown as CreateGameModel).boards).deep.eq([BoardName.ELYSIUM]);
    expect(storage.loadSettings()?.boards).deep.eq([BoardName.HELLAS]);
  });

  it('previews a shared setup without overwriting local choices until the user edits it', async () => {
    const storage = new CreateGameSettingsStorage(window.localStorage);
    storage.saveSettings(createGameSettings({turnBasedGame: true, botGame: true}));
    const shared = defaultCreateGameModel();
    shared.boards = [BoardName.ELYSIUM, BoardName.THARSIS];
    window.history.replaceState({}, '', '/new-game' + encodeSettingsHash(shared));
    const form = shallowMount(CreateGameForm, {...globalConfig});
    await flushPromises();
    const model = form.vm as unknown as CreateGameModel;
    expect(model.boards).deep.eq(shared.boards);
    expect(model.turnBasedGame).is.false;
    expect(model.botGame).is.false;
    expect(storage.loadSettings()?.boards).deep.eq([BoardName.HELLAS]);

    model.showTimers = false;
    await form.vm.$nextTick();
    expect(storage.loadSettings()?.boards).deep.eq(shared.boards);
    expect(storage.loadSettings()?.showTimers).is.false;
  });

  it('shows warnings when restoring saved settings', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const alerts: Array<{title: string, message: string}> = [];
    (wrapper.vm.$root as any).showAlert = (title: string, message: string) => {
      alerts.push({title, message});
    };

    new CreateGameSettingsStorage(window.localStorage).saveSettings(createGameSettings({
      customPreludes: ['Bad Prelude Name'],
    }));

    (wrapper.vm as any).restoreLastSettings();
    await wrapper.vm.$nextTick();

    expect(alerts).deep.eq([{
      title: 'Restore settings',
      message: "Settings loaded with these warnings: \nUnknown card name 'Bad Prelude Name' in customPreludes",
    }]);
  });

  it('resets the form and clears saved settings', async () => {
    const settingsStorage = new CreateGameSettingsStorage(window.localStorage);
    settingsStorage.saveSettings(createGameSettings());

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.vm.$nextTick();

    expect((wrapper.vm as any).boards).deep.eq([BoardName.HELLAS]);

    (wrapper.vm as any).resetSettings();
    await wrapper.vm.$nextTick();

    expect((wrapper.vm as any).boards).deep.eq([BoardName.THARSIS]);
    expect((wrapper.vm as any).draftVariant).eq(true);
    expect(settingsStorage.loadSettings()).eq(undefined);
    expect(wrapper.findAllComponents({name: 'AppButton'}).map((button) => button.props('title'))).includes('Reset');
  });

  it('restores All without enabling Extras and keeps the defaults after Reset', async () => {
    const form = shallowMount(CreateGameForm, {...globalConfig});
    await form.vm.$nextTick();
    await form.get('#allOfficialExpansions-checkbox').setValue(true);
    await form.get('#extras-checkbox').setValue(false);
    form.unmount();

    const reopened = shallowMount(CreateGameForm, {...globalConfig});
    await flushPromises();
    const model = reopened.vm as unknown as CreateGameModel;
    expect(model.allOfficialExpansions).is.true;
    expect(model.expansions.extras).is.false;
    reopened.vm.resetSettings();
    await flushPromises();
    expect(model.expansions).deep.eq(DEFAULT_EXPANSIONS);
    expect(new CreateGameSettingsStorage().loadSettings()).is.undefined;
    await reopened.get('#venusNext-checkbox').setValue(true);
    expect(model.expansions.venus).is.true;
    expect(new CreateGameSettingsStorage().loadSettings()?.expansions).deep.eq(model.expansions);
  });

  it('clearCustomLists clears only the custom/banned/included card lists, not the rest of the form', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.boards = [BoardName.HELLAS];
    vm.customCorporations = [CardName.THORGATE];
    vm.customPreludes = [CardName.MERGER];
    vm.customCeos = [CardName.HAL9000];
    vm.customColonies = ['Callisto'];
    vm.bannedCards = [CardName.MERGER];
    vm.includedCards = [CardName.THORGATE];

    vm.clearCustomLists();
    await wrapper.vm.$nextTick();

    expect(vm.customCorporations).deep.eq([]);
    expect(vm.customPreludes).deep.eq([]);
    expect(vm.customCeos).deep.eq([]);
    expect(vm.customColonies).deep.eq([]);
    expect(vm.bannedCards).deep.eq([]);
    expect(vm.includedCards).deep.eq([]);
    // Untouched -- this is deliberately narrower than resetSettings().
    expect(vm.boards).deep.eq([BoardName.HELLAS]);
  });

  it('clears uploading when applying settings throws', () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    expect(() => (wrapper.vm as any).applySettings(createGameSettings({
      players: [
        {name: 'Alice', color: 'red', beginner: false, handicap: 0},
        {name: 'Bob', color: 'red', beginner: false, handicap: 0},
      ],
    }))).throws('Colors are duplicated');
    expect((wrapper.vm as any).uploading).eq(false);
  });

  it('auto-assigns Conglomerates teams by table order when the expansion is toggled on', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;

    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    expect(vm.players.slice(0, 4).map((p: any) => p.team)).to.deep.eq([0, 1, 0, 1]);
  });

  it('forces team 1 to red+yellow and team 2 to green+blue when the expansion is toggled on', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;

    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    // Default table-order pairing: players 0&2 are team 1, players 1&3 are team 2.
    expect(vm.players.slice(0, 4).map((p: any) => p.color)).to.deep.eq(['red', 'green', 'yellow', 'blue']);
  });

  it('re-forces colors when a player\'s team is changed via the dropdown', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;
    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    // Swap player 0 onto team 2 (index 1) -- player 2 becomes the sole/first team-1 member.
    vm.players[0].team = 1;
    vm.forceConglomeratesColors();

    expect(vm.players[2].color).to.eq('red');
  });

  it('locks the color picker while Conglomerates is on', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;
    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    const colorInputs = wrapper.findAll('input[type=radio][name=playerColor1]');
    expect(colorInputs.length).to.be.greaterThan(0);
    expect(colorInputs.every((input) => (input.element as HTMLInputElement).disabled)).to.be.true;
  });

  it('recomputes Conglomerates teams when the player count changes', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;
    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    vm.playersCount = 6;
    await wrapper.vm.$nextTick();

    expect(vm.players.slice(0, 6).map((p: any) => p.team)).to.deep.eq([0, 1, 2, 0, 1, 2]);
  });

  it('blocks game creation when Conglomerates teams are unbalanced', async () => {
    const originalAlert = global.alert;
    const alerts: Array<string> = [];
    global.alert = ((message: string) => alerts.push(message)) as typeof alert;

    try {
      const wrapper = shallowMount(CreateGameForm, {...globalConfig});
      const vm = wrapper.vm as any;
      vm.playersCount = 4;
      vm.expansions.conglomerates = true;
      await wrapper.vm.$nextTick();
      // Break the balanced default: put three players on team 0.
      vm.players[1].team = 0;

      const serialized = await vm.serializeSettings();
      const config = serialized === undefined ? undefined : JSON.parse(serialized);

      expect(config).to.be.undefined;
      expect(alerts).to.deep.eq(['Each Conglomerates team must have exactly 2 players']);
    } finally {
      global.alert = originalAlert;
    }
  });

  it('allows game creation when Conglomerates teams are balanced', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;
    vm.playersCount = 4;
    vm.randomFirstPlayer = false;
    vm.expansions.conglomerates = true;
    await wrapper.vm.$nextTick();

    const serialized = await vm.serializeSettings();
    const config = serialized === undefined ? undefined : JSON.parse(serialized);

    expect(config).to.not.be.undefined;
    expect(config.players.map((p: any) => p.team)).to.deep.eq([0, 1, 0, 1]);
  });

  it('rotates (not shuffles) player order for Conglomerates games, so teams stay alternating', async () => {
    // A full shuffle could seat both members of a team next to each other, breaking the
    // alternating "sitting crossed" seating team assignment implies (and hate-drafting with
    // it). Run many trials since the rotation amount is random -- every result must still
    // alternate team-wise, cyclically, no matter where the rotation lands.
    const originalRandom = Math.random;
    try {
      for (let trial = 0; trial < 20; trial++) {
        Math.random = () => trial / 20;
        const wrapper = shallowMount(CreateGameForm, {...globalConfig});
        const vm = wrapper.vm as any;
        vm.playersCount = 4;
        vm.expansions.conglomerates = true;
        await wrapper.vm.$nextTick();

        const serialized = await vm.serializeSettings();
        const config = serialized === undefined ? undefined : JSON.parse(serialized);
        const teams = config.players.map((p: any) => p.team);
        expect(teams).to.have.lengthOf(4);
        for (let i = 0; i < teams.length; i++) {
          expect(teams[i]).to.not.eq(teams[(i + 1) % teams.length]);
        }
      }
    } finally {
      Math.random = originalRandom;
    }
  });

  it('saves current settings before creating a game', async () => {
    const originalAlert = global.alert;
    global.fetch = (() => Promise.reject(new Error('stop after saving'))) as typeof fetch;
    global.alert = (() => {}) as typeof alert;

    try {
      const wrapper = shallowMount(CreateGameForm, {
        ...globalConfig,
      });
      const vm = wrapper.vm as any;
      vm.playersCount = 2;
      vm.randomFirstPlayer = false;
      vm.players[0].name = 'Alice';
      vm.players[1].name = 'Bob';
      vm.boards = [BoardName.ELYSIUM, BoardName.HELLAS];

      await vm.createGame();

      const savedSettings = new CreateGameSettingsStorage(window.localStorage).loadSettings();
      expect(savedSettings?.boards).deep.eq([BoardName.ELYSIUM, BoardName.HELLAS]);
      expect((savedSettings?.players as Array<{name: string}>).map((player) => player.name)).deep.eq(['Alice', 'Bob']);
    } finally {
      global.alert = originalAlert;
    }
  });

  it('serializes private hands setting', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    expect(wrapper.text()).to.contain('Private hands');

    let serialized = await (wrapper.vm as any).serializeSettings();
    let payload = JSON.parse(serialized);
    expect(payload.privateHands).eq(true);

    await wrapper.setData({privateHands: false});

    serialized = await (wrapper.vm as any).serializeSettings();
    payload = JSON.parse(serialized);
    expect(payload.privateHands).eq(false);
  });

  it('serializes action and one-step undo as separate game options', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    expect(wrapper.text()).to.contain('Undo action');
    expect(wrapper.text()).to.contain('Undo one step (experimental)');

    await wrapper.setData({undoOption: false, undoStepOption: true});
    const payload = JSON.parse(await (wrapper.vm as any).serializeSettings());
    expect(payload.undoOption).eq(false);
    expect(payload.undoStepOption).eq(true);
  });

  it('serializes one-way 10-card initial draft setting', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.setData({playersCount: 2, initialDraft: true, initialDraftOneWay: true});
    expect(wrapper.text()).to.contain('10-card one-way initial draft');

    const serialized = await (wrapper.vm as any).serializeSettings();
    const payload = JSON.parse(serialized);

    expect(payload.initialDraft).eq(true);
    expect(payload.initialDraftOneWay).eq(true);
  });

  it('serializes default custom colonies after opening the custom colonies list', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          ColoniesFilter: false,
        },
      },
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      playersCount: 3,
      expansions: {...vm.expansions, colonies: true},
      showColoniesList: true,
    });
    await wrapper.vm.$nextTick();

    const serialized = await vm.serializeSettings();
    const payload = JSON.parse(serialized);

    expect(payload.customColoniesList.length).to.be.greaterThan(0);
    expect(payload.customColoniesList).to.include(ColonyName.CALLISTO);
  });

  it('restores card lists without opening either picker and shows the saved choices on demand', async () => {
    const wrapper = mount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({
      bannedCards: [CardName.POINT_LUNA, CardName.VITOR, CardName.MANUTECH, CardName.DOUBLE_DOWN],
      includedCards: [CardName.ASTEROID],
      showBannedCards: true,
    }));
    await vm.$nextTick();
    expect(wrapper.find('.cards-filter').exists()).is.false;
    expect(wrapper.get('label[for="bannedCards-checkbox"]').text()).contains('(4)');
    expect(vm.newGameConfig.includedCards).deep.eq([CardName.ASTEROID]);
    await wrapper.get('#bannedCards-checkbox').setValue(true);
    expect(wrapper.findAll('.cards-filter-result')).has.length(4);
    await wrapper.get('.close-button').trigger('click');
    expect(vm.newGameConfig.bannedCards).has.length(4);
    await wrapper.get('#includedCards-checkbox').setValue(true);
    expect(wrapper.get('.cards-filter-result').text()).contains(CardName.ASTEROID);
  });

  it('loads rematch setup from cloneGameId without enabling predefined game', async () => {
    window.history.replaceState({}, '', '/new-game?cloneGameId=g456');
    global.fetch = (async (url: unknown) => {
      expect(String(url)).to.eq('api/cloneablegame?id=g456&setup=true');
      return {
        ok: true,
        json: async () => ({
          setup: {
            players: [
              {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: true, isBot: false},
              {name: 'Bob', color: 'blue', beginner: false, handicap: 0, first: false, isBot: false},
            ],
            expansions: {
              corpera: true,
              promo: false,
              venus: true,
              colonies: false,
              prelude: true,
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
            board: 'hellas',
            seededGame: false,
            clonedGamedId: undefined,
            randomFirstPlayer: false,
            draftVariant: true,
            showOtherPlayersVP: false,
            solarPhaseOption: false,
          },
        }),
      } as Response;
    }) as typeof fetch;

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();

    const vm = wrapper.vm as any;
    expect(vm.playersCount).to.eq(2);
    expect(vm.players[0].name).to.eq('Alice');
    expect(vm.seededGame).to.eq(false);
    expect(vm.clonedGameId).to.eq(undefined);
    expect(new CreateGameSettingsStorage().loadSettings()).is.undefined;
  });

  it('loads async rematch setup and fills telegram ids from matched player profiles', async () => {
    window.history.replaceState({}, '', '/new-game?cloneGameId=g456');
    window.localStorage.setItem('tm_player_profile_telegram_ids', JSON.stringify({leha: '123456789'}));
    global.fetch = (async () => ({
      ok: true,
      json: async () => ({
        setup: {
          players: [
            {name: 'Леха', color: 'orange', beginner: false, handicap: 0, first: true, isBot: false},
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
          },
          board: 'tharsis',
          seededGame: false,
          clonedGamedId: undefined,
          randomFirstPlayer: false,
          draftVariant: false,
          showOtherPlayersVP: false,
          solarPhaseOption: false,
          turnBasedGame: true,
        },
      }),
    } as Response)) as typeof fetch;

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();

    const vm = wrapper.vm as any;
    expect(vm.turnBasedGame).to.eq(true);
    expect(vm.getSelectedPlayerProfile(vm.players[0])?.id).to.eq('leha');
    expect(vm.players[0].telegramID).to.eq('123456789');
  });

  it('fills missing IDs when the async setup arrives before the Elo profiles', async () => {
    window.localStorage.setItem('tm_player_profile_telegram_ids', JSON.stringify({late: '501111', dasha: '502222'}));
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    vm.applySettings(createGameSettings({
      turnBasedGame: true,
      players: [
        {name: 'Late', color: 'blue', beginner: false, handicap: 0, first: true},
        {name: 'Даша', color: 'green', beginner: false, handicap: 0, first: false},
      ],
    }), {preserveAsyncGame: true, linkKnownPlayerProfiles: true});
    await vm.$nextTick();
    expect(vm.players[0].telegramID).eq(undefined);
    expect(vm.players[1].telegramID).eq('502222');
    vm.players[1].telegramID = '503333';
    sharedEloState.players = {late: {displayName: 'Late', games: 1}, dasha: {displayName: 'Даша', games: 1}};
    sharedEloState.loaded = true;
    await vm.$nextTick();
    expect(vm.players[0].telegramID).eq('501111');
    expect(vm.players[1].telegramID).eq('503333');
  });

  it('remembers a corrected ID for the profile and clears it on a different seat occupant', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm;
    const player = vm.players[0];
    const profiles = vm.getPlayerProfiles();
    const first = profiles.find((profile) => profile.id === 'dasha')!;
    const second = profiles.find((profile) => profile.id === 'leha')!;
    vm.applyPlayerProfile(player, first);
    player.telegramID = '507777';
    vm.normalizeAndRememberTelegramId(player);
    vm.applyPlayerProfile(player, second);
    expect(player.telegramID).eq('');
    vm.applyPlayerProfile(player, first);
    expect(player.telegramID).eq('507777');
    await wrapper.get('.create-game-player-name').setValue('Guest');
    expect(player.telegramID).eq('');
  });

  it('blocks invalid telegram ids during serialization', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.turnBasedGame = true;
    vm.players[0].telegramID = '@bad-id';

    let alertMessage = '';
    const originalAlert = window.alert;
    window.alert = ((message?: string) => {
      alertMessage = String(message ?? '');
    }) as typeof window.alert;

    try {
      const serialized = await vm.serializeSettings();
      expect(serialized).to.eq(undefined);
      expect(alertMessage).to.contain('invalid Telegram ID');
    } finally {
      window.alert = originalAlert;
    }
  });

  it('trims valid telegram ids before serialization', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.turnBasedGame = true;
    vm.players[0].telegramID = ' 123456789 ';

    const originalConfirm = window.confirm;
    window.confirm = (() => true) as typeof window.confirm;

    try {
      const serialized = await vm.serializeSettings();
      expect(serialized).to.be.a('string');
      const payload = JSON.parse(serialized);
      expect(payload.players[0].telegramID).to.eq('123456789');
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('blocks missing telegram ids during async game serialization', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.turnBasedGame = true;

    let alertMessage = '';
    const originalAlert = window.alert;
    window.alert = ((message?: string) => {
      alertMessage = String(message ?? '');
    }) as typeof window.alert;

    try {
      const serialized = await vm.serializeSettings();
      expect(serialized).to.eq(undefined);
      expect(alertMessage).to.contain('Telegram ID is required');
    } finally {
      window.alert = originalAlert;
    }
  });

  it('blocks typed names that match a saved player profile', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.players[0].name = 'Даша';

    let alertMessage = '';
    const originalAlert = window.alert;
    window.alert = ((message?: string) => {
      alertMessage = String(message ?? '');
    }) as typeof window.alert;

    try {
      const serialized = await vm.serializeSettings();
      expect(serialized).to.eq(undefined);
      expect(alertMessage).to.contain('saved profile');
      expect(alertMessage).to.contain('profile menu');
    } finally {
      window.alert = originalAlert;
    }
  });

  it('auto-fills hardcoded telegram ids for selected async player profiles', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.turnBasedGame = true;

    await wrapper.find('.create-game-player-name').trigger('focus');
    const profileOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Даша'));
    expect(profileOption).not.to.be.undefined;
    await profileOption!.trigger('click');

    expect(vm.players[0].profileId).to.eq('dasha');
    expect(vm.players[0].telegramID).to.eq('432301679');
  });

  it('auto-fills locally remembered telegram ids for profiles without hardcoded ids', async () => {
    window.localStorage.setItem('tm_player_profile_telegram_ids', JSON.stringify({leha: '123456789'}));
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.turnBasedGame = true;

    await wrapper.find('.create-game-player-name').trigger('focus');
    const profileOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Леха'));
    expect(profileOption).not.to.be.undefined;
    await profileOption!.trigger('click');

    expect(vm.players[0].profileId).to.eq('leha');
    expect(vm.players[0].telegramID).to.eq('123456789');
  });

  it('remembers manually entered telegram ids for selected profiles', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.find('.create-game-player-name').trigger('focus');
    const profileOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Даша'));
    expect(profileOption).not.to.be.undefined;
    await profileOption!.trigger('click');

    vm.players[0].telegramID = ' 123456789 ';
    vm.normalizeAndRememberTelegramId(vm.players[0]);

    expect(vm.players[0].telegramID).to.eq('123456789');
    expect(JSON.parse(window.localStorage.getItem('tm_player_profile_telegram_ids') ?? '{}')).deep.eq({dasha: '123456789'});
  });

  it('requires confirmation before serializing async games with telegram recipients', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.playersCount = 2;
    vm.turnBasedGame = true;
    vm.players[0].telegramID = '123456789';
    vm.players[1].telegramID = '987654321';

    const confirmations: Array<string> = [];
    const originalConfirm = window.confirm;
    window.confirm = ((message?: string) => {
      confirmations.push(String(message ?? ''));
      return false;
    }) as typeof window.confirm;

    try {
      const serialized = await vm.serializeSettings();
      expect(serialized).to.eq(undefined);
      expect(confirmations).to.have.length(1);
      expect(confirmations[0]).to.contain('turn notifications');
      expect(confirmations[0]).to.contain('2 player(s)');
      expect(confirmations[0]).to.contain('matching player');
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('strips telegram ids when async mode is off', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.players[0].telegramID = '123456789';

    const serialized = await vm.serializeSettings();
    expect(serialized).to.be.a('string');
    const payload = JSON.parse(serialized);
    expect(payload.turnBasedGame).eq(false);
    expect(payload.players[0].telegramID).to.eq('');
  });

  it('serializes training games as no-ELO', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.setData({noEloGame: true});

    const serialized = await (wrapper.vm as unknown as {serializeSettings: () => Promise<string>}).serializeSettings();
    const payload = JSON.parse(serialized);

    expect(payload.noEloGame).eq(true);
  });

  it('serializes async turn-based games', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.setData({turnBasedGame: true});
    (wrapper.vm as any).players[0].telegramID = '123456789';

    const originalConfirm = window.confirm;
    window.confirm = (() => true) as typeof window.confirm;

    try {
      const serialized = await (wrapper.vm as unknown as {serializeSettings: () => Promise<string>}).serializeSettings();
      const payload = JSON.parse(serialized);

      expect(payload.turnBasedGame).eq(true);
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('serializes bot games only when the custom bot mode is enabled', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.players[0].isBot = true;

    const normalSerialized = await vm.serializeSettings();
    const normalPayload = JSON.parse(normalSerialized);
    expect(normalPayload.botGame).eq(false);
    expect(normalPayload.players[0].isBot).eq(false);

    await wrapper.setData({botGame: true});
    vm.players[0].isBot = true;
    const botSerialized = await vm.serializeSettings();
    const botPayload = JSON.parse(botSerialized);
    expect(botPayload.botGame).eq(true);
    expect(botPayload.players[0].isBot).eq(true);
  });

  it('auto manages World Government Terraforming by player count', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    expect(vm.solarPhaseOption).eq(true);
    expect(wrapper.find('#WGT-checkbox').attributes()).to.have.property('disabled');

    await wrapper.setData({playersCount: 4});
    expect(vm.solarPhaseOption).eq(false);

    vm.solarPhaseOption = true;
    const fourPlayerSerialized = await vm.serializeSettings();
    expect(JSON.parse(fourPlayerSerialized).solarPhaseOption).eq(false);

    await wrapper.setData({playersCount: 3});
    expect(vm.solarPhaseOption).eq(true);

    vm.solarPhaseOption = false;
    const threePlayerSerialized = await vm.serializeSettings();
    expect(JSON.parse(threePlayerSerialized).solarPhaseOption).eq(true);
  });

  it('syncs custom corp, prelude, and colony lists with expansion dependencies', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      showCorporationList: true,
      showPreludesList: true,
      showColoniesList: true,
      expansions: {
        ...vm.expansions,
        colonies: true,
        prelude: true,
        venus: true,
        pathfinders: true,
        moon: false,
        turmoil: false,
      },
    });
    vm.syncCustomSelectionsWithExpansions();

    expect(vm.customCorporations).to.include(CardName.LAKEFRONT_RESORTS);
    expect(vm.customCorporations).to.include(CardName.UTOPIA_INVEST);
    expect(vm.customCorporations).to.include(CardName.MANUTECH);
    expect(vm.customCorporations).to.include(CardName.POINT_LUNA);
    expect(vm.customCorporations).to.include(CardName.VITOR);
    expect(vm.customPreludes).to.include(CardName.CREW_TRAINING);
    expect(vm.customColonies).to.include(ColonyName.CALLISTO);
    expect(vm.customColonies).to.include(ColonyName.IAPETUS_II);
    expect(vm.customColonies).to.include(ColonyName.PLUTO);

    await wrapper.setData({
      expansions: {
        ...vm.expansions,
        pathfinders: false,
      },
    });

    expect(vm.customPreludes).not.to.include(CardName.CREW_TRAINING);
    expect(vm.customColonies).not.to.include(ColonyName.IAPETUS_II);
    expect(vm.customCorporations).to.include(CardName.LAKEFRONT_RESORTS);
    expect(vm.customCorporations).to.include(CardName.UTOPIA_INVEST);
  });

  it('keeps custom corp and colony exclusions across expansion syncs', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      showCorporationList: true,
      showColoniesList: true,
      expansions: {
        ...vm.expansions,
        colonies: true,
        prelude: true,
        venus: true,
        pathfinders: false,
      },
    });

    expect(vm.customCorporations).to.include(CardName.MANUTECH);
    expect(vm.customCorporations).to.include(CardName.POINT_LUNA);
    expect(vm.customColonies).to.include(ColonyName.PLUTO);

    vm.updateCustomCorporations(vm.customCorporations.filter((card: CardName) => card !== CardName.MANUTECH));
    vm.updateCustomColonies(vm.customColonies.filter((colony: ColonyName) => colony !== ColonyName.PLUTO));

    await wrapper.setData({
      expansions: {
        ...vm.expansions,
        pathfinders: true,
      },
    });
    vm.syncCustomSelectionsWithExpansions();

    expect(vm.customCorporations).not.to.include(CardName.MANUTECH);
    expect(vm.customColonies).not.to.include(ColonyName.PLUTO);
    expect(vm.customColonies).to.include(ColonyName.IAPETUS_II);
  });

  it('keeps explicitly selected fan colonies when reopening the custom colonies list', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      showColoniesList: true,
      expansions: {
        ...vm.expansions,
        colonies: true,
        community: false,
        pathfinders: false,
      },
    });

    vm.updateCustomColonies([...vm.customColonies, ColonyName.IAPETUS, ColonyName.IAPETUS_II]);

    await wrapper.setData({showColoniesList: false});
    await wrapper.setData({showColoniesList: true});

    expect(vm.customColonies).to.include(ColonyName.IAPETUS);
    expect(vm.customColonies).to.include(ColonyName.IAPETUS_II);
  });

  it('restores explicitly selected fan colonies from saved settings', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    vm.applySettings({
      players: [
        {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
      ],
      expansions: {
        ...vm.expansions,
        colonies: true,
        community: false,
        pathfinders: false,
      },
      customColonies: [
        ColonyName.CALLISTO,
        ColonyName.CERES,
        ColonyName.ENCELADUS,
        ColonyName.IAPETUS,
        ColonyName.IAPETUS_II,
      ],
      customColonyExclusions: [],
      solarPhaseOption: true,
    });

    await wrapper.vm.$nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();

    expect(vm.customColonies).to.include(ColonyName.IAPETUS);
    expect(vm.customColonies).to.include(ColonyName.IAPETUS_II);
  });

  it('explains why saved cards from disabled expansions are not selected', async () => {
    const wrapper = shallowMount(CreateGameForm, {...globalConfig});
    const vm = wrapper.vm as any;

    const processor = vm.applySettings(createGameSettings({
      expansions: {...DEFAULT_EXPANSIONS, prelude: true, turmoil: false, promo: false},
      customCorporationsList: [CardName.ECOLINE, CardName.PRISTAR, CardName.TERRALABS_RESEARCH],
      customPreludes: [CardName.BIOFUELS, CardName.BOOM_TOWN],
    }));
    await wrapper.vm.$nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();

    expect(processor.warnings).to.deep.eq([
      'Cards requiring disabled expansions were not selected: Pristar, TerraLabs Research, Boom Town. Enable their expansions and select them again.',
    ]);
    expect(vm.customCorporations).not.to.include(CardName.PRISTAR);
    expect(vm.customCorporations).not.to.include(CardName.TERRALABS_RESEARCH);
    expect(vm.customPreludes).not.to.include(CardName.BOOM_TOWN);
  });

  it('bans Merger preset cards only when the optional ban is enabled', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      showPreludesList: true,
      expansions: {
        ...vm.expansions,
        prelude: true,
        promo: true,
      },
    });

    expect(vm.customPreludes).to.include(CardName.DOUBLE_DOWN);

    await wrapper.setData({twoCorpsVariant: true});

    expect(vm.customPreludes).to.include(CardName.DOUBLE_DOWN);
    expect(vm.bannedCards).not.to.include(CardName.DOUBLE_DOWN);

    vm.banDoubleDown = true;

    expect(vm.bannedCards).to.include(CardName.DOUBLE_DOWN);

    vm.banDoubleDown = false;

    expect(vm.bannedCards).not.to.include(CardName.DOUBLE_DOWN);
  });

  it('offers optional preset bans without excluding those cards automatically', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      showCorporationList: true,
      showColoniesList: true,
      showPreludesList: true,
      expansions: {
        ...vm.expansions,
        colonies: true,
        prelude: true,
        promo: true,
        venus: true,
      },
    });
    vm.syncCustomSelectionsWithExpansions();

    expect(vm.customCorporations).to.include(CardName.MANUTECH);
    expect(vm.customCorporations).to.include(CardName.POINT_LUNA);
    expect(vm.customCorporations).to.include(CardName.VITOR);
    expect(vm.customPreludes).to.include(CardName.DOUBLE_DOWN);
    expect(vm.customColonies).to.include(ColonyName.PLUTO);

    vm.banManutech = true;
    vm.banPointLunaAndVitor = true;
    vm.banDoubleDown = true;
    vm.banPluto = true;

    expect(vm.bannedCards).to.have.members([
      CardName.MANUTECH,
      CardName.POINT_LUNA,
      CardName.VITOR,
      CardName.DOUBLE_DOWN,
    ]);
    expect(vm.bannedColonies).to.deep.eq([ColonyName.PLUTO]);

    vm.banManutech = false;
    vm.banPluto = false;

    expect(vm.bannedCards).not.to.include(CardName.MANUTECH);
    expect(vm.bannedCards).to.include(CardName.POINT_LUNA);
    expect(vm.bannedColonies).to.deep.eq([]);
  });

  it('shows preset ban checkboxes only for their modules and writes the regular ban lists', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    expect(wrapper.find('#banManutech-checkbox').exists()).to.eq(false);
    expect(wrapper.find('#banPluto-checkbox').exists()).to.eq(false);
    expect(wrapper.find('#banPreludeCorps-checkbox').exists()).to.eq(false);
    expect(wrapper.find('#banDoubleDown-checkbox').exists()).to.eq(false);

    await wrapper.setData({expansions: {...vm.expansions, venus: true, prelude: true, colonies: true}});

    expect(wrapper.find('#banManutech-checkbox').exists()).to.eq(true);
    expect(wrapper.find('#banPluto-checkbox').exists()).to.eq(true);
    expect(wrapper.find('#banPreludeCorps-checkbox').exists()).to.eq(true);
    expect(wrapper.find('#banDoubleDown-checkbox').exists()).to.eq(false);

    await wrapper.setData({twoCorpsVariant: true});

    expect(wrapper.find('#banDoubleDown-checkbox').exists()).to.eq(true);

    await wrapper.find('#banManutech-checkbox').setValue(true);
    await wrapper.find('#banPluto-checkbox').setValue(true);

    expect(vm.bannedCards).to.include(CardName.MANUTECH);
    expect(vm.bannedColonies).to.deep.eq([ColonyName.PLUTO]);
  });

  it('serializes optional preset bans into the regular ban lists', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({expansions: {...vm.expansions, prelude: true, venus: true, colonies: true, promo: true}});
    vm.banManutech = true;
    vm.banPluto = true;
    vm.banPointLunaAndVitor = true;
    vm.banDoubleDown = true;

    const serialized = await vm.serializeSettings();
    expect(serialized).to.be.a('string');
    const payload = JSON.parse(serialized);

    expect(payload.bannedCards).to.have.members([
      CardName.MANUTECH,
      CardName.POINT_LUNA,
      CardName.VITOR,
      CardName.DOUBLE_DOWN,
    ]);
    expect(payload.bannedColonies).to.deep.eq([ColonyName.PLUTO]);
  });

  it('keeps typed player names from changing the selected colors', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    await wrapper.setData({
      playersCount: 4,
      randomFirstPlayer: false,
      players: [
        {name: 'North', color: 'blue', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'East', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'South', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'West', color: 'black', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const serialized = await (wrapper.vm as unknown as {serializeSettings: () => Promise<string>}).serializeSettings();
    const payload = JSON.parse(serialized);

    expect(payload.players.map((player: {name: string, color: string}) => [player.name, player.color])).deep.eq([
      ['North', 'blue'],
      ['East', 'green'],
      ['South', 'red'],
      ['West', 'black'],
    ]);
  });

  it('keeps reserved persona color names editable', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.players[0].color = 'gold';
    vm.players[0].name = 'Ilya';
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-player-name').attributes()).not.to.have.property('readonly');

    const serialized = await vm.serializeSettings();
    expect(serialized).to.be.a('string');
    const payload = JSON.parse(serialized);
    expect(payload.players[0].name).to.eq('Ilya');
    expect(vm.players[0].name).to.eq('Ilya');
  });

  it('keeps reserved persona colors out of the standard color palette', () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    const colors = wrapper.findAll('input[name="playerColor1"]')
      .map((radio) => (radio.element as HTMLInputElement).value);

    expect(colors).deep.eq([...DEFAULT_PLAYER_COLORS]);
  });

  it('adds the selected profile reserved color to the standard palette and preserves the profile', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'GydRo', color: 'pearl', beginner: false, handicap: 0, first: false, isBot: false, profileId: 'gydro'},
        {name: 'Other', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const colors = wrapper.findAll('input[name="playerColor1"]')
      .map((radio) => (radio.element as HTMLInputElement).value);
    expect(colors).deep.eq([...DEFAULT_PLAYER_COLORS, 'pearl']);

    vm.applyDefaultPlayerColor(vm.players[0], 'blue');
    expect(vm.players[0]).to.include({name: 'GydRo', color: 'blue', profileId: 'gydro'});

    vm.applyDefaultPlayerColor(vm.players[0], 'pearl');
    expect(vm.players[0]).to.include({name: 'GydRo', color: 'pearl', profileId: 'gydro'});
  });

  it('adds only Rigatone Custom Two after the standard palette', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'Тагир', color: 'rigatone2', beginner: false, handicap: 0, first: false, isBot: false, profileId: 'tagir'},
        {name: 'Other', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const colors = wrapper.findAll('input[name="playerColor1"]')
      .map((radio) => (radio.element as HTMLInputElement).value);
    expect(colors).deep.eq([...DEFAULT_PLAYER_COLORS, 'rigatone2']);
    expect(wrapper.findAll('.create-game-color-custom-start')).to.have.length(1);
    expect(wrapper.find('.create-game-color-custom-start input').attributes('value')).eq('rigatone2');
  });

  it('disables colors already used by another visible player', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'Alice', color: 'red', beginner: false, handicap: 0, first: false, isBot: false},
        {name: 'Bob', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const occupiedRed = wrapper.find('input[name="playerColor2"][value="red"]');
    expect((occupiedRed.element as HTMLInputElement).disabled).eq(true);

    vm.applyDefaultPlayerColor(vm.players[1], 'red');
    expect(vm.players[1].color).eq('green');
  });

  it('promotes an automatic profile color when its preference becomes free', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'Qiksa', color: 'black', beginner: false, handicap: 0, first: false, isBot: false, profileId: 'qiksa'},
        {name: 'Nuke', color: 'red', beginner: false, handicap: 0, first: false, isBot: false, profileId: 'nuke'},
      ],
    });

    vm.applyDefaultPlayerColor(vm.players[0], 'blue');

    expect(vm.players[0].color).eq('blue');
    expect(vm.players[1].color).eq('black');
  });

  it('applies player profiles without locking later name edits', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.find('.create-game-player-name').trigger('focus');
    const profileOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Леха'));
    expect(profileOption).not.to.be.undefined;
    await profileOption!.trigger('click');

    expect(vm.players[0].color).to.eq('orange');
    expect(vm.players[0].name).to.eq('Леха');
    expect(vm.players[0].profileId).to.eq('leha');
    expect(wrapper.find('.create-game-player-name').attributes()).not.to.have.property('readonly');

    await wrapper.find('.create-game-player-name').setValue('Леха 2');

    const serialized = await vm.serializeSettings();
    expect(serialized).to.be.a('string');
    const payload = JSON.parse(serialized);
    expect(payload.players[0].name).to.eq('Леха 2');
    expect(vm.players[0].name).to.eq('Леха 2');
    expect(vm.players[0].profileId).to.eq(undefined);
  });

  it('hides profiles that are already selected in another player slot', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'Леха', color: 'orange', beginner: false, handicap: 0, first: false, isBot: false, profileId: 'leha'},
        {name: '', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const profileNames = vm.getAvailablePlayerProfiles(vm.players[1]).map((profile: {name: string}) => profile.name);

    expect(profileNames).not.to.include('Леха');
    expect(profileNames).to.include('Qiksa');
  });

  it('does not treat typed profile aliases as selected profiles', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.setData({
      playersCount: 2,
      players: [
        {name: 'Асмо', color: 'orange', beginner: false, handicap: 0, first: false, isBot: false},
        {name: '', color: 'green', beginner: false, handicap: 0, first: false, isBot: false},
      ],
    });

    const profileNames = vm.getAvailablePlayerProfiles(vm.players[1]).map((profile: {name: string}) => profile.name);

    expect(profileNames).to.include('Леха');
    expect(vm.getPlayerProfileNameError(vm.players[0])).to.contain('profile menu');
  });

  it('offers active Elo players as profiles', async () => {
    sharedEloState.loaded = true;
    sharedEloState.players = {
      genuinegold: {displayName: 'GenuineGold', games: 48, elo: 1749},
      vladlen: {displayName: 'Владлен', games: 24, elo: 1691},
      alexey: {displayName: 'Алексей', games: 19, elo: 1269},
      inactive: {displayName: 'Inactive', games: 0, elo: 1600},
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    const profileNames = vm.getAvailablePlayerProfiles(vm.players[0]).map((profile: {name: string}) => profile.name);

    expect(profileNames).to.include('GenuineGold');
    expect(profileNames).to.include('Владлен');
    expect(profileNames).to.include('Qiksa');
    expect(profileNames).not.to.include('Inactive');
  });

  it('applies observed favorite colors from player profiles', async () => {
    sharedEloState.loaded = true;
    sharedEloState.players = {
      alexey: {displayName: 'Алексей', games: 19, elo: 1269},
      timur: {displayName: 'Тимур', games: 17, elo: 1506},
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.find('.create-game-player-name').trigger('focus');
    const qiksaOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Qiksa'));
    expect(qiksaOption).not.to.be.undefined;
    await qiksaOption!.trigger('click');

    expect(vm.players[0].name).to.eq('Qiksa');
    expect(vm.players[0].color).to.eq('black');

    vm.players[0].name = '';
    vm.players[0].color = 'green';
    await wrapper.find('.create-game-player-name').trigger('focus');
    const timurOption = wrapper.findAll('.create-game-profile-option')
      .find((option) => option.text().includes('Тимур'));
    expect(timurOption).not.to.be.undefined;
    await timurOption!.trigger('click');

    expect(vm.players[0].name).to.eq('Тимур');
    expect(vm.players[0].color).to.eq('red');
  });

  it('renders active Elo profiles with avatars, Elo, preferred colors, and player name typography', async () => {
    sharedEloState.loaded = true;
    sharedEloState.players = {
      genuinegold: {displayName: 'GenuineGold', games: 48, elo: 1749},
      vladlen: {displayName: 'Владлен', games: 24, elo: 1691},
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    await wrapper.find('.create-game-player-name').trigger('focus');
    const menuText = wrapper.find('.create-game-profile-menu').text();

    expect(menuText).to.include('GenuineGold');
    expect(menuText).to.include('ELO 1749');
    expect(menuText).to.include('48 games');
    expect(wrapper.find('.create-game-profile-option-colored .create-game-profile-avatar').text()).to.eq('GG');
    expect(wrapper.find('.create-game-profile-option-colored').classes()).to.include('player-translucent-bg-color-gold');
    expect(wrapper.find('.create-game-profile-option-colored .create-game-profile-option-name').classes()).to.include('player-name');
    expect(wrapper.find('.create-game-profile-color-swatch').exists()).to.be.true;
  });

  it('keeps the player profile menu anchored to the player name field', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const trigger = wrapper.find('.create-game-player-name');

    await trigger.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-profile-picker .create-game-profile-menu').exists()).to.eq(true);
    expect(wrapper.find('.create-game-profile-menu').attributes()).not.to.have.property('style');
  });

  it('keeps the player profile menu open when the viewport resizes', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const trigger = wrapper.find('.create-game-player-name');

    await trigger.trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.create-game-profile-menu').exists()).to.eq(true);

    window.dispatchEvent(new window.Event('resize'));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-profile-menu').exists()).to.eq(true);
  });

  it('opens the player profile menu from the player name field on touch devices', async () => {
    let focusCalls = 0;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('hover: none') || query.includes('pointer: coarse'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    window.HTMLInputElement.prototype.focus = function() {
      focusCalls++;
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    await wrapper.find('.create-game-player-name').trigger('focus');
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-profile-menu').exists()).to.eq(true);
    expect(focusCalls).to.eq(0);
  });

  it('filters player profile menu by player search text', async () => {
    sharedEloState.loaded = true;
    sharedEloState.players = {
      genuinegold: {displayName: 'GenuineGold', games: 48, elo: 1749},
      nuke: {displayName: 'Nuke', games: 7, elo: 1497},
      vladlen: {displayName: 'Владлен', games: 24, elo: 1691},
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.playerProfileSearch = 'nuk';

    const profileNames = vm.getFilteredAvailablePlayerProfiles(vm.players[0])
      .map((profile: {name: string}) => profile.name);

    expect(profileNames).deep.eq(['Nuke']);
  });

  it('uses the player profile menu input as an editable player name autocomplete', async () => {
    sharedEloState.loaded = true;
    sharedEloState.players = {
      genuinegold: {displayName: 'GenuineGold', games: 48, elo: 1749},
      nuke: {displayName: 'Nuke', games: 7, elo: 1497},
      vladlen: {displayName: 'Владлен', games: 24, elo: 1691},
    };

    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    const nameInput = wrapper.find('.create-game-player-name');
    await nameInput.trigger('focus');
    await nameInput.setValue('Custom Nick');

    expect(vm.players[0].name).to.eq('Custom Nick');
    expect(vm.playerProfileSearch).to.eq('Custom Nick');
    expect(wrapper.find('.create-game-profile-menu').exists()).to.eq(true);
    expect(wrapper.find('.create-game-profile-option-custom').text()).to.contain('Custom nick');

    await nameInput.setValue('nuk');
    const profileNames = vm.getFilteredAvailablePlayerProfiles(vm.players[0])
      .map((profile: {name: string}) => profile.name);
    expect(profileNames).deep.eq(['Nuke']);

    await nameInput.trigger('keydown.enter');

    expect(vm.players[0].name).to.eq('Nuke');
    expect(vm.players[0].color).to.eq('black');
    expect(wrapper.find('.create-game-profile-menu').exists()).to.eq(false);
  });

  it('uses the player name field as the profile picker and offers custom nick', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });

    expect(wrapper.find('.create-game-player-profile-trigger').exists()).to.eq(false);
    expect(wrapper.find('.create-game-player-name').exists()).to.eq(true);
    expect(wrapper.find('.create-game-persona-select').exists()).to.eq(false);
    expect(wrapper.find('.create-game-persona-preview').exists()).to.eq(false);

    await wrapper.find('.create-game-player-name').trigger('focus');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-profile-menu').text()).to.contain('Custom nick');
  });

  it('applies the Rigatone persona for the Rigat Immortal custom nick', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    await wrapper.find('.create-game-player-name').trigger('focus');
    await wrapper.find('.create-game-player-name').setValue('Ригат Иммортал');
    await wrapper.find('.create-game-profile-option-custom').trigger('click');

    expect(vm.players[0].name).to.eq('Тагир');
    expect(vm.players[0].color).to.eq('rigatone');
  });

  it('preserves typed names for reserved persona colors', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;

    for (const testCase of [
      {color: 'emerald', inputName: 'Rav'},
      {color: 'ginger', inputName: 'Katerina'},
      {color: 'pearl', inputName: 'Pearl Custom'},
      {color: 'hydro', inputName: 'Sonya'},
      {color: 'antistress', inputName: 'Anatoly'},
      {color: 'gambit', inputName: 'Olesya'},
      {color: 'turquoise', inputName: 'Pavel'},
      {color: 'saturn', inputName: 'Sonya'},
      {color: 'saturnrings', inputName: 'Sonya'},
      {color: 'titan', inputName: 'Sonya'},
      {color: 'saturnstorm', inputName: 'Sonya'},
      {color: 'catseye', inputName: 'Sonya'},
    ]) {
      vm.players[0].color = testCase.color;
      vm.players[0].name = testCase.inputName;

      const serialized = await vm.serializeSettings();
      expect(serialized).to.be.a('string');
      const payload = JSON.parse(serialized);
      expect(payload.players[0].name).to.eq(testCase.inputName);
      expect(vm.players[0].name).to.eq(testCase.inputName);
    }
  });
  it('validates the form settings', () => {
    expect(validateTwoPlayerGame((model) => model.customCorporations = cardNames(3)).notEnoughCorporations).eq(4);
    expect(validateTwoPlayerGame((model) => model.customCorporations = cardNames(4)).notEnoughCorporations).eq(0);
  });

  it('does not serialize a blocked custom corporation selection', async () => {
    const result = await serializeTwoPlayerGameSettings((model) => model.customCorporations = cardNames(3));
    expect(result.config).is.undefined;
    expect(result.alerts).is.empty;
  });

  it('ignores unknown colony names when validating', () => {
    const errors = validateTwoPlayerGame((model) => model.customColonies = ['Unknown Colony' as ColonyName]);
    expect(errors.coloniesMissingExpansions).deep.eq([]);
  });

  it('disables Create game when there is a blocking error', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const createGameButton = () => wrapper.findAllComponents({name: 'AppButton'}).find((button) => button.props('title') === 'Create game');
    expect(createGameButton()?.props('disabled')).is.false;
    expect(wrapper.find('.create-game-custom-preludes-warning').exists()).is.false;

    (wrapper.vm as any).playersCount = 2;
    (wrapper.vm as any).customCorporations = cardNames(3);
    await wrapper.vm.$nextTick();

    expect(createGameButton()?.props('disabled')).is.true;
    expect(wrapper.find('.create-game-custom-preludes-warning').exists()).is.true;
  });

  for (const run of [
    {expansion: 'deltaProject', expected: false},
    {expansion: 'prelude2', expected: true},
  ]) {
    it('updates the Prelude checkbox when enabling an expansion ' + JSON.stringify(run), async () => {
      const wrapper = shallowMount(CreateGameForm, {
        ...globalConfig,
      });
      const prelude = wrapper.get<HTMLInputElement>('#prelude-checkbox');
      expect(prelude.element.checked).eq(false);

      const expansion = wrapper.get<HTMLInputElement>(`#${run.expansion}-checkbox`);
      await expansion.setValue(true);

      expect(expansion.element.checked).eq(true);
      expect(prelude.element.checked).eq(run.expected);
    });
  }

  it('replaces a cleared escape velocity field with its default', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const model = wrapper.vm as unknown as CreateGameModel;
    model.playersCount = 2;
    model.escapeVelocityMode = true;
    model.escapeVelocityThreshold = 35;
    // A cleared number input binds as an empty string.
    model.escapeVelocityPeriod = '' as unknown as number;
    const serialized = await (wrapper.vm as any).serializeSettings();
    const config: NewGameConfig | undefined = serialized === undefined ? undefined : JSON.parse(serialized);
    expect(config?.escapeVelocity).deep.eq({
      thresholdMinutes: 35,
      bonusSectionsPerAction: 2,
      penaltyPeriodMinutes: 2,
      penaltyVPPerPeriod: 1,
    });
  });
  it('serializes AI seats and forces a training game', async () => {
    const {config} = await serializeTwoPlayerGameSettings((model) => {
      model.players[1].aiLevel = 'hard';
    });
    // The form may shuffle the seat order, so look the AI seat up instead of assuming an index.
    const aiSeat = config?.players.find((player) => player.aiLevel === 'hard');
    expect(aiSeat).is.not.undefined;
    expect(config?.noEloGame).is.true;
  });

  it('blocks a table made only of AI players', () => {
    const errors = validateTwoPlayerGame((model) => {
      model.players[0].aiLevel = 'normal';
      model.players[1].aiLevel = 'normal';
    });
    expect(errors.allAiPlayers).is.true;
  });

  it('toggleAiPlayer fills a name, enables the seat and forces no ELO', () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const model = wrapper.vm as any;
    model.playersCount = 2;
    model.players[1].name = '';
    model.toggleAiPlayer(model.players[1], 1, {target: {checked: true}});
    expect(model.players[1].aiLevel).eq('normal');
    expect(model.players[1].name).eq('AI 2');
    expect(model.noEloGame).is.true;
    expect(model.hasAiPlayers).is.true;
    // Turning the switch off drops the generated name so the form falls back to the colour default.
    model.toggleAiPlayer(model.players[1], 1, {target: {checked: false}});
    expect(model.players[1].aiLevel).is.undefined;
    expect(model.players[1].name).eq('');
  });

  it('keeps a hand-written player name when the AI switch is turned off', () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const model = wrapper.vm as any;
    model.playersCount = 2;
    model.players[1].name = 'Robo';
    model.toggleAiPlayer(model.players[1], 1, {target: {checked: true}});
    expect(model.players[1].name).eq('Robo');
    model.toggleAiPlayer(model.players[1], 1, {target: {checked: false}});
    expect(model.players[1].name).eq('Robo');
    expect(model.players[1].aiLevel).is.undefined;
  });

  it('disables Create game for a game that requires login until Test finds a login', async () => {
    const originalFetch = global.fetch;
    let profile: object = {success: true, requireLoginEnabled: true};
    global.fetch = (() => Promise.resolve(new Response(JSON.stringify(profile)))) as typeof fetch;

    try {
      const wrapper = shallowMount(CreateGameForm, {
        ...globalConfig,
      });
      const createGameButton = () => wrapper.findAllComponents({name: 'AppButton'}).find((button) => button.props('title') === 'Create game');

      wrapper.vm.experiment.auth = true;
      await wrapper.vm.testLogin();
      await wrapper.vm.$nextTick();
      expect(createGameButton()?.props('disabled')).is.true;

      profile = {success: true, requireLoginEnabled: true, user: {name: 'alice'}};
      await wrapper.vm.testLogin();
      await wrapper.vm.$nextTick();
      expect(wrapper.vm.loggedInUser).deep.eq({name: 'alice'});
      expect(createGameButton()?.props('disabled')).is.false;
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('hides player names and handicaps for a game that requires login', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    expect(wrapper.find('.create-game-player-name').exists()).is.true;
    expect(wrapper.find('.player-handicap').exists()).is.true;
    expect(wrapper.find('#requiresDiscordLogin-checkbox').exists()).is.false;

    wrapper.vm.requireLoginEnabled = true;
    wrapper.vm.experiment.auth = true;
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.create-game-player-name').exists()).is.false;
    expect(wrapper.find('.player-handicap').exists()).is.false;
    expect(wrapper.find('#requireLogin-checkbox').exists()).is.true;
  });

  it('sends canonical experiment.auth instead of the legacy login flag', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    const vm = wrapper.vm as any;
    vm.playersCount = 2;
    vm.requireLoginEnabled = true;
    vm.loggedInUser = {name: 'alice'};
    vm.experiment.auth = true;
    vm.players[0].discordId = 'not-a-snowflake';
    await wrapper.vm.$nextTick();

    expect(vm.getDiscordIdError(vm.players[0])).eq('');
    const payload = JSON.parse(await vm.serializeSettings());
    expect(payload.experiment).deep.eq({auth: true});
    expect(payload.requiresDiscordLogin).is.false;
  });

  for (const run of [
    {selector: '#prelude-checkbox', option: 'twoCorpsVariant'},
    {selector: '#venusNext-checkbox', option: 'altVenusBoard'},
  ] as const) {
    it('turns an option off with its expansion ' + JSON.stringify(run), async () => {
      const wrapper = shallowMount(CreateGameForm, {
        ...globalConfig,
      });
      const expansion = wrapper.get<HTMLInputElement>(run.selector);
      await expansion.setValue(true);
      wrapper.vm[run.option] = true;
      await wrapper.vm.$nextTick();
      expect(wrapper.vm.newGameConfig[run.option]).is.true;

      await expansion.setValue(false);
      expect(wrapper.vm[run.option]).is.false;
      expect(wrapper.vm.newGameConfig[run.option]).is.false;
    });
  }

  it('creates a MarsBot game', async () => {
    const wrapper = shallowMount(CreateGameForm, {
      ...globalConfig,
    });
    await wrapper.find('#automa-radio').setValue(true);
    expect(wrapper.vm.validationErrors.notPlayableByMarsBot).is.empty;
    await wrapper.find('#draft-checkbox').setValue(true);
    expect(wrapper.vm.validationErrors.notPlayableByMarsBot).deep.eq(['Draft variant']);

    await wrapper.find('#draft-checkbox').setValue(false);
    expect(wrapper.vm.validationErrors.notPlayableByMarsBot).is.empty;
    const config = await wrapper.vm.serializeSettings();
    expect(JSON.parse(config!).automa.enabled).is.true;

    const settings = wrapper.vm.lastGameSettings;
    const restored = shallowMount(CreateGameForm, {...globalConfig});
    restored.vm.applySettings(settings, {preserveAsyncGame: true, preserveBotGame: true});
    await restored.vm.$nextTick();
    expect(restored.vm.playersChoice).eq('automa');
    expect(restored.vm.validationErrors.notPlayableByMarsBot).is.empty;
  });

  for (const run of [
    {choice: '1', expected: {players: 1, automa: false}},
    {choice: 'automa', expected: {players: 1, automa: true}},
    {choice: '2', expected: {players: 2, automa: false}},
  ] as const) {
    it('picks the number of players ' + JSON.stringify(run), async () => {
      const wrapper = shallowMount(CreateGameForm, {
        ...globalConfig,
      });
      // Starts from the other kind of game, so that MarsBot has to come or go.
      wrapper.vm.automa = !run.expected.automa;
      await wrapper.vm.$nextTick();

      await wrapper.find(`[id="${run.choice}-radio"]`).setValue(true);

      expect(wrapper.vm.newGameConfig.players).has.length(run.expected.players);
      expect(wrapper.vm.newGameConfig.automa?.enabled).eq(run.expected.automa);
    });
  }
});

