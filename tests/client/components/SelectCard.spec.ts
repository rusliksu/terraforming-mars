import {mount, shallowMount} from '@vue/test-utils';
import {afterEach, vi} from 'vitest';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import SelectCard from '@/client/components/SelectCard.vue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {Phase} from '@/common/Phase';
import {SelectCardModel} from '@/common/models/PlayerInputModel';
import {CardOrderStorage} from '@/client/utils/CardOrderStorage';
import {resetCardFilterState} from '@/client/wrybit/visuals/cardfilter/cardFilterState';
import {handSortState, resetHandSort} from '@/client/wrybit/visuals/cardfilter/handSort';
import {fakeGameModel, fakePlayerViewModel, fakePublicPlayerModel} from './testHelpers';
describe('SelectCard', () => {
  afterEach(() => {
    resetCardFilterState();
    sessionStorage.clear();
    resetHandSort('p-blue-id');
    CardOrderStorage.updateCardOrder('p-blue-id', {});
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

  it('toggles every card as a take/leave checkbox', async () => {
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
    const inputs = wrapper.findAll('input[type=checkbox]');
    expect(inputs).has.length(2);
    await inputs[0].setValue(true);
    expect(wrapper.vm.getData()).deep.eq([CardName.ANTS]);
    expect(inputs[1].attributes('disabled')).not.eq(undefined);
    await inputs[0].setValue(false);
    expect(wrapper.vm.getData()).deep.eq([]);
    expect(inputs[1].attributes('disabled')).eq(undefined);
    await inputs[1].setValue(true);
    expect(wrapper.vm.getData()).deep.eq([CardName.BIRDS]);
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

  it('filters hand cards, counts matches and warns about hidden selected cards', async () => {
    resetCardFilterState();
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}, {name: CardName.ASTEROID}];
    const input: SelectCardModel = {
      title: 'Select a card to keep', buttonLabel: 'Keep', type: 'card', cards, max: 2, min: 0,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: fakePlayerViewModel({cardsInHand: cards}), playerinput: input, onsave: () => {}, showsave: true, showtitle: true},
    });
    try {
      expect(wrapper.findAll('label[data-card-name]')).has.length(3);
      await wrapper.get('label[data-card-name="Ants"] input').setValue(true);
      await wrapper.get('.card-filter-bar__filter > button').trigger('click');
      const event = wrapper.findAll('.card-filter-options .card-filter-chip').find((chip) => chip.text().includes('Event'));
      expect(event).not.eq(undefined);
      await event!.trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(2);
      expect(wrapper.get('label[data-card-name="Asteroid"]').classes()).not.include('card-filter-hidden');
      expect(wrapper.get('.card-filter-bar__count').text()).eq('1/3');
      expect(wrapper.get('.card-filter-hidden-note').text()).contains('1');
      await wrapper.get('.card-filter-menu .card-filter-link').trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(0);
      expect(wrapper.find('.card-filter-hidden-note').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('shows no filter bar for cards that are not in hand or played-card actions', () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    const input: SelectCardModel = {
      title: 'Select a card', buttonLabel: 'Save', type: 'card', cards, max: 1, min: 1,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: () => {}, showsave: true, showtitle: true},
    });
    try {
      expect(wrapper.find('.card-filter-bar').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('sorts the hand from the sort menu and restores manual order', async () => {
    const view = fakePlayerViewModel({cardsInHand: [{name: CardName.ASTEROID}, {name: CardName.ANTS}, {name: CardName.BIRDS}]});
    CardOrderStorage.updateCardOrder(view.id, {});
    resetHandSort(view.id);
    const cards = [...view.cardsInHand];
    const input: SelectCardModel = {
      title: 'Select a card to keep', buttonLabel: 'Keep', type: 'card', cards, max: 1, min: 1,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: view, playerinput: input, onsave: () => {}, showsave: true, showtitle: true},
    });
    try {
      const names = () => wrapper.findAllComponents(Card).map((card) => card.props('card').name);
      expect(names()).deep.eq([CardName.ASTEROID, CardName.ANTS, CardName.BIRDS]);
      await wrapper.get('.card-sort__more').trigger('click');
      const costRow = wrapper.findAll('.card-sort-menu__row').find((row) => row.text().includes('Cost'));
      expect(costRow).not.eq(undefined);
      await costRow!.findAll('button')[0].trigger('click');
      expect(names()).deep.eq([CardName.ANTS, CardName.BIRDS, CardName.ASTEROID]);
      expect(handSortState(view.id).sortOrder).deep.eq({key: 'cost', reversed: false});
      await wrapper.get('.card-sort__manual').trigger('click');
      expect(names()).deep.eq([CardName.ASTEROID, CardName.ANTS, CardName.BIRDS]);
    } finally {
      wrapper.unmount();
      CardOrderStorage.updateCardOrder(view.id, {});
      resetHandSort(view.id);
    }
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

  it('keeps single-card selection working with an active filter and sort', async () => {
    resetCardFilterState();
    resetHandSort('p-blue-id');
    CardOrderStorage.updateCardOrder('p-blue-id', {});
    const cards = [{name: CardName.ASTEROID}, {name: CardName.ANTS}, {name: CardName.BIRDS}];
    const view = fakePlayerViewModel({cardsInHand: cards});
    const input: SelectCardModel = {
      title: 'Select a card to keep', buttonLabel: 'Keep', type: 'card', cards, max: 1, min: 1,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
    };
    const save = vi.fn();
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      props: {playerView: view, playerinput: input, onsave: save, showsave: true, showtitle: true},
    });
    try {
      const names = () => wrapper.findAllComponents(Card).map((card) => card.props('card').name);
      await wrapper.get('.card-sort__more').trigger('click');
      const costRow = wrapper.findAll('.card-sort-menu__row').find((row) => row.text().includes('Cost'));
      await costRow!.findAll('button')[0].trigger('click');
      expect(names()).deep.eq([CardName.ANTS, CardName.BIRDS, CardName.ASTEROID]);
      await wrapper.get('label[data-card-name="Ants"] input').setValue(true);
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS]);
      expect(wrapper.get('label[data-card-name="Birds"] input').attributes('disabled')).not.eq(undefined);
      await wrapper.get('.card-filter-bar__filter > button').trigger('click');
      const event = wrapper.findAll('.card-filter-options .card-filter-chip').find((chip) => chip.text().includes('Event'));
      await event!.trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(2);
      expect(wrapper.get('.card-filter-hidden-note').text()).contains('1');
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS]);
      await wrapper.get('.card-filter-menu .card-filter-link').trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(0);
      await wrapper.get('.select-card-actions button').trigger('click');
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ANTS]}]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps multi-card selection and its count with an active filter and sort', async () => {
    resetCardFilterState();
    resetHandSort('p-blue-id');
    CardOrderStorage.updateCardOrder('p-blue-id', {});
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
      const names = () => wrapper.findAllComponents(Card).map((card) => card.props('card').name);
      await wrapper.get('.card-sort__more').trigger('click');
      const costRow = wrapper.findAll('.card-sort-menu__row').find((row) => row.text().includes('Cost'));
      await costRow!.findAll('button')[0].trigger('click');
      expect(names()).deep.eq([CardName.ANTS, CardName.BIRDS, CardName.ASTEROID]);
      await wrapper.get('label[data-card-name="Ants"] input').setValue(true);
      await wrapper.get('label[data-card-name="Birds"] input').setValue(true);
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS]);
      expect(wrapper.get('.select-card-actions button').text()).contains('Keep 2');
      await wrapper.get('.card-filter-bar__filter > button').trigger('click');
      const event = wrapper.findAll('.card-filter-options .card-filter-chip').find((chip) => chip.text().includes('Event'));
      await event!.trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(2);
      expect(wrapper.get('.card-filter-hidden-note').text()).contains('2');
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS]);
      await wrapper.get('.card-filter-menu .card-filter-link').trigger('click');
      expect(wrapper.findAll('label.card-filter-hidden')).has.length(0);
      await wrapper.get('label[data-card-name="Asteroid"] input').setValue(true);
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS, CardName.ASTEROID]);
      expect(wrapper.get('.select-card-actions button').text()).contains('Keep 3');
      await wrapper.get('.select-card-actions button').trigger('click');
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ANTS, CardName.BIRDS, CardName.ASTEROID]}]]);
    } finally {
      wrapper.unmount();
    }
  });
});
