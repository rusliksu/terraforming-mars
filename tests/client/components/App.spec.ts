import {flushPromises, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {vi} from 'vitest';
import {paths} from '@/common/app/paths';
import {statusCode} from '@/common/http/statusCode';
import App from '@/client/components/App.vue';
import PlayerTimer from '@/client/components/overview/PlayerTimer.vue';
import {getLoadErrorMessage} from '@/client/utils/loadErrorMessage';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import {useFakeLocalStorage} from './FakeLocalStorage';
import {globalConfig} from './getLocalVue';
import {fakeGameOptionsModel, fakePlayerViewModel, fakePublicPlayerModel, fakeSpectatorModel, fakeTimerModel} from './testHelpers';
import {Phase} from '@/common/Phase';
import {defineComponent, nextTick, onMounted, onUnmounted} from 'vue';

const appConfig = {
  ...globalConfig,
  global: {
    ...globalConfig.global,
    // Explicit components avoid starting asynchronous imports.
    stubs: {
      StartScreen: {template: '<div data-test="start-screen"></div>'},
      MapLibrary: {template: '<div data-test="map-library"></div>'},
    },
  },
};

describe('App', () => {
  const originalFetch = global.fetch;
  const storage = useFakeLocalStorage();

  // A reused worker can still have Wrybit enabled in memory after the tab storage was cleared.
  beforeEach(() => PreferencesManager.resetForTest());

  afterEach(async () => {
    await vi.dynamicImportSettled();
    global.fetch = originalFetch;
    vi.useRealTimers();
    window.history.replaceState({}, '', '/');
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(App, globalConfig);
    expect(wrapper.exists()).to.be.true;
  });

  it('routes / to the start screen', async () => {
    history.pushState({}, '', '/');
    const wrapper = shallowMount(App, appConfig);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-test="start-screen"]').exists()).to.be.true;
  });

  it('routes /map-library to the map-library screen', async () => {
    history.pushState({}, '', '/map-library');
    const wrapper = shallowMount(App, appConfig);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-test="map-library"]').exists()).to.be.true;
  });

  it('returns the classic viewport to classic screens after a responsive page', async () => {
    const viewport = document.createElement('meta');
    viewport.setAttribute('name', 'viewport');
    viewport.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
    document.head.append(viewport);
    history.pushState({}, '', '/map-library');
    const wrapper = shallowMount(App, appConfig);
    try {
      await flushPromises();
      await wrapper.vm.$nextTick();
      await wrapper.vm.$nextTick();
      expect(viewport.getAttribute('content')).eq('width=1260, user-scalable=1');
    } finally {
      wrapper.unmount();
      viewport.remove();
    }
  });

  it('restarts the visible timer when a refreshed player view starts the next turn', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-12T12:00:00Z'));
    let mounts = 0;
    let unmounts = 0;
    const PlayerHomeStub = defineComponent({
      components: {PlayerTimer},
      props: {
        playerView: {type: Object, required: true},
      },
      setup() {
        onMounted(() => mounts++);
        onUnmounted(() => unmounts++);
      },
      template: '<div data-test="player-home-stub">{{playerView.runId}}<PlayerTimer :timer="playerView.thisPlayer.timer" :live="true" /></div>',
    });
    const wrapper = shallowMount(App, {
      global: {
        ...globalConfig.global,
        stubs: {PlayerHome: PlayerHomeStub, PlayerTimer: false},
      },
    });
    const timer = {...fakeTimerModel(), afterFirstAction: true, running: false, sumElapsed: 10000};
    wrapper.vm.playerView = fakePlayerViewModel({
      runId: 'first-run', thisPlayer: fakePublicPlayerModel({timer}),
    });
    wrapper.vm.screen = 'player-home';
    await nextTick();

    expect(mounts).eq(1);
    expect(unmounts).eq(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find('.player-timer-seconds').text()).eq('10');

    window.history.replaceState({}, '', '/player?id=p-blue-id&noredirect');
    global.fetch = (() => Promise.resolve({
      ok: true,
      json: async () => fakePlayerViewModel({
        runId: 'second-run',
        thisPlayer: fakePublicPlayerModel({timer: {...timer, running: true, startedAt: Date.now()}}),
      }),
    })) as unknown as typeof fetch;
    wrapper.vm.updatePlayer();
    await flushPromises();
    await nextTick();

    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find('.player-timer-seconds').text()).eq('12');
    expect(mounts).eq(2);
    expect(unmounts).eq(1);
    wrapper.unmount();
  });

  it('keeps the classic player page position when the view refreshes', async () => {
    let scrollY = 0;
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
    Object.defineProperty(window, 'scrollY', {configurable: true, get: () => scrollY});
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation((_x, y) => {
      scrollY = Number(y);
    });
    const PlayerHomeStub = defineComponent({
      setup() {
        onUnmounted(() => {
          scrollY = 0;
        });
      },
      template: '<div data-test="player-home-stub"></div>',
    });
    window.history.replaceState({}, '', '/player?id=p-blue-id');
    global.fetch = (async () => ({ok: true, json: async () => fakePlayerViewModel()})) as unknown as typeof fetch;
    const wrapper = shallowMount(App, {global: {...globalConfig.global, stubs: {PlayerHome: PlayerHomeStub}}});
    try {
      await flushPromises();
      scrollY = 400;
      wrapper.vm.updatePlayer();
      await flushPromises();
      await nextTick();
      expect(scrollY).eq(400);
      expect(scrollTo.mock.calls).deep.eq([[0, 400]]);
    } finally {
      wrapper.unmount();
      scrollTo.mockRestore();
      if (originalScrollY === undefined) {
        delete (window as any).scrollY;
      } else {
        Object.defineProperty(window, 'scrollY', originalScrollY);
      }
    }
  });

  describe('My games', () => {
    const key = 'tm:elo:my-games:v1';

    async function open(path: string) {
      window.history.replaceState({}, '', path);
      global.fetch = async () => Response.json(path.startsWith('/spectator') ? fakeSpectatorModel() : fakePlayerViewModel());
      const wrapper = shallowMount(App, {global: {...globalConfig.global, stubs: {PlayerHome: true, SpectatorHome: true}}});
      await flushPromises();
      return wrapper;
    }

    it('saves only the confirmed player ID on entry and respects removal during play', async () => {
      storage().setItem(key, '["p1"]');
      const wrapper = await open('/player?id=p-blue-id&noredirect#fragment');
      expect(storage().getItem(key)).eq('["p1","p-blue-id"]');
      storage().setItem(key, '["p1"]');
      await wrapper.vm.updatePlayer();
      expect(storage().getItem(key)).eq('["p1"]');
    });

    for (const path of [
      '/spectator?id=spectator-id',
      '/player?id=p-blue-id&serverId=admin',
      '/player?id=p-other',
      '/player?id=p-blue-id&id=p-other',
    ]) {
      it('does not save ' + path, async () => {
        await open(path);
        expect(storage().getItem(key)).eq(null);
      });
    }

    for (const run of [
      {name: 'already saved', saved: '["p-blue-id"]'},
      {name: 'full', saved: JSON.stringify(Array.from({length: 30}, (_, i) => 'p' + i))},
      {name: 'unreadable', saved: 'invalid'},
    ]) {
      it('keeps the list intact when ' + run.name, async () => {
        storage().setItem(key, run.saved);
        const wrapper = await open('/player?id=p-blue-id');
        expect(wrapper.vm.screen).eq('player-home');
        expect(storage().getItem(key)).eq(run.saved);
      });
    }
  });

  it('opens a direct replay link without loading a live player or spectator model', () => {
    window.history.replaceState({}, '', '/replay?id=sreplay');
    const requests: Array<string> = [];
    global.fetch = (async (url) => {
      requests.push(String(url));
      throw new Error('Live model requested');
    }) as typeof fetch;
    const wrapper = shallowMount(App, {global: {...globalConfig.global, stubs: {ReplayHome: true}}});
    expect(wrapper.vm.screen).eq('replay');
    expect(requests).deep.eq([]);
    wrapper.unmount();
  });

  it('shows a specific message for stale game links', () => {
    expect(getLoadErrorMessage(paths.GAME, statusCode.notFound)).contains('Game not found');
  });

  it('keeps the generic message for other load failures', () => {
    expect(getLoadErrorMessage(paths.GAME, statusCode.internalServerError)).eq('Error getting game data');
  });

  it('drops legacy bot invite fragments while canonicalizing a game URL', async () => {
    window.history.replaceState({}, '', '/game?id=game-id#botTakeoverToken=shared%20invite');
    global.fetch = (async () => ({
      ok: true,
      json: async () => ({
        activePlayer: 'blue',
        id: 'game-id',
        name: 'Invite smoke',
        phase: Phase.ACTION,
        players: [{color: 'blue', id: 'p-blue', isBotControlled: false, isSurrendered: false, name: 'Blue'}],
        spectatorId: 's-spectator',
        gameOptions: fakeGameOptionsModel(),
        lastSoloGeneration: 14,
        expectedPurgeTimeMs: 0,
      }),
    })) as unknown as typeof fetch;

    const wrapper = shallowMount(App, globalConfig);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(window.location.pathname + window.location.search + window.location.hash)
      .to.eq('/game?id=game-id');
    wrapper.unmount();
  });
});
