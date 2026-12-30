import {flushPromises, mount, shallowMount} from '@vue/test-utils';
import {defineComponent} from 'vue';
import {globalConfig} from './getLocalVue';
import {expect} from 'chai';
import {afterEach, vi} from 'vitest';
import WaitingFor from '@/client/components/WaitingFor.vue';
import {RecursivePartial} from '@/common/utils/utils';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {WaitingForModel} from '@/common/models/WaitingForModel';
import {PlayerInputModel} from '@/common/models/PlayerInputModel';
import {Phase} from '@/common/Phase';
import raw_settings from '@/genfiles/settings.json';
import {PreferencesManager} from '@/client/utils/PreferencesManager';

describe('WaitingFor', () => {
  type TestNotificationOptions = {
    body?: string;
    icon?: string;
  };
  type TestNotificationPermission = 'default' | 'denied' | 'granted';
  type FakeTimeoutHandler = Parameters<typeof window.setTimeout>[0];
  const wrappers: Array<{unmount: () => void}> = [];

  function mountWaitingFor(options: any) {
    const wrapper = shallowMount(WaitingFor, {...options, global: {...options.global, renderStubDefaultSlot: true}});
    wrappers.push(wrapper);
    return wrapper;
  }

  class FakeWaitingForXHR {
    public static requests: Array<FakeWaitingForXHR> = [];

    public timeout = 0;
    public ontimeout: (() => void) | undefined;
    public method = '';
    public onerror: (() => void) | undefined;
    public onload: (() => void) | undefined;
    public response: unknown;
    public responseType = '';
    public status = 0;
    public url = '';

    public open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }

    public send() {
      FakeWaitingForXHR.requests.push(this);
    }

    public triggerError() {
      this.onerror?.();
    }

    public triggerLoad(status: number, response: unknown = undefined) {
      this.status = status;
      this.response = response;
      this.onload?.();
    }
  }

  const thisPlayer: Partial<PublicPlayerModel> = {
    color: 'red',
  };

  const playerView: RecursivePartial<PlayerViewModel> = {
    id: 'p-player-id',
    thisPlayer: thisPlayer as PublicPlayerModel,
    players: [thisPlayer as PublicPlayerModel],
    game: {
      mode: 'solo',
      phase: Phase.ACTION,
      gameAge: 1,
      undoCount: 0,
    },
  };

  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
    PreferencesManager.resetForTest();
    delete (global as any).Notification;
    delete (window as any).Notification;
    delete (global as any).XMLHttpRequest;
    delete (window as any).XMLHttpRequest;
    window.history.replaceState({}, '', '/');
  });

  it('renders player-input-factory when waitingfor is provided', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
        },
      },
      props: {
        playerView: playerView as PlayerViewModel,
        players: [thisPlayer as PublicPlayerModel],
        waitingfor: {
          type: 'option',
          title: 'test',
          buttonLabel: 'save',
        },
      },
    });
    expect(wrapper.find('.stub-pif').exists()).to.be.true;
    expect(wrapper.text()).to.not.include('Not your turn');
  });

  it('sends the current prompt identity with the answer', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
        },
      },
      props: {
        playerView: {...playerView, requestId: 'request-42'} as PlayerViewModel,
        waitingfor: {
          type: 'option',
          title: 'test',
          buttonLabel: 'save',
          promptId: 'prompt-42',
        },
      },
    });
    const requests: Array<{url: string, body: string}> = [];
    wrapper.vm.fetchPlayerInput = ((url: string, options: {body?: string}) => {
      requests.push({url, body: String(options.body ?? '')});
      return Promise.resolve() as Promise<unknown>;
    }) as typeof wrapper.vm.fetchPlayerInput;

    wrapper.vm.onsave({type: 'option'});

    expect(requests).has.length(1);
    expect(JSON.parse(requests[0].body)).deep.include({promptId: 'prompt-42', requestId: 'request-42'});
  });

  it('shows "not your turn" when waitingfor is undefined', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': true,
        },
      },
      props: {
        playerView: playerView as PlayerViewModel,
        players: [thisPlayer as PublicPlayerModel],
        waitingfor: undefined,
      },
    });
    expect(wrapper.text()).to.include('Not your turn');
  });

  it('shows a clearer pause-updates label in experimental UI', () => {
    PreferencesManager.INSTANCE.set('experimental_ui', true);

    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
        },
      },
      props: {
        playerView: playerView as PlayerViewModel,
        players: [thisPlayer as PublicPlayerModel],
        settings: raw_settings,
        waitingfor: {
          type: 'option',
          title: 'test',
          buttonLabel: 'save',
        },
      },
    });

    expect(wrapper.text()).to.include('Pause updates');
    expect(wrapper.text()).to.not.include('Suspend');
  });

  it('adds one-step undo to the main action radio options and routes it to the step reset', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          canStepBack: true,
          thisPlayer: {...thisPlayer, isActive: true},
          game: {...playerView.game, gameOptions: {undoOption: true, undoStepOption: true}},
        } as PlayerViewModel,
        waitingfor: {
          type: 'or',
          title: 'Take your next action',
          buttonLabel: 'Take action',
          options: [
            {type: 'option', title: 'Play project card', buttonLabel: 'Play'},
            {type: 'option', title: 'Undo last action', buttonLabel: 'Undo'},
          ],
        },
      },
    });
    const requests: Array<string> = [];
    wrapper.vm.fetchPlayerInput = ((url: string) => requests.push(url)) as typeof wrapper.vm.fetchPlayerInput;

    const options = (wrapper.vm as any).playerinputWithStepBack().options;
    expect(options.map((option: any) => option.title)).deep.eq([
      'Play project card',
      'Undo last action',
      'Undo one step (experimental)',
    ]);

    (wrapper.vm as any).onsavePlayerInput({type: 'or', index: 2, response: {type: 'option'}});
    expect(requests).deep.eq(['reset?id=p-player-id&mode=step']);
  });

  it('shows both undo choices below a nested prompt and routes each choice to its reset', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
          'AppButton': {props: ['title'], template: '<button>{{ title }}</button>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          canStepBack: true,
          thisPlayer: {...thisPlayer, isActive: true},
          game: {...playerView.game, gameOptions: {undoOption: true, undoStepOption: true}},
        } as PlayerViewModel,
        waitingfor: {
          type: 'card',
          title: 'Select 3 cards to discard',
          buttonLabel: 'Discard',
          cards: [],
          min: 3,
          max: 3,
        },
      },
    });
    const requests: Array<string> = [];
    wrapper.vm.fetchPlayerInput = ((url: string) => requests.push(url)) as typeof wrapper.vm.fetchPlayerInput;

    expect(wrapper.find('.wf-undo-controls').exists()).to.be.true;
    expect(wrapper.text()).to.include('Undo action');
    expect(wrapper.text()).to.include('Undo one step (experimental)');

    (wrapper.vm as any).undoChoice = 'action';
    (wrapper.vm as any).undoSelected();
    (wrapper.vm as any).undoChoice = 'step';
    (wrapper.vm as any).undoSelected();
    expect(requests).deep.eq([
      'reset?id=p-player-id',
      'reset?id=p-player-id&mode=step',
    ]);
  });

  it('shows action undo for a nested prompt when only step undo is enabled', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
          'AppButton': {props: ['title'], template: '<button>{{ title }}</button>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          canStepBack: false,
          thisPlayer: {...thisPlayer, isActive: true},
          game: {...playerView.game, gameOptions: {undoOption: false, undoStepOption: true}},
        } as PlayerViewModel,
        waitingfor: {
          type: 'projectCard',
          title: 'Select your second standard project',
          buttonLabel: 'Confirm',
          cards: [],
        },
      },
    });

    expect(wrapper.find('.wf-undo-controls').exists()).to.be.true;
    expect(wrapper.text()).to.include('Undo action');
    expect(wrapper.text()).to.not.include('Undo one step (experimental)');
  });

  it('shows action undo while the active player waits for another player', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': true,
          'AppButton': {props: ['title'], template: '<button>{{ title }}</button>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          thisPlayer: {...thisPlayer, isActive: true},
          game: {...playerView.game, phase: Phase.ACTION, gameOptions: {undoOption: true, undoStepOption: true}},
        } as PlayerViewModel,
        waitingfor: undefined,
      },
    });

    expect(wrapper.find('.wf-undo-controls').exists()).to.be.true;
    expect(wrapper.text()).to.include('Undo action');
    expect(wrapper.text()).to.not.include('Undo one step (experimental)');
  });

  it('keeps undo choices inside the main action list', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          canStepBack: true,
          thisPlayer: {...thisPlayer, isActive: true},
          game: {...playerView.game, gameOptions: {undoOption: true, undoStepOption: true}},
        } as PlayerViewModel,
        waitingfor: {
          type: 'or',
          title: 'Take your next action',
          buttonLabel: 'Take action',
          options: [{type: 'option', title: 'Play project card', buttonLabel: 'Play'}],
        },
      },
    });

    expect(wrapper.find('.wf-undo-controls').exists()).to.be.false;
  });

  it('confirms the server-issued async take-back and hides it in real time', async () => {
    const view = {...playerView, turnUndoId: 'u123', game: {...playerView.game, gameOptions: {turnBasedGame: true}}};
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {...globalConfig.global, stubs: {PlayerInputFactory: true, AppButton: {props: ['title'], template: '<button>{{ title }}</button>'}}},
      props: {playerView: view, waitingfor: undefined},
    });
    const send = vi.spyOn(wrapper.vm, 'fetchPlayerInput').mockImplementation(() => {});
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    try {
      expect(wrapper.text()).to.include('Take back last action');
      await wrapper.get('button').trigger('click');
      expect(send.mock.calls).to.have.length(0);
      await wrapper.get('button').trigger('click');
      expect(send.mock.calls).deep.eq([['reset?id=p-player-id&mode=handoff&turnUndoId=u123', {method: 'POST'}]]);
      await wrapper.setProps({playerView: {...view, game: {...view.game, gameOptions: {turnBasedGame: false}}} as PlayerViewModel});
      expect(wrapper.text()).not.to.include('Take back last action');
    } finally {
      confirm.mockRestore();
    }
  });

  it('shows research-purchase undo while waiting for other players', () => {
    const wrapper = mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': {template: '<div class="stub-pif"></div>'},
          'AppButton': {props: ['title'], template: '<button>{{ title }}</button>'},
        },
      },
      props: {
        playerView: {
          ...playerView,
          canUndoResearchPurchase: true,
          game: {...playerView.game, phase: Phase.RESEARCH},
        } as PlayerViewModel,
        waitingfor: undefined,
      },
    });
    const requests: Array<string> = [];
    wrapper.vm.fetchPlayerInput = ((url: string) => requests.push(url)) as typeof wrapper.vm.fetchPlayerInput;

    expect(wrapper.text()).to.include('Undo card purchase (experimental)');
    (wrapper.vm as any).undoResearchPurchase();
    expect(requests).deep.eq(['reset?id=p-player-id&mode=research']);
  });

  it('retries step undo after confirming the hidden-information warning', async () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const originalFetch = global.fetch;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const requests: Array<string> = [];
    (global as any).fetch = (url: string) => {
      requests.push(url);
      if (requests.length === 1) {
        return Promise.resolve({
          ok: false,
          status: 400,
          clone: () => ({
            json: () => Promise.resolve({
              id: '#undo-revealed-hidden-information',
              message: 'Hidden information warning',
            }),
          }),
        });
      }
      return new Promise(() => {});
    };

    try {
      const wrapper = mountWaitingFor({
        ...globalConfig,
        global: {
          ...globalConfig.global,
          stubs: {
            'PlayerInputFactory': true,
            'AppButton': true,
          },
        },
        props: {
          playerView: playerView as PlayerViewModel,
          waitingfor: {
            type: 'option',
            title: 'test',
            buttonLabel: 'save',
          },
        },
      });

      wrapper.vm.stepBack();
      await flushPromises();
      await vi.runOnlyPendingTimersAsync();

      expect(confirm.mock.calls).deep.eq([['Hidden information warning']]);
      expect(requests).deep.eq([
        'reset?id=p-player-id&mode=step',
        'reset?id=p-player-id&mode=step&confirmHiddenInformation=true',
      ]);
    } finally {
      (global as any).fetch = originalFetch;
    }
  });

  it('refreshes the player view after a rejected stale input', async () => {
    const originalFetch = global.fetch;
    let refreshes = 0;
    let alertCallback: () => void = () => {};
    (global as any).fetch = () => Promise.resolve({
      ok: false,
      status: 400,
      clone: () => ({
        json: () => Promise.resolve({
          id: '#unexpected-input',
          message: 'This input is no longer valid',
        }),
      }),
    });

    try {
      const wrapper = mountWaitingFor({
        ...globalConfig,
        global: {
          ...globalConfig.global,
          stubs: {
            'PlayerInputFactory': true,
          },
        },
        props: {
          playerView: playerView as PlayerViewModel,
          waitingfor: {
            type: 'option',
            title: 'test',
            buttonLabel: 'save',
          },
        },
      });
      const root = wrapper.vm.$root as any;
      root.updatePlayer = () => refreshes++;
      root.showAlert = (title: string, message: string, cb: () => void) => {
        expect(title).eq('Error with input');
        expect(message).eq('This input is no longer valid');
        alertCallback = cb;
      };

      wrapper.vm.fetchPlayerInput('player/input?id=p-player-id', {method: 'POST'});
      await new Promise((resolve) => window.setTimeout(resolve, 0));

      expect(refreshes).eq(0);
      alertCallback();
      expect(refreshes).eq(1);
    } finally {
      (global as any).fetch = originalFetch;
    }
  });

  it('resynchronizes immediately after the server restarts', async () => {
    const originalFetch = global.fetch;
    let refreshes = 0;
    let alerts = 0;
    (global as any).fetch = () => Promise.resolve({
      ok: false,
      status: 400,
      clone: () => ({
        json: () => Promise.resolve({
          id: '#invalid-run-id',
          message: 'The server has restarted. Click OK to refresh this page.',
        }),
      }),
    });

    try {
      const wrapper = mountWaitingFor({
        ...globalConfig,
        global: {
          ...globalConfig.global,
          stubs: {
            'PlayerInputFactory': true,
          },
        },
        props: {
          playerView: playerView as PlayerViewModel,
          waitingfor: {
            type: 'option',
            title: 'test',
            buttonLabel: 'save',
          },
        },
      });
      const root = wrapper.vm.$root as any;
      root.updatePlayer = () => refreshes++;
      root.showAlert = () => alerts++;

      wrapper.vm.fetchPlayerInput('player/input?id=p-player-id', {method: 'POST'});
      await new Promise((resolve) => window.setTimeout(resolve, 0));

      expect(refreshes).eq(1);
      expect(alerts).eq(0);
    } finally {
      (global as any).fetch = originalFetch;
    }
  });

  function mountForNotification() {
    PreferencesManager.INSTANCE.set('enable_sounds', false);
    return mountWaitingFor({
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {
          'PlayerInputFactory': true,
        },
      },
      props: {
        playerView: playerView as PlayerViewModel,
        players: [thisPlayer as PublicPlayerModel],
        settings: raw_settings,
        waitingfor: {
          type: 'option',
          title: 'test',
          buttonLabel: 'save',
        },
      },
    });
  }

  it('shows a notification after permission is granted', async () => {
    const notifications: Array<{title: string, options: TestNotificationOptions}> = [];
    let permissionRequests = 0;

    class FakeNotification {
      static permission: TestNotificationPermission = 'default';

      constructor(title: string, options: TestNotificationOptions) {
        notifications.push({title, options});
      }

      static async requestPermission(): Promise<TestNotificationPermission> {
        permissionRequests++;
        FakeNotification.permission = 'granted';
        return 'granted';
      }
    }

    (global as any).Notification = FakeNotification;
    (window as any).Notification = FakeNotification;

    const wrapper = mountForNotification();

    await wrapper.vm.notify();

    expect(permissionRequests).eq(1);
    expect(notifications).deep.eq([{
      title: 'Terraforming Mars',
      options: {
        icon: 'favicon.ico',
        body: 'It\'s your turn!',
      },
    }]);
  });

  it('handles a rejected turn notification when the native API is unavailable', async () => {
    const wrapper = mountForNotification();
    const failure = new TypeError('Notification permission denied');
    const notifications: Array<{title: string, options: TestNotificationOptions}> = [];
    const ready = Promise.resolve({
      async showNotification(title: string, options: TestNotificationOptions) {
        notifications.push({title, options});
        throw failure;
      },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      vi.stubGlobal('Notification', undefined);
      vi.stubGlobal('isSecureContext', true);
      vi.stubGlobal('navigator', {serviceWorker: {ready}});

      await wrapper.vm.notify();
      await flushPromises();

      expect(notifications).deep.eq([{
        title: 'Terraforming Mars',
        options: {
          icon: 'favicon.ico',
          body: 'It\'s your turn!',
        },
      }]);
      expect(warn.mock.calls).has.length(1);
      expect(warn.mock.calls[0]).to.include(failure);
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });

  it('retries waiting-for polling after network errors', () => {
    const originalSetTimeout = window.setTimeout;
    const originalClearTimeout = window.clearTimeout;
    const originalWarn = console.warn;
    const timeoutHandlers: Array<FakeTimeoutHandler> = [];
    const warnings: Array<unknown> = [];

    (global as any).XMLHttpRequest = FakeWaitingForXHR;
    (window as any).XMLHttpRequest = FakeWaitingForXHR;
    FakeWaitingForXHR.requests = [];
    window.history.replaceState({}, '', '/player?id=p-player-id');
    window.setTimeout = ((handler: FakeTimeoutHandler, timeout?: number) => {
      expect(timeout).eq(raw_settings.waitingForTimeout);
      timeoutHandlers.push(handler);
      return timeoutHandlers.length as unknown as ReturnType<typeof window.setTimeout>;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((timeoutId) => originalClearTimeout(timeoutId)) as typeof window.clearTimeout;
    console.warn = ((...args: Array<unknown>) => warnings.push(args.join(' '))) as typeof console.warn;

    try {
      mountWaitingFor({
        ...globalConfig,
        global: {
          ...globalConfig.global,
          stubs: {
            'PlayerInputFactory': true,
          },
        },
        props: {
          playerView: playerView as PlayerViewModel,
          players: [thisPlayer as PublicPlayerModel],
          waitingfor: undefined,
        },
      });

      expect(timeoutHandlers).has.length(1);
      (timeoutHandlers[0] as () => void)();
      expect(FakeWaitingForXHR.requests).has.length(1);
      expect(FakeWaitingForXHR.requests[0].url).eq('api/waitingfor?id=p-player-id&gameAge=1&undoCount=0');

      FakeWaitingForXHR.requests[0].triggerError();

      expect(timeoutHandlers).has.length(2);
      expect(warnings[0]).contains('Waiting-for poll failed; retrying.');
    } finally {
      window.setTimeout = originalSetTimeout;
      window.clearTimeout = originalClearTimeout;
      console.warn = originalWarn;
    }
  });

  it('retries waiting-for polling after transient server responses', () => {
    const originalSetTimeout = window.setTimeout;
    const originalClearTimeout = window.clearTimeout;
    const originalWarn = console.warn;
    const timeoutHandlers: Array<FakeTimeoutHandler> = [];
    const warnings: Array<unknown> = [];

    (global as any).XMLHttpRequest = FakeWaitingForXHR;
    (window as any).XMLHttpRequest = FakeWaitingForXHR;
    FakeWaitingForXHR.requests = [];
    window.history.replaceState({}, '', '/player?id=p-player-id');
    window.setTimeout = ((handler: FakeTimeoutHandler, timeout?: number) => {
      expect(timeout).eq(raw_settings.waitingForTimeout);
      timeoutHandlers.push(handler);
      return timeoutHandlers.length as unknown as ReturnType<typeof window.setTimeout>;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((timeoutId) => originalClearTimeout(timeoutId)) as typeof window.clearTimeout;
    console.warn = ((...args: Array<unknown>) => warnings.push(args.join(' '))) as typeof console.warn;

    try {
      mountWaitingFor({
        ...globalConfig,
        global: {
          ...globalConfig.global,
          stubs: {
            'PlayerInputFactory': true,
          },
        },
        props: {
          playerView: playerView as PlayerViewModel,
          players: [thisPlayer as PublicPlayerModel],
          waitingfor: undefined,
        },
      });

      (timeoutHandlers[0] as () => void)();
      FakeWaitingForXHR.requests[0].triggerLoad(500);

      expect(timeoutHandlers).has.length(2);
      expect(warnings[0]).contains('Received unexpected response from server (500).');
    } finally {
      window.setTimeout = originalSetTimeout;
      window.clearTimeout = originalClearTimeout;
      console.warn = originalWarn;
    }
  });

  const draftingView = (): PlayerViewModel => ({
    id: 'p-player-id',
    thisPlayer: {color: 'red'},
    players: [{color: 'red', needsToDraft: true}, {color: 'blue', needsToDraft: true}],
    game: {mode: 'multiplayer', phase: Phase.DRAFTING, gameAge: 1, undoCount: 0},
  }) as unknown as PlayerViewModel;

  function mountDrafting(playerView: PlayerViewModel) {
    return mount(WaitingFor, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {'PlayerInputFactory': {template: '<div class="stub-pif"></div>'}},
      },
      props: {
        playerView,
        waitingfor: {type: 'card', title: 'Select a card', buttonLabel: 'Select'} as PlayerInputModel,
      },
    });
  }

  function stubServer(players: Array<unknown>) {
    const fetchStub = vi.fn(async () => ({ok: true, json: async () => ({players})}) as Response);
    vi.stubGlobal('fetch', fetchStub);
    return fetchStub;
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('updates other players while drafting', async () => {
    vi.useFakeTimers();
    const updatedPlayers = [{color: 'red', needsToDraft: true}, {color: 'blue', needsToDraft: false}];
    stubServer(updatedPlayers);
    const playerView = draftingView();
    const wrapper = mountDrafting(playerView);

    await vi.advanceTimersByTimeAsync(3500);

    expect(playerView.players).deep.eq(updatedPlayers);
    expect(wrapper.find('.stub-pif').exists()).to.be.true;
  });

  it('waits for a slow poll before polling again', async () => {
    vi.useFakeTimers();
    let respond = () => {};
    const fetchStub = vi.fn(() => new Promise<Response>((resolve) => {
      respond = () => resolve({ok: true, json: async () => ({players: []})} as unknown as Response);
    }));
    vi.stubGlobal('fetch', fetchStub);
    mountDrafting(draftingView());

    await vi.advanceTimersByTimeAsync(10000);
    expect(fetchStub.mock.calls).has.length(1);

    respond();
    await vi.advanceTimersByTimeAsync(3500);
    expect(fetchStub.mock.calls).has.length(2);
  });

  it('stops polling after a client error', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchStub = vi.fn(async () => ({ok: false, status: 404, statusText: 'Not Found'}) as Response);
    vi.stubGlobal('fetch', fetchStub);
    mountDrafting(draftingView());

    await vi.advanceTimersByTimeAsync(10000);

    expect(fetchStub.mock.calls).has.length(1);
  });

  it('keeps polling after a server error', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchStub = vi.fn(async () => ({ok: false, status: 503, statusText: 'Service Unavailable'}) as Response);
    vi.stubGlobal('fetch', fetchStub);
    mountDrafting(draftingView());

    await vi.advanceTimersByTimeAsync(10000);

    expect(fetchStub.mock.calls).has.length(3);
  });

  it('does not watch other players during the action phase', async () => {
    vi.useFakeTimers();
    const fetchStub = stubServer([]);
    const playerView = draftingView();
    playerView.game.phase = Phase.ACTION;
    mountDrafting(playerView);

    await vi.advanceTimersByTimeAsync(3500);

    expect(fetchStub.mock.calls).is.empty;
  });

  const PlayerInputFactoryStub = defineComponent({name: 'PlayerInputFactory', template: '<div class="stub-pif"></div>'});

  function stubXhr() {
    const urls: Array<string> = [];
    vi.stubGlobal('XMLHttpRequest', class {
      open(_method: string, url: string) {
        urls.push(url);
      }
      send() {}
    });
    return urls;
  }

  function mountWithInput(playerView: PlayerViewModel) {
    return mount(WaitingFor, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {'PlayerInputFactory': PlayerInputFactoryStub},
      },
      props: {
        playerView,
        waitingfor: {type: 'option', title: 'test', buttonLabel: 'save'},
      },
    });
  }

  it('keeps the input mounted when the player view changes', async () => {
    const playerView = draftingView();
    playerView.game.phase = Phase.ACTION;
    const wrapper = mountWithInput(playerView);
    const input = wrapper.findComponent(PlayerInputFactoryStub).vm;

    await wrapper.setProps({playerView: {...playerView}});

    expect(wrapper.findComponent(PlayerInputFactoryStub).vm).to.eq(input);
  });

  it('starts polling when a new player view has nothing to do', async () => {
    vi.useFakeTimers();
    const urls = stubXhr();
    const playerView = draftingView();
    playerView.game.phase = Phase.ACTION;
    const wrapper = mountWithInput(playerView);

    await wrapper.setProps({playerView: {...playerView}, waitingfor: undefined});
    await vi.advanceTimersByTimeAsync(5000);

    expect(urls).has.length(1);
    expect(urls[0]).includes('api/waitingfor');
  });

  // Answers every poll the same way and counts them.
  function stubPolls(pollStatus: number, pollResponse?: WaitingForModel) {
    const polls = {count: 0};
    vi.stubGlobal('XMLHttpRequest', class {
      status = pollStatus;
      response = pollResponse;
      onload = () => {};
      open() {}
      send() {
        polls.count++;
        this.onload();
      }
    });
    return polls;
  }

  // `rootMethods` stand in for the App methods WaitingFor calls through vueRoot.
  function mountSpectator(rootMethods: Record<string, unknown>) {
    const spectator = {id: 's-spectator-id', players: [], game: {mode: 'multiplayer', phase: Phase.ACTION, gameAge: 1, undoCount: 0}};
    return mount(WaitingFor, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {'PlayerInputFactory': true}, mocks: rootMethods},
      props: {playerView: spectator as unknown as PlayerViewModel},
    });
  }

  it('retries a timed-out turn check once and handles the next update', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('XMLHttpRequest', FakeWaitingForXHR);
    FakeWaitingForXHR.requests = [];
    const requests = FakeWaitingForXHR.requests;
    const updateSpectator = vi.fn(async () => true);
    mountSpectator({updateSpectator});

    await vi.advanceTimersByTimeAsync(raw_settings.waitingForTimeout);
    expect(requests[0].timeout).eq(5000);
    requests[0].ontimeout?.();
    expect(requests).has.length(1);

    await vi.advanceTimersByTimeAsync(raw_settings.waitingForTimeout);
    expect(requests.map((request) => request.method)).deep.eq(['GET', 'GET']);
    expect(requests[1].url).eq(requests[0].url);
    requests[1].triggerLoad(200, {result: 'REFRESH', waitingFor: []});
    expect(updateSpectator.mock.calls).has.length(1);
  });

  it('keeps polling after a failed refresh', async () => {
    vi.useFakeTimers();
    const polls = stubPolls(200, {result: 'REFRESH', waitingFor: []});
    // The spectator fetch fails, so the view never changes.
    mountSpectator({updateSpectator: async () => false});

    await vi.advanceTimersByTimeAsync(2500);

    expect(polls.count).eq(2);
  });

  it('retries failed polls quietly before alerting', async () => {
    vi.useFakeTimers();
    const polls = stubPolls(502);
    const showAlert = vi.fn();
    mountSpectator({showAlert});

    await vi.advanceTimersByTimeAsync(5500);
    expect(polls.count).eq(5);
    expect(showAlert.mock.calls).is.empty;

    await vi.advanceTimersByTimeAsync(30000);
    expect(showAlert.mock.calls).has.length(1);
  });

  it('fetches the player once when a poll is forbidden', async () => {
    vi.useFakeTimers();
    const polls = stubPolls(403);
    const updatePlayer = vi.fn(async () => false);
    const playerView = draftingView();
    playerView.game.phase = Phase.ACTION;
    mount(WaitingFor, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {'PlayerInputFactory': true}, mocks: {updatePlayer}},
      props: {playerView},
    });

    await vi.advanceTimersByTimeAsync(5500);

    expect(updatePlayer.mock.calls).has.length(1);
    expect(polls.count).eq(1);
  });

  it('fetches the player instead of alerting when an input is forbidden', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ok: false, status: 403, statusText: 'Forbidden'}) as Response));
    const updatePlayer = vi.fn(async () => false);
    const showAlert = vi.fn();
    const playerView = draftingView();
    playerView.game.phase = Phase.ACTION;
    const wrapper = mount(WaitingFor, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {'PlayerInputFactory': PlayerInputFactoryStub},
        mocks: {updatePlayer, showAlert, isServerSideRequestInProgress: false},
      },
      props: {playerView, waitingfor: {type: 'option', title: 'test', buttonLabel: 'save'}},
    });

    wrapper.vm.onsave({type: 'option'});
    await flushPromises();

    expect(updatePlayer.mock.calls).has.length(1);
    expect(showAlert.mock.calls).is.empty;
  });
});
