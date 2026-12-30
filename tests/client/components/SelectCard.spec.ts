import {mount, shallowMount} from '@vue/test-utils';
import {afterEach, vi} from 'vitest';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import PlayerInputFactory from '@/client/components/PlayerInputFactory.vue';
import SelectCard from '@/client/components/SelectCard.vue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {Phase} from '@/common/Phase';
import {SelectCardModel} from '@/common/models/PlayerInputModel';
import {CardOrderStorage} from '@/client/utils/CardOrderStorage';
import {fakeGameModel, fakePlayerViewModel, fakePublicPlayerModel} from './testHelpers';
describe('SelectCard', () => {
  afterEach(() => {
    sessionStorage.clear();
    CardOrderStorage.updateCardOrder('p-blue-id', {});
  });

  function choice(min: number, max: number): SelectCardModel {
    return {type: 'card', title: 'Choose', buttonLabel: 'Save', cards: [{name: CardName.WAVE_POWER}],
      min, max, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false};
  }

  function mountChoice(min = 1, max = 1) {
    const input = choice(min, max);
    const save = vi.fn();
    const wrapper = mount(SelectCard, {...globalConfig, props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: save, showsave: true}});
    return {wrapper, save, input};
  }

  it('keeps an equivalent offer but rejects a replaced pick at both save entry points', async () => {
    const {wrapper, save, input} = mountChoice();
    await wrapper.get('input').setValue(true);
    await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.WAVE_POWER}]}});
    expect(wrapper.vm.getData()).deep.eq([CardName.WAVE_POWER]);
    await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.SPONSORS}]}});
    const respond = vi.fn();
    expect(wrapper.vm.saveData(undefined, respond)).eq('invalid');
    expect(respond.mock.calls).is.empty;
    expect(wrapper.vm.canSave()).is.false;
    expect(wrapper.vm.getData()).deep.eq([]);
    await wrapper.get('input').setValue(true);
    await wrapper.get('[data-hotkey="confirm"]').trigger('click');
    expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.SPONSORS]}]]);
    wrapper.unmount();
  });

  it('blocks stale nested saves and accepts a deliberate empty selection', async () => {
    const input = choice(0, 1);
    const save = vi.fn();
    const wrapper = mount(PlayerInputFactory, {...globalConfig, props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: save, showsave: false}});
    await wrapper.get('input').setValue(true);
    await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.SPONSORS}]}});
    expect(await wrapper.vm.saveData()).eq('invalid');
    expect(save.mock.calls).is.empty;
    await wrapper.get('input').setValue(true);
    await wrapper.get('input').setValue(false);
    expect(await wrapper.vm.saveData()).eq('saved');
    expect(save.mock.calls).deep.eq([[{type: 'card', cards: []}]]);
    wrapper.unmount();
  });

  it('rejects duplicate and disabled picks even on direct submission', async () => {
    const {wrapper, save, input} = mountChoice(1, 2);
    await wrapper.setData({cards: [input.cards[0], input.cards[0]]});
    expect(wrapper.vm.saveData()).eq('invalid');
    await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.WAVE_POWER, isDisabled: true}]}});
    expect(wrapper.vm.getData()).deep.eq([]);
    await wrapper.setData({cards: input.cards});
    expect(wrapper.vm.saveData()).eq('invalid');
    expect(save.mock.calls).is.empty;
    wrapper.unmount();
  });

  it('requires explicit skip when an optional pick disappears', async () => {
    const {wrapper, save, input} = mountChoice(0, 2);
    expect(wrapper.vm.canSave()).is.true;
    await wrapper.get('input').setValue(true);
    await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.SPONSORS}]}});
    expect(wrapper.vm.saveData()).eq('invalid');
    expect(save.mock.calls).is.empty;
    await wrapper.get('[data-hotkey="cancel"]').trigger('click');
    expect(save.mock.calls).deep.eq([[{type: 'card', cards: []}]]);
    wrapper.unmount();
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Save',
          type: 'card',
          cards: [],
          max: 1,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('moves a single pick directly to another card and still allows deselection', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel({cardsInHand: cards}),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Keep',
          type: 'card',
          cards,
          max: 1,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
      },
    });

    expect(wrapper.findAll('input[type=radio]')).has.length(0);
    const inputs = wrapper.findAll<HTMLInputElement>('input[type=checkbox]');
    expect(inputs).has.length(2);
    await inputs[0].setValue(true);
    expect(wrapper.vm.getData()).deep.eq([CardName.ANTS]);
    expect(inputs[1].element.disabled).is.false;
    await inputs[1].setValue(true);
    expect(inputs.map((input) => input.element.checked)).deep.eq([false, true]);
    expect(wrapper.vm.getData()).deep.eq([CardName.BIRDS]);
    await inputs[1].setValue(false);
    expect(wrapper.vm.getData()).deep.eq([]);
    expect(wrapper.vm.canSave()).is.false;
  });

  it('keeps the confirm label without a count for an optional single card', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel({cardsInHand: cards}),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Keep',
          type: 'card',
          cards,
          max: 1,
          min: 0,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
      },
    });

    expect(wrapper.vm.buttonLabel()).eq('Keep');
    await wrapper.findAll('input[type=checkbox]')[0].setValue(true);
    expect(wrapper.vm.getData()).deep.eq([CardName.ANTS]);
    expect(wrapper.vm.buttonLabel()).eq('Keep');
  });

  it('shows your own cards last', () => {
    const me = fakePublicPlayerModel({color: 'blue', name: 'Me', tableau: [{name: CardName.ANTS}]});
    const opponent = fakePublicPlayerModel({color: 'red', name: 'Opponent', tableau: [{name: CardName.TARDIGRADES}]});
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel({thisPlayer: me, players: [me, opponent]}),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Save',
          type: 'card',
          cards: [{name: CardName.ANTS}, {name: CardName.TARDIGRADES}],
          max: 1,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: true,
          showSelectAll: false,
        },
        onsave: () => {},
      },
    });

    const cards = wrapper.findAllComponents(Card).map((card) => card.props('card').name);
    expect(cards).deep.eq([CardName.TARDIGRADES, CardName.ANTS]);
  });

  it('shows the source card intro above the selection', () => {
    const cards = [{name: CardName.ANTS}];
    const input: SelectCardModel = {
      title: `Select an option for ${CardName.OLYMPUS_CONFERENCE}`, buttonLabel: 'Select', type: 'card', cards, max: 1, min: 1,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: () => {}, showsave: true, showtitle: true},
    });
    try {
      expect(wrapper.get('.select-card-intro-name').text()).eq(CardName.OLYMPUS_CONFERENCE);
      expect(wrapper.find('.select-card-intro-card .card-container').exists()).is.true;
    } finally {
      wrapper.unmount();
    }
  });

  it('marks previous draft picks and lets the player clear a proposed replacement', async () => {
    sessionStorage.clear();
    const input: SelectCardModel = {
      title: 'Select a card to keep', buttonLabel: 'Keep', type: 'card',
      cards: [{name: CardName.ANTS}, {name: CardName.ASTEROID}, {name: CardName.BIRDS, isDisabled: true}],
      max: 1, min: 1, optional: true,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const view = fakePlayerViewModel({
      game: fakeGameModel({phase: Phase.DRAFTING}),
      draftedCards: [{name: CardName.ACQUIRED_COMPANY}, {name: CardName.BIRDS}],
      thisPlayer: fakePublicPlayerModel({needsToDraft: false}),
      waitingFor: input,
    });
    const save = vi.fn();
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: view, playerinput: input, onsave: save, showsave: true, showtitle: true},
    });
    try {
      expect(wrapper.findAll('label[data-card-name]').map((label) => label.attributes('data-card-name')))
        .deep.eq([CardName.ANTS, CardName.ASTEROID, CardName.BIRDS]);
      expect(wrapper.get('label[data-card-name="Birds"]').classes()).include('cardbox--current-pick');
      expect(wrapper.get('.current-pick-tab').text()).contains('Your pick');
      await wrapper.get('label[data-card-name="Ants"] input').setValue(true);
      expect(wrapper.get('label[data-card-name="Birds"]').classes()).include('cardbox--current-pick-replaced');
      expect(wrapper.get('.current-pick-tab').text()).eq('Previous pick');
      await wrapper.get('.current-pick-tab').trigger('click');
      expect(wrapper.vm.getData()).deep.eq([]);
      expect(wrapper.get('.current-pick-tab').text()).contains('Your pick');
      await wrapper.get('label[data-card-name="Asteroid"] input').setValue(true);
      await wrapper.get('.select-card-actions button').trigger('click');
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ASTEROID]}]]);
    } finally {
      wrapper.unmount();
      sessionStorage.clear();
    }
  });

  it('renders hand cards without filter or sort controls and keeps selection working', async () => {
    const cards = [{name: CardName.ASTEROID}, {name: CardName.ANTS}, {name: CardName.BIRDS}];
    const view = fakePlayerViewModel({cardsInHand: cards});
    const input: SelectCardModel = {
      title: 'Select cards to keep', buttonLabel: 'Keep', type: 'card', cards, max: 3, min: 2,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const save = vi.fn();
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: view, playerinput: input, onsave: save, showsave: true, showtitle: true},
    });
    try {
      expect(wrapper.find('.card-filter-bar').exists()).is.false;
      expect(wrapper.find('.card-filter-empty').exists()).is.false;
      expect(wrapper.find('.card-sort__more').exists()).is.false;
      expect(wrapper.find('.card-sort-menu').exists()).is.false;
      expect(wrapper.findAllComponents(Card).map((card) => card.props('card').name))
        .deep.eq([CardName.ASTEROID, CardName.ANTS, CardName.BIRDS]);
      await wrapper.get('label[data-card-name="Ants"] input').setValue(true);
      await wrapper.get('label[data-card-name="Birds"] input').setValue(true);
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS]);
      expect(wrapper.get('.select-card-actions button[data-hotkey="confirm"]').text()).contains('Keep 2');
      await wrapper.get('.select-card-actions button[data-hotkey="confirm"]').trigger('click');
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ANTS, CardName.BIRDS]}]]);
    } finally {
      wrapper.unmount();
    }
  });
});
