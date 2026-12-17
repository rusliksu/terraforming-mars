import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import SelectCard from '@/client/components/SelectCard.vue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {fakePlayerViewModel, fakePublicPlayerModel} from './testHelpers';

describe('SelectCard', () => {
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

  it('keeps the confirm label free of the selected count', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel({cardsInHand: cards}),
        playerinput: {
          title: 'Select card(s) to buy',
          buttonLabel: 'Buy',
          type: 'card',
          cards,
          max: 2,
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

    expect(wrapper.vm.buttonLabel()).eq('Buy');
    await wrapper.findAll('input[type=checkbox]')[0].setValue(true);
    await wrapper.findAll('input[type=checkbox]')[1].setValue(true);
    expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS]);
    expect(wrapper.vm.buttonLabel()).eq('Buy');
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
});
