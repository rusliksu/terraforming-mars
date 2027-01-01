import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {vi} from 'vitest';
import {LogUpdate} from '@/common/models/LogUpdate';
import {range} from '@/common/utils/utils';
import {globalConfig as testConfig} from '../getLocalVue';
import LogPanel from '@/client/components/logpanel/LogPanel.vue';
import {fakeGameModel, fakePublicPlayerModel, fakeViewModel} from '../testHelpers';
import {Phase} from '@/common/Phase';
import {LogMessage} from '@/common/logs/LogMessage';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {LogMessageType} from '@/common/logs/LogMessageType';
import LogMessageComponent from '@/client/components/logpanel/LogMessageComponent.vue';
import {aiFeedbackState, closeAiDecision} from '@/client/components/logpanel/aiAnalysis/aiFeedbackState';
import LogGenerationList from '@/client/components/logpanel/LogGenerationList.vue';
import {CardName} from '@/common/cards/CardName';

type TestResizeObserverCallback = (entries: Array<unknown>, observer: unknown) => void;

const globalConfig = {global: {...testConfig.global, stubs: {LogSearch: false}}};

describe('LogPanel', () => {
  let originalFetch: any;
  let fetchCalls: Array<string>;
  let originalResizeObserver: any;
  let lastResizeCallback: TestResizeObserverCallback | undefined;
  let originalGetElementById: typeof document.getElementById;

  function installScrollablePanel() {
    let scrollTop = 0;
    const panel = {
      get scrollTop() {
        return scrollTop;
      },
      set scrollTop(value: number) {
        scrollTop = value;
      },
      scrollHeight: 520,
      clientHeight: 200,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({bottom: 200}),
      querySelector: () => ({} as HTMLUListElement),
      addEventListener() {},
      removeEventListener() {},
    } as unknown as HTMLElement;
    document.getElementById = ((id: string) => id === 'logpanel-scrollable' ? panel : null) as typeof document.getElementById;
    return {
      getScrollTop: () => scrollTop,
      setScrollTop: (value: number) => {
        scrollTop = value;
      },
    };
  }

  async function flushLogs(wrapper: ReturnType<typeof shallowMount>) {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();
  }

  beforeEach(() => {
    originalFetch = (global as any).fetch;
    originalResizeObserver = (global as any).ResizeObserver;
    originalGetElementById = document.getElementById.bind(document);
    fetchCalls = [];
    (global as any).fetch = (url: string) => {
      fetchCalls.push(url);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({from: 0, messages: []}),
      });
    };
    lastResizeCallback = undefined;
    (global as any).ResizeObserver = class {
      callback: TestResizeObserverCallback;
      constructor(callback: TestResizeObserverCallback) {
        this.callback = callback;
        lastResizeCallback = callback;
      }
      observe() {}
      disconnect() {}
    };
  });

  afterEach(() => {
    (global as any).fetch = originalFetch;
    (global as any).ResizeObserver = originalResizeObserver;
    document.getElementById = originalGetElementById;
  });

  it('opens the rating dialog when the hover bar emits a rating', async () => {
    const viewModel = fakeViewModel();
    (viewModel.game.gameOptions as any).aiAnalysis = true;
    const message = new LogMessage(LogMessageType.DEFAULT, 'ai line', []);
    message.id = '1.a';
    message.aiInsight = 'red';
    (global as any).fetch = (url: string) => Promise.resolve({
      ok: true,
      json: () => Promise.resolve(url.includes('api/game/logs') ? {from: 0, messages: [message]} : []),
    });
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel, color: 'blue'},
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    await wrapper.vm.$nextTick();
    wrapper.findComponent(LogMessageComponent).vm.$emit('aiRate', 'up');
    await wrapper.vm.$nextTick();
    expect(aiFeedbackState.dialog?.target.messageId).eq('1.a');
    expect(aiFeedbackState.dialog?.rating).eq('up');
    closeAiDecision();
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel(),
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('refreshes logs when the current generation gameAge changes', async () => {
    const viewModel = fakeViewModel();
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel,
        step: 0,
      },
    });

    await Promise.resolve();
    expect(fetchCalls).has.length(1);
    expect(fetchCalls[0]).includes('from=0');

    const updatedViewModel = {
      ...viewModel,
      game: {
        ...viewModel.game,
        gameAge: 1,
      },
    };

    await wrapper.setProps({viewModel: updatedViewModel, step: 1});
    await Promise.resolve();

    expect(fetchCalls).has.length(2);
    expect(fetchCalls[1]).includes('from=0');
  });

  it('shows one recent-log tab and loads the last 100 logs', async () => {
    const viewModel = fakeViewModel();
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel,
      },
    });

    await Promise.resolve();
    expect(wrapper.findComponent(LogGenerationList).exists()).is.true;
    await flushLogs(wrapper);
    expect(wrapper.vm.selectedRecentLimit).is.undefined;
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = range(120).map((i) => new LogMessage(LogMessageType.DEFAULT, String(i), []));
    wrapper.vm.selectRecentLogs();
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.selectedRecentLimit).eq(100);
    expect(wrapper.vm.filteredMessages).has.length(100);
    expect(wrapper.vm.filteredMessages[0].message).eq('20');

    expect(fetchCalls).has.length(1);
    expect(fetchCalls[0]).includes('from=0');
    expect(fetchCalls[0]).does.not.include('generation=');
  });

  it('keeps player-scoped logs on a finished player page', async () => {
    const viewModel = fakeViewModel({
      id: 'p-blue-id',
      game: fakeGameModel({
        generation: 1,
        phase: Phase.END,
        spectatorId: 's-spectatorid',
      }),
    });
    shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel,
      },
    });

    await Promise.resolve();

    expect(fetchCalls).has.length(1);
    expect(fetchCalls[0]).includes('id=p-blue-id');
    expect(fetchCalls[0]).does.not.include('id=s-spectatorid');
  });

  it('emits spaceClicked when a log message emits spaceClicked', async () => {
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel(),
      },
    });
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = [new LogMessage(LogMessageType.DEFAULT, 'Space', [])];
    await wrapper.vm.$nextTick();

    wrapper.findComponent(LogMessageComponent).vm.$emit('spaceClicked', '01');

    expect(wrapper.emitted('spaceClicked')).deep.eq([['01']]);
  });

  it('filters visible logs by selected player without requesting another view', async () => {
    const blue = fakePublicPlayerModel({color: 'blue', id: 'p-blue-id' as any, name: 'Blue'});
    const red = fakePublicPlayerModel({color: 'red', id: 'p-red-id' as any, name: 'Red'});
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel({game: fakeGameModel({mode: 'multiplayer'}), players: [blue, red]}),
      },
    });
    const generation = new LogMessage(LogMessageType.NEW_GENERATION, 'Generation ${0}', []);
    const blueMessage = new LogMessage(LogMessageType.DEFAULT, '${0} played a card', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
    ]);
    const redMessage = new LogMessage(LogMessageType.DEFAULT, 'You selected cards', [], 'p-red-id' as any);
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = [generation, blueMessage, redMessage];

    await wrapper.find('[data-test="log-player-filter-red"]').trigger('click');

    expect((wrapper.vm as any).filteredMessages).deep.eq([generation, redMessage]);
    expect(fetchCalls).has.length(1);
  });

  it('colors each player filter with that player\'s color', async () => {
    const blue = fakePublicPlayerModel({color: 'blue', id: 'p-blue-id' as any, name: 'Blue'});
    const red = fakePublicPlayerModel({color: 'red', id: 'p-red-id' as any, name: 'Red'});
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel({game: fakeGameModel({mode: 'multiplayer'}), players: [blue, red]}),
      },
    });

    expect(wrapper.find('[data-test="log-player-filter-blue"]').classes()).contains('player-bg-color-blue');
    expect(wrapper.find('[data-test="log-player-filter-red"]').classes()).contains('player-bg-color-red');
    expect(wrapper.find('[data-test="log-player-filter-all"]').classes()).does.not.contain('player-bg-color-blue');
    expect(wrapper.find('.log-panel').element.nextElementSibling).eq(wrapper.find('.log-player-filters').element);
  });

  it('navigates matches in context, respects the player filter and clears locally', async () => {
    const players = [fakePublicPlayerModel({color: 'blue', name: 'Blue'}), fakePublicPlayerModel({color: 'red', name: 'Red'})];
    const viewModel = fakeViewModel({id: 'p-search', game: fakeGameModel({mode: 'multiplayer'}), players});
    const wrapper = shallowMount(LogPanel, {...globalConfig, props: {viewModel}});
    await flushLogs(wrapper);
    const played = new LogMessage(LogMessageType.DEFAULT, '${0} played ${1}', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.CARD, value: CardName.ENERGY_SAVING},
    ]);
    const passed = new LogMessage(LogMessageType.DEFAULT, '${0} passed', [{type: LogMessageDataType.PLAYER, value: 'red'}]);
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = [played, passed];
    await wrapper.vm.$nextTick();
    await wrapper.find('input[type="search"]').setValue('  ENERGY   saving  ');
    expect(wrapper.findAllComponents(LogMessageComponent).map((row) => row.props('message'))).deep.eq([played, passed]);
    expect(wrapper.get('[role="status"]').text()).eq('1 / 1');
    expect(wrapper.findAllComponents(LogMessageComponent)[0].classes()).contains('log-match');
    await wrapper.find('[data-test="log-player-filter-red"]').trigger('click');
    expect(wrapper.findAllComponents(LogMessageComponent)).has.length(1);
    expect(wrapper.get('[role="status"]').text()).eq('0 / 0');
    expect(wrapper.find('.log-match').exists()).is.false;
    await wrapper.get('[aria-label="Clear search"]').trigger('click');
    expect(wrapper.findAllComponents(LogMessageComponent).map((row) => row.props('message'))).deep.eq([passed]);
    expect(wrapper.find('[role="status"]').exists()).eq(false);
    expect(fetchCalls).has.length(1);
    wrapper.unmount();
  });

  it('keeps ordinary action messages as separate original rows', async () => {
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel: fakeViewModel()},
    });
    const played = new LogMessage(LogMessageType.DEFAULT, 'Blue played a card', []);
    played.actionId = 'one-action';
    played.actionStart = true;
    const gained = new LogMessage(LogMessageType.DEFAULT, 'Blue gained 2 steel', []);
    gained.actionId = 'one-action';
    gained.actionEnd = true;
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = [played, gained];
    (wrapper.vm as any).selectedPlayerColor = undefined;
    await wrapper.vm.$nextTick();

    expect(wrapper.findAllComponents(LogMessageComponent)).to.have.length(2);
    expect(wrapper.find('.action-log-row').exists()).to.be.false;
  });

  it('includes the current player\'s private draft logs in their filter without requesting another view', async () => {
    const blue = fakePublicPlayerModel({color: 'blue', id: 'p-blue-id' as any, name: 'Blue'});
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel({
          game: fakeGameModel({mode: 'multiplayer'}),
          players: [blue, fakePublicPlayerModel({color: 'red', name: 'Red'})],
        }),
      },
    });
    const generation = new LogMessage(LogMessageType.NEW_GENERATION, 'Generation ${0}', []);
    const blueMessage = new LogMessage(LogMessageType.DEFAULT, '${0} played a card', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
    ]);
    const ownDraftMessage = new LogMessage(LogMessageType.DEFAULT, 'You drafted cards', [], 'p-blue-id' as any);
    await flushLogs(wrapper);
    (wrapper.vm as any).log.messages = [generation, blueMessage, ownDraftMessage];

    await wrapper.find('[data-test="log-player-filter-blue"]').trigger('click');

    expect((wrapper.vm as any).filteredMessages).deep.eq([generation, blueMessage, ownDraftMessage]);
    expect(fetchCalls).has.length(1);
  });

  it('sticks to bottom when the log list grows after render', async () => {
    const fakeList = {} as HTMLUListElement;
    let fakeScrollHeight = 480;
    const fakePanel = {
      scrollTop: 0,
      get scrollHeight() {
        return fakeScrollHeight;
      },
      clientHeight: 200,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({bottom: 200}),
      querySelector: () => fakeList,
      addEventListener() {},
      removeEventListener() {},
    } as unknown as HTMLElement;
    document.getElementById = ((id: string) => {
      if (id === 'logpanel-scrollable') {
        return fakePanel;
      }
      return null;
    }) as typeof document.getElementById;

    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel(),
      },
    });

    await Promise.resolve();
    (wrapper.vm as any).stickToBottom = true;
    (wrapper.vm as any).installAutoScrollObserver();
    expect(lastResizeCallback).to.not.equal(undefined);

    fakeScrollHeight = 640;
    lastResizeCallback?.([], {});

    expect(fakePanel.scrollTop).to.equal(640);
  });

  it('preserves scroll position on live refresh when user scrolled away from bottom', async () => {
    const fakeList = {} as HTMLUListElement;
    let fakeScrollTop = 0;
    const fakePanel = {
      get scrollTop() {
        return fakeScrollTop;
      },
      set scrollTop(value: number) {
        fakeScrollTop = value;
      },
      scrollHeight: 520,
      clientHeight: 200,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({bottom: 200}),
      querySelector: () => fakeList,
      addEventListener() {},
      removeEventListener() {},
    } as unknown as HTMLElement;
    document.getElementById = ((id: string) => {
      if (id === 'logpanel-scrollable') {
        return fakePanel;
      }
      return null;
    }) as typeof document.getElementById;

    const viewModel = fakeViewModel();
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel,
      },
    });

    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();
    fakePanel.scrollTop = 120;
    expect((wrapper.vm as any).isNearBottom()).to.equal(false);

    await wrapper.setProps({
      viewModel: {
        ...viewModel,
        game: {
          ...viewModel.game,
          gameAge: 1,
        },
      },
    });
    // Browsers can report a temporary bottom scroll position while replacing the list.
    fakePanel.scrollTop = 320;
    (wrapper.vm as any).handleScroll();
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();
    lastResizeCallback?.([], {});

    expect(fakeScrollTop).to.equal(120);
  });

  it('restores the log view after the panel is remounted', async () => {
    const panel = installScrollablePanel();

    const blue = fakePublicPlayerModel({color: 'blue', id: 'p-remount-id' as any, name: 'Blue'});
    const red = fakePublicPlayerModel({color: 'red', id: 'p-red-id' as any, name: 'Red'});
    const viewModel = fakeViewModel({
      id: 'p-remount-id',
      game: fakeGameModel({mode: 'multiplayer', generation: 3}),
      players: [blue, red],
    });
    const first = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
    });

    await Promise.resolve();
    (first.vm as any).selectedGeneration = 1;
    (first.vm as any).selectedRecentLimit = undefined;
    (first.vm as any).selectedPlayerColor = 'red';
    await first.find('input[type="search"]').setValue('Greens');
    (first.vm as any).stickToBottom = false;
    panel.setScrollTop(120);
    first.unmount();

    const second = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
    });
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await second.vm.$nextTick();

    expect((second.vm as any).selectedGeneration).eq(1);
    expect((second.vm as any).selectedRecentLimit).eq(undefined);
    expect((second.vm as any).selectedPlayerColor).eq('red');
    expect((second.find('input[type="search"]').element as HTMLInputElement).value).eq('Greens');
    expect((second.vm as any).stickToBottom).eq(false);
    expect(panel.getScrollTop()).eq(120);
    expect(fetchCalls[fetchCalls.length - 1]).includes('from=0');
  });

  it('returns to the latest unfiltered logs on demand', async () => {
    const panel = installScrollablePanel();

    const blue = fakePublicPlayerModel({color: 'blue', id: 'p-latest-id' as any, name: 'Blue'});
    const red = fakePublicPlayerModel({color: 'red', id: 'p-red-id' as any, name: 'Red'});
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel({id: 'p-latest-id', game: fakeGameModel({mode: 'multiplayer'}), players: [blue, red]}),
      },
    });
    await Promise.resolve();
    (wrapper.vm as any).selectedGeneration = 1;
    (wrapper.vm as any).selectedRecentLimit = undefined;
    (wrapper.vm as any).selectedPlayerColor = 'red';
    await wrapper.find('input[type="search"]').setValue('Greens');
    (wrapper.vm as any).stickToBottom = false;
    panel.setScrollTop(80);

    await wrapper.find('[data-test="log-latest"]').trigger('click');
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();

    expect((wrapper.vm as any).selectedGeneration).eq(-1);
    expect((wrapper.vm as any).selectedRecentLimit).eq(100);
    expect((wrapper.vm as any).selectedPlayerColor).eq(undefined);
    expect((wrapper.find('input[type="search"]').element as HTMLInputElement).value).eq('');
    expect((wrapper.vm as any).stickToBottom).eq(true);
    expect(panel.getScrollTop()).eq(520);
    expect(fetchCalls[fetchCalls.length - 1]).includes('from=0');
  });

  it('shows the scroll button only when away from the bottom', async () => {
    const panel = installScrollablePanel();
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel({id: 'p-scroll-button-id' as any}),
      },
    });
    await Promise.resolve();
    await wrapper.vm.$nextTick();

    panel.setScrollTop(0);
    (wrapper.vm as any).handleScroll();
    await wrapper.vm.$nextTick();
    expect((wrapper.vm as any).showScrollToBottomButton).is.true;

    panel.setScrollTop(320);
    (wrapper.vm as any).handleScroll();
    await wrapper.vm.$nextTick();
    expect((wrapper.vm as any).showScrollToBottomButton).is.false;
  });

  it('returns to the latest recent logs and the end of the log', async () => {
    const panel = installScrollablePanel();
    const baseViewModel = fakeViewModel({id: 'p-latest-reader' as any});
    const viewModel = {...baseViewModel, game: {...baseViewModel.game, generation: 3}};
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
    });
    await flushLogs(wrapper);

    (wrapper.vm as any).selectedGeneration = 1;
    panel.setScrollTop(80);
    await wrapper.find('[data-test="log-latest"]').trigger('click');
    await flushLogs(wrapper);

    expect((wrapper.vm as any).selectedGeneration).eq(-1);
    expect((wrapper.vm as any).selectedRecentLimit).eq(100);
    expect(fetchCalls[fetchCalls.length - 1]).includes('from=0');
    expect(panel.getScrollTop()).eq(520);
  });

  // The real app never patches an existing LogPanel's props in place: App.vue forces a
  // full unmount/remount (via a `:key` bump) on every game-state refresh. These tests
  // simulate that by unmounting and mounting a fresh instance, exactly like the app does.
  it('follows the latest recent logs across a remount when previously following', async () => {
    const baseViewModel = fakeViewModel({id: 'p-live-follower' as any});
    const viewModel = {...baseViewModel, game: {...baseViewModel.game, generation: 2}};
    const first = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
    });
    await flushLogs(first);
    // Module-level view state can be left behind by earlier tests, so explicitly
    // establish "following" mode rather than relying on the freshly-mounted default.
    (first.vm as any).showLatestLogs();
    await flushLogs(first);
    first.unmount();

    const nextViewModel = {...viewModel, game: {...viewModel.game, generation: 3}};
    const second = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel: nextViewModel},
    });
    await flushLogs(second);

    expect((second.vm as any).selectedGeneration).eq(-1);
    expect((second.vm as any).selectedRecentLimit).eq(100);
    expect(fetchCalls[fetchCalls.length - 1]).includes('from=0');
  });

  it('stays on an earlier generation when the view model updates after the player navigates away', async () => {
    const panel = installScrollablePanel();
    const baseViewModel = fakeViewModel({id: 'p-in-place-history' as any});
    const viewModel = {...baseViewModel, game: {...baseViewModel.game, generation: 3}};
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
    });
    await flushLogs(wrapper);
    wrapper.vm.selectGeneration(1);
    panel.setScrollTop(0);
    await flushLogs(wrapper);
    fetchCalls.length = 0;

    await wrapper.setProps({viewModel: {...viewModel, game: {...viewModel.game, generation: 4}}});
    await flushLogs(wrapper);

    expect((wrapper.vm as any).selectedGeneration).eq(1);
    expect(fetchCalls).has.length(1);
    expect(fetchCalls[0]).does.not.include('generation=');
  });

  for (const run of [
    {mode: 'solo', expected: 14},
    {mode: 'automa', expected: 14},
    {mode: 'multiplayer', expected: undefined},
  ] as const) {
    it('shows the last generation ' + JSON.stringify(run), () => {
      const viewModel = fakeViewModel({
        id: 'p-last-generation',
        game: fakeGameModel({mode: run.mode}),
      });
      const wrapper = shallowMount(LogPanel, {
        ...globalConfig,
        props: {viewModel},
      });

      expect(wrapper.vm.lastSoloGeneration).eq(run.expected);
    });
  }
});

