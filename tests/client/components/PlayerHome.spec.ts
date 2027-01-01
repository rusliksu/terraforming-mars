import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import PlayerHome from '@/client/components/PlayerHome.vue';
import CardSortButtons from '@/client/components/CardSortButtons.vue';
import SortableCards from '@/client/components/SortableCards.vue';
import {fakeGameModel, fakeGameOptionsModel, fakePlayerViewModel, fakePublicPlayerModel} from './testHelpers';
import {useFakeLocalStorage} from './FakeLocalStorage';
import {CardName} from '@/common/cards/CardName';
import raw_settings from '@/genfiles/settings.json';
import {Phase} from '@/common/Phase';
import StackedCards from '@/client/components/StackedCards.vue';
import {CardType} from '@/common/cards/CardType';
import {CardModel} from '@/common/models/CardModel';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import WaitingFor from '@/client/components/WaitingFor.vue';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {RecursivePartial} from '@/common/utils/utils';
import {vi} from 'vitest';
import HotkeyHelpDialog from '@/client/components/hotkeys/HotkeyHelpDialog.vue';

describe('PlayerHome', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  useFakeLocalStorage();

  beforeEach(() => {
    PreferencesManager.resetForTest();
    Element.prototype.scrollIntoView = vi.fn();
    window.history.replaceState({}, '', '/player?id=p-blue-id');
  });

  afterEach(() => {
    PreferencesManager.resetForTest();
    Element.prototype.scrollIntoView = originalScrollIntoView;
    window.history.replaceState({}, '', '/player?id=p-blue-id');
  });

  function mountPlayerHome(phase: Phase = Phase.ACTION, playerOverrides = {}, multiplayer = true, viewOverrides: RecursivePartial<PlayerViewModel> = {}) {
    const thisPlayer = fakePublicPlayerModel({
      tableau: [{name: 'Copper'}] as any,
      ...playerOverrides,
    });
    const players = multiplayer ? [thisPlayer, fakePublicPlayerModel({id: 'p-red-id' as any, color: 'red', name: 'red'})] : [thisPlayer];
    return shallowMount(PlayerHome, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {InputHost: false}},
      parentComponent: {
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
        },
      },
      props: {
        playerView: fakePlayerViewModel({
          game: fakeGameModel({gameId: 'game-id-123', phase}),
          players,
          thisPlayer,
          ...viewOverrides,
        }),
        settings: raw_settings,
      },
    });
  }

  it('mounts without errors', () => {
    expect(mountPlayerHome().exists()).to.be.true;
  });

  it('pauses card hover effects between mouse wheel ticks', () => {
    const wrapper = mountPlayerHome();
    const home = wrapper.element;
    const first = document.createElement('div');
    const next = document.createElement('div');
    first.className = 'filter-div';
    next.className = 'filter-div';
    home.append(first, next);
    document.body.append(home);
    vi.useFakeTimers();
    try {
      next.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
      window.dispatchEvent(new Event('scroll'));
      expect(home.querySelector('[data-scroll-origin]')).is.null;
      vi.advanceTimersByTime(220);

      first.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
      first.dispatchEvent(new TransitionEvent('transitionrun', {bubbles: true, propertyName: 'transform'}));
      next.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
      window.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(160);
      expect(home.hasAttribute('data-page-scrolling')).is.true;
      next.dispatchEvent(new TransitionEvent('transitionrun', {bubbles: true, propertyName: 'transform'}));
      window.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(160);
      expect(home.hasAttribute('data-page-scrolling')).is.true;
      expect(first.hasAttribute('data-scroll-origin')).is.true;
      expect(next.hasAttribute('data-scroll-origin')).is.false;
      vi.advanceTimersByTime(100);
      expect(home.hasAttribute('data-page-scrolling')).is.false;
      expect(first.hasAttribute('data-scroll-origin')).is.false;

      PreferencesManager.INSTANCE.set('magnify_cards', false);
      window.dispatchEvent(new Event('scroll'));
      expect(home.hasAttribute('data-page-scrolling')).is.true;
      expect(home.querySelector('[data-scroll-origin]')).is.null;
      vi.advanceTimersByTime(220);
      expect(home.hasAttribute('data-page-scrolling')).is.false;
      PreferencesManager.INSTANCE.set('magnify_cards', true);
    } finally {
      wrapper.unmount();
      home.remove();
      vi.useRealTimers();
    }
    window.dispatchEvent(new Event('scroll'));
    expect(home.hasAttribute('data-page-scrolling')).is.false;
  });

  it('opens the shared hotkey help dialog with the game expansions', async () => {
    const gameOptions = fakeGameOptionsModel({expansions: {...fakeGameOptionsModel().expansions, turmoil: true}});
    const wrapper = mountPlayerHome(Phase.ACTION, {}, true, {
      game: fakeGameModel({gameId: 'game-id-123', phase: Phase.ACTION, gameOptions}),
    });
    try {
      const dialog = wrapper.findComponent(HotkeyHelpDialog);
      expect(dialog.exists()).to.be.true;
      expect(dialog.props('open')).to.equal(false);
      expect(dialog.props('expansions')).to.include('turmoil');
      const vm = wrapper.vm as unknown as {keyboardShortcutOpened: boolean};
      vm.keyboardShortcutOpened = true;
      await wrapper.vm.$nextTick();
      expect(dialog.props('open')).to.equal(true);
      dialog.vm.$emit('close');
      await wrapper.vm.$nextTick();
      expect(dialog.props('open')).to.equal(false);
    } finally {
      wrapper.unmount();
    }
  });

  it('switches layout without remounting the pending input and restores the viewport', async () => {
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=1260, user-scalable=1';
    document.head.append(viewport);
    const wrapper = mountPlayerHome(Phase.ACTION, {}, true, {waitingFor: {type: 'amount', title: 'Select amount', buttonLabel: 'Save', min: 0, max: 4, maxByDefault: false}});
    const input = wrapper.getComponent(WaitingFor).vm;
    try {
      expect(wrapper.classes()).not.include('player-home--experimental');
      PreferencesManager.INSTANCE.set('experimental_layout', true);
      await wrapper.vm.$nextTick();
      expect(wrapper.classes()).include('player-home--experimental');
      expect(viewport.content).eq('width=device-width, initial-scale=1, viewport-fit=cover');
      wrapper.getComponent({name: 'ExperimentalPlayerNavigation'}).vm.$emit('navigate', 'cards');
      await wrapper.vm.$nextTick();
      expect(wrapper.attributes('data-active-panel')).eq('cards');
      expect(wrapper.getComponent(WaitingFor).vm).eq(input);
      wrapper.get('[data-test="classic-layout"]').trigger('click');
      await wrapper.vm.$nextTick();
      expect(wrapper.classes()).not.include('player-home--experimental');
      expect(PreferencesManager.INSTANCE.values().experimental_layout).is.false;
      expect(viewport.content).eq('width=1260, user-scalable=1');
      expect(wrapper.getComponent(WaitingFor).vm).eq(input);
    } finally {
      wrapper.unmount();
      viewport.remove();
    }
  });

  it('keeps the classic canvas when a responsive page left the device viewport behind', () => {
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    document.head.append(viewport);
    const wrapper = mountPlayerHome();
    try {
      expect(viewport.content).eq('width=1260, user-scalable=1');
    } finally {
      wrapper.unmount();
      viewport.remove();
    }
  });

  it('does not render standalone surrender or bot takeover controls', () => {
    const wrapper = mountPlayerHome();
    expect(wrapper.find('[data-test="bot-takeover-control"]').exists()).is.false;
    expect(wrapper.find('[data-test="surrender-control"]').exists()).is.false;
  });

  it('keeps the players keyboard shortcut reachable in the optional layout', async () => {
    PreferencesManager.INSTANCE.set('experimental_layout', true);
    const wrapper = mountPlayerHome();
    document.body.append(wrapper.element);
    try {
      document.body.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyS', bubbles: true}));
      await wrapper.vm.$nextTick();
      expect(wrapper.attributes('data-active-panel')).eq('players');
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.calls.length).greaterThan(0);
    } finally {
      wrapper.unmount();
      wrapper.element.remove();
    }
  });

  it('opens the board for nested placement prompts and restores the viewport on unmount', async () => {
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=1260, user-scalable=1';
    document.head.append(viewport);
    PreferencesManager.INSTANCE.set('experimental_layout', true);
    const wrapper = mountPlayerHome();
    try {
      wrapper.getComponent({name: 'ExperimentalPlayerNavigation'}).vm.$emit('navigate', 'cards');
      await wrapper.setProps({playerView: fakePlayerViewModel({thisPlayer: fakePublicPlayerModel({tableau: [{name: 'Copper'}] as any}), waitingFor: {
        type: 'and', title: 'Place a tile', buttonLabel: 'Save', options: [
          {type: 'space', title: 'Select space', buttonLabel: 'Save', spaces: []},
        ],
      }})});
      expect(wrapper.attributes('data-active-panel')).eq('board');
      expect(wrapper.classes()).include('player-home--placing');
    } finally {
      wrapper.unmount();
      expect(viewport.content).eq('width=1260, user-scalable=1');
      viewport.remove();
    }
  });

  it('files effect and action cards under the active filter and counts what the filters show', () => {
    const wrapper = mountPlayerHome(Phase.ACTION, {
      tableau: [{name: 'Albedo Plants'}, {name: 'Focused Organization'}, {name: 'Micro-Mills'}] as any,
    });

    // No cards in hand, so the first counts belong to the active, automated and event filters.
    const counts = wrapper.findAll('.played-cards-count').map((el) => el.text());
    expect(counts).to.deep.eq(['2', '1', '0']);

    // Albedo Plants only has an effect and Focused Organization only has an action: both are
    // active, and neither may also stay in the automated stack.
    const automatedCards = wrapper.findComponent(StackedCards).props('cards') as Array<CardModel>;
    expect(automatedCards.map((card) => card.name)).to.deep.eq(['Micro-Mills']);
  });

  it('sort buttons sort the hand', async () => {
    // The hand only renders once the player has a tableau.
    const thisPlayer = fakePublicPlayerModel({tableau: [{name: CardName.ECOLINE}]});
    const playerView = fakePlayerViewModel({thisPlayer, players: [thisPlayer], cardsInHand: [{name: CardName.ANTS}]});
    const wrapper = shallowMount(PlayerHome, {
      ...globalConfig,
      parentComponent: {
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
        },
      },
      props: {
        playerView,
        settings: raw_settings,
      },
    });

    wrapper.findComponent(CardSortButtons).vm.$emit('update:sortOrder', {key: 'vp', reversed: false});
    await wrapper.vm.$nextTick();

    expect(wrapper.findComponent(SortableCards).props('sortOrder')).to.deep.eq({key: 'vp', reversed: false});
  });
  it('shows dynamic custom cards in the active and automated tableau sections', () => {
    const tableau: Array<CardModel> = [CardType.ACTIVE, CardType.AUTOMATED].map((type) => ({
      name: `Smoke custom ${type}` as CardName,
      customCard: {type, cost: 4, tags: [], requirements: [], metadata: {description: 'Custom effect'}, module: 'customCards', compatibility: []},
    }));
    const wrapper = mountPlayerHome(Phase.ACTION, {tableau});
    expect(wrapper.findAll('.played-cards-count').map((el) => el.text())).deep.eq(['1', '1', '0']);
    expect(wrapper.findComponent(StackedCards).props('cards')).deep.eq([tableau[1]]);
  });
});
