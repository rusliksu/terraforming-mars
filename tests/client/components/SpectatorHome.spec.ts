import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import SpectatorHome from '@/client/components/SpectatorHome.vue';
import {fakeGameModel, fakeGameOptionsModel, fakePublicPlayerModel} from './testHelpers';
import {Phase} from '@/common/Phase';
import HotkeyHelpDialog from '@/client/components/hotkeys/HotkeyHelpDialog.vue';

describe('SpectatorHome', () => {
  it('offers replay access only after the game ends', async () => {
    const player = fakePublicPlayerModel();
    const spectator = {
      game: fakeGameModel(), players: [player], id: 's-spectator-id' as const,
      thisPlayer: player, runId: 'run-id', color: 'neutral' as const,
    };
    const wrapper = shallowMount(SpectatorHome, {
      ...globalConfig,
      parentComponent: {
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
          updateSpectator: () => {},
        },
      } as any,
      props: {spectator},
    });
    expect(wrapper.exists()).to.be.true;
    expect(wrapper.find('a[href^="replay?"]').exists()).eq(false);
    await wrapper.setProps({spectator: {...spectator, game: fakeGameModel({phase: Phase.END})}});
    expect(wrapper.get('a[href^="replay?"]').attributes('href')).eq('replay?id=s-spectator-id');
  });

  it('opens the shared hotkey help dialog with the game expansions', async () => {
    const player = fakePublicPlayerModel();
    const gameOptions = fakeGameOptionsModel({expansions: {...fakeGameOptionsModel().expansions, colonies: true}});
    const wrapper = shallowMount(SpectatorHome, {
      ...globalConfig,
      parentComponent: {
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
          updateSpectator: () => {},
        },
      } as any,
      props: {
        spectator: {
          game: fakeGameModel({gameOptions}),
          players: [player], id: 's-spectator-id' as const, thisPlayer: player, runId: 'run-id', color: 'neutral' as const,
        },
      },
    });
    try {
      const dialog = wrapper.findComponent(HotkeyHelpDialog);
      expect(dialog.exists()).to.be.true;
      expect(dialog.props('open')).to.equal(false);
      expect(dialog.props('expansions')).to.include('colonies');
      const vm = wrapper.vm as unknown as {keyboardShortcutOpened: boolean};
      vm.keyboardShortcutOpened = true;
      await wrapper.vm.$nextTick();
      expect(dialog.props('open')).to.equal(true);
    } finally {
      wrapper.unmount();
    }
  });

  it('does not render a separate spectator hand block', () => {
    const spectatorCards = {
      cardsInHand: [{name: 'Micro-Mills'}],
      ceoCardsInHand: [],
      draftedCards: [{name: 'Earth Catapult'}],
      dealtProjectCards: [{name: 'Earth Catapult'}],
      preludeCardsInHand: [],
    } as any;
    const player = fakePublicPlayerModel({
      spectatorCards,
    });
    const wrapper = shallowMount(SpectatorHome, {
      ...globalConfig,
      parentComponent: {
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
          updateSpectator: () => {},
        },
      },
      props: {
        spectator: {
          game: fakeGameModel(),
          players: [player],
          id: 's-spectator-id',
          thisPlayer: undefined,
          runId: 'run-id',
          color: 'neutral',
        },
      },
    });

    expect(wrapper.find('.spectator-hands').exists()).eq(false);
    expect(wrapper.text()).not.contain('Drafted cards');
    expect(wrapper.text()).not.contain('Dealt project cards');
    const overview = wrapper.findComponent({name: 'PlayersOverview'});
    expect(overview.exists()).eq(true);
  });
});