const LINE_HEIGHT = 20;
const PANEL_HEIGHT = 200;
const GENERATION_2 = 30;
const GENERATION_3 = 60;

describe('Continuous game log', () => {
  let fetchCalls: Array<string>;
  let response: LogUpdate;
  let idCount = 0;

  /* Creates `count` messages. Generations 2 and 3 start at lines 30 and 60, and are 30 and `count` - 60 lines long. */
  function messages(count: number): Array<LogMessage> {
    return range(count).map((idx) => {
      const generation = {0: 1, [GENERATION_2]: 2, [GENERATION_3]: 3}[idx];
      return generation === undefined ?
        new LogMessage(LogMessageType.DEFAULT, `line ${idx}`, []) :
        new LogMessage(LogMessageType.NEW_GENERATION, 'Generation ${0}', [{type: LogMessageDataType.STRING, value: String(generation)}]);
    });
  }

  function isPanel(element: Element) {
    return element.id === 'logpanel-scrollable';
  }

  // jsdom has no layout. Every line is LINE_HEIGHT tall, in a panel at the top of the page.
  function installLayout() {
    const scrollTops = new WeakMap<Element, number>();
    const scrollHeight = (element: Element) => (element.querySelector('ul') ?? element).children.length * LINE_HEIGHT;
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(PANEL_HEIGHT);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function(this: Element) {
      return scrollHeight(this);
    });
    vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function(this: Element) {
      return scrollTops.get(this) ?? 0;
    });
    vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation(function(this: Element, value: number) {
      scrollTops.set(this, Math.max(0, Math.min(value, scrollHeight(this) - PANEL_HEIGHT)));
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function(this: Element) {
      if (isPanel(this)) {
        return new DOMRect(0, 0, 0, PANEL_HEIGHT);
      }
      const list = this.parentElement as Element;
      const panel = list.parentElement as Element;
      const idx = Array.from(list.children).indexOf(this);
      return new DOMRect(0, idx * LINE_HEIGHT - panel.scrollTop, 0, LINE_HEIGHT);
    });
  }

  async function flushLogs(wrapper: ReturnType<typeof shallowMount>) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await wrapper.vm.$nextTick();
  }

  /* Mounts a panel showing `log`. */
  async function mountPanel(log: ReadonlyArray<LogMessage>) {
    response = {from: 0, messages: log, cursor: {lines: log.length, timestamp: 1000}};
    const viewModel = fakeViewModel({
      id: `p-log-panel-${idCount++}`,
      game: fakeGameModel({generation: 3}),
    });
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {viewModel},
      attachTo: document.body,
    });
    await flushLogs(wrapper);
    return {wrapper, viewModel, panel: wrapper.find('#logpanel-scrollable')};
  }

  async function refresh({wrapper, viewModel}: Awaited<ReturnType<typeof mountPanel>>, update: LogUpdate) {
    response = update;
    await wrapper.setProps({viewModel: {...viewModel}});
    await flushLogs(wrapper);
  }

  async function scrollTo({panel}: Awaited<ReturnType<typeof mountPanel>>, line: number) {
    panel.element.scrollTop = line * LINE_HEIGHT;
    await panel.trigger('scroll');
  }

  beforeEach(() => {
    fetchCalls = [];
    installLayout();
    vi.spyOn(global, 'fetch').mockImplementation((url) => {
      fetchCalls.push(String(url));
      return Promise.resolve({ok: true, json: () => Promise.resolve(response)} as Response);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(LogPanel, {
      ...globalConfig,
      props: {
        viewModel: fakeViewModel(),
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('emits spaceClicked when a log message emits spaceClicked', async () => {
    const {wrapper} = await mountPanel(messages(1));

    await wrapper.findComponent(LogMessageComponent).vm.$emit('spaceClicked', '05');

    expect(wrapper.emitted('spaceClicked')).to.deep.eq([['05']]);
  });

  it('opens at the end of the whole log', async () => {
    const {wrapper, panel} = await mountPanel(messages(100));

    expect(fetchCalls[0]).includes('&from=0');
    expect(fetchCalls[0]).does.not.include('last');
    expect(wrapper.findAllComponents(LogMessageComponent)).has.length(100);
    expect(panel.element.scrollTop).eq(1800);
    expect(wrapper.vm.selectedGeneration).eq(3);
  });

  it('shows the scroll button only when away from the bottom', async () => {
    const mounted = await mountPanel(messages(100));
    expect(mounted.wrapper.vm.showScrollToBottomButton).is.false;

    await scrollTo(mounted, 50);
    expect(mounted.wrapper.vm.showScrollToBottomButton).is.true;

    await mounted.wrapper.find('[data-test="log-latest"]').trigger('click');
    expect(mounted.panel.element.scrollTop).eq(1800);
    expect(mounted.wrapper.vm.showScrollToBottomButton).is.false;
  });

  it('adds new messages and stays at the bottom', async () => {
    const mounted = await mountPanel(messages(100));
    await refresh(mounted, {from: 100, messages: messages(5), cursor: {lines: 105, timestamp: 2000}});

    expect(fetchCalls[1]).includes('&from=100&last=1000');
    expect(mounted.wrapper.findAllComponents(LogMessageComponent)).has.length(105);
    expect(mounted.panel.element.scrollTop).eq(1900);
  });

  it('does not move when new messages arrive while scrolled up', async () => {
    const mounted = await mountPanel(messages(100));
    await scrollTo(mounted, 10);
    await refresh(mounted, {from: 100, messages: messages(5), cursor: {lines: 105, timestamp: 2000}});

    expect(mounted.wrapper.findAllComponents(LogMessageComponent)).has.length(105);
    expect(mounted.panel.element.scrollTop).eq(200);
  });

  it('replaces the log after an undo', async () => {
    const mounted = await mountPanel(messages(100));
    await refresh(mounted, {from: 0, messages: messages(90), cursor: {lines: 90, timestamp: 900}});

    expect(mounted.wrapper.findAllComponents(LogMessageComponent)).has.length(90);
  });

  it('replaces canceled lines and sends the new cancellation count on the next refresh', async () => {
    const mounted = await mountPanel(messages(2));
    const updated = messages(3);
    updated[0].canceled = true;
    const cursor = {lines: 3, timestamp: 2000, canceled: 1};
    await refresh(mounted, {from: 0, messages: updated, cursor});
    expect(mounted.wrapper.findAllComponents(LogMessageComponent)[0].props('message').canceled).is.true;
    await refresh(mounted, {from: 3, messages: [], cursor});
    expect(fetchCalls[2]).includes('&from=3&last=2000&canceled=1');
  });

  it('ignores an update that does not start where the log ends', async () => {
    const mounted = await mountPanel(messages(100));
    await refresh(mounted, {from: 95, messages: messages(10), cursor: {lines: 105, timestamp: 2000}});

    expect(mounted.wrapper.findAllComponents(LogMessageComponent)).has.length(100);
  });

  it('keeps the log when mounted again', async () => {
    const {wrapper, viewModel} = await mountPanel(messages(100));
    wrapper.unmount();
    response = {from: 100, messages: [], cursor: {lines: 100, timestamp: 1000}};
    const wrapper2 = shallowMount(LogPanel, {...globalConfig, props: {viewModel}, attachTo: document.body});
    await flushLogs(wrapper2);

    expect(fetchCalls[1]).includes('&from=100&last=1000');
    expect(wrapper2.findAllComponents(LogMessageComponent)).has.length(100);
  });

  it('does not show one participant the log of another', async () => {
    const {wrapper, viewModel} = await mountPanel(messages(100));
    response = {from: 0, messages: messages(3), cursor: {lines: 3, timestamp: 1000}};
    await wrapper.setProps({viewModel: {...viewModel, id: 'p-someone-else'}});
    await flushLogs(wrapper);

    expect(fetchCalls[1]).includes('id=p-someone-else&from=0');
    expect(wrapper.findAllComponents(LogMessageComponent)).has.length(3);
  });

  // The panel shows 10 lines.
  for (const run of [
    {topLine: 0, expected: 1},
    {topLine: 20, expected: 1},
    {topLine: 21, expected: 2},
    {topLine: 50, expected: 2},
    {topLine: 51, expected: 3},
  ] as const) {
    it('selects the lowest generation on the screen ' + JSON.stringify(run), async () => {
      const mounted = await mountPanel(messages(100));
      await scrollTo(mounted, run.topLine);

      expect(mounted.wrapper.vm.selectedGeneration).eq(run.expected);
    });
  }

  for (const run of [
    {generation: 1, expected: 0},
    {generation: 2, expected: 600},
    {generation: 3, expected: 1200},
  ] as const) {
    it('scrolls to a clicked generation ' + JSON.stringify(run), async () => {
      const {wrapper, panel} = await mountPanel(messages(100));
      wrapper.findComponent(LogGenerationList).vm.$emit('selected', run.generation);
      await panel.trigger('scroll');

      expect(panel.element.scrollTop).eq(run.expected);
      expect(wrapper.vm.selectedGeneration).eq(run.generation);
    });
  }

  it('keeps a clicked generation selected until the next scroll', async () => {
    // Generation 2 has 1 line and generation 3 has 2, so both are in view when 2 is clicked.
    const mounted = await mountPanel([...messages(31), ...messages(62).slice(60)]);
    const {wrapper, panel} = mounted;
    expect(wrapper.vm.selectedGeneration).eq(3);

    wrapper.findComponent(LogGenerationList).vm.$emit('selected', 2);
    await panel.trigger('scroll');
    expect(wrapper.vm.selectedGeneration).eq(2);

    await scrollTo(mounted, 22);
    expect(wrapper.vm.selectedGeneration).eq(3);
  });

  it('keeps a clicked generation selected until the next message', async () => {
    const mounted = await mountPanel(messages(62));
    mounted.wrapper.findComponent(LogGenerationList).vm.$emit('selected', 2);
    await refresh(mounted, {from: 62, messages: [], cursor: {lines: 63, timestamp: 1100}});
    expect(mounted.wrapper.vm.selectedGeneration).eq(2);

    mounted.wrapper.findComponent(LogGenerationList).vm.$emit('selected', 1);
    await refresh(mounted, {from: 0, messages: messages(62).slice(25), cursor: {lines: 37, timestamp: 1200}});
    expect(mounted.wrapper.vm.selectedGeneration).eq(2);
  });

  for (const run of [
    {mode: 'solo', expected: 14},
    {mode: 'automa', expected: 14},
    {mode: 'multiplayer', expected: undefined},
  ] as const) {
    it('shows the last generation ' + JSON.stringify(run), () => {
      const viewModel = fakeViewModel({
        id: 'p-last-generation',
        game: fakeGameModel({mode: run.mode}),
      });
      const wrapper = shallowMount(LogPanel, {
        ...globalConfig,
        props: {viewModel},
      });

      expect(wrapper.vm.lastSoloGeneration).eq(run.expected);
    });
  }
});
