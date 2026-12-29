import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {useFakeLocalStorage} from '../FakeLocalStorage';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import {CardType} from '@/common/cards/CardType';
import {CustomCardModel} from '@/common/models/CardModel';
import {ICardRenderRoot} from '@/common/cards/render/Types';

describe('Card', () => {
  useFakeLocalStorage();

  beforeEach(() => {
    PreferencesManager.resetForTest();
  });

  afterEach(() => {
    PreferencesManager.resetForTest();
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(Card, {
      ...globalConfig,
      props: {
        card: {name: CardName.ECOLINE},
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('keeps the initial fleet on Colonial One only until played, even with no fighters left', async () => {
    const card = {name: CardName.COLONIAL_ONE, resources: 0};
    const wrapper = mount(Card, {...globalConfig, props: {card}});
    expect(wrapper.text()).to.contain('35 M€ and 1 extra trade fleet');
    expect(wrapper.find('.card-resource-trade-fleet').exists()).to.be.true;
    await wrapper.setProps({played: true});
    expect(wrapper.text()).not.to.contain('35 M€');
    expect(wrapper.find('.card-resource-trade-fleet').exists()).to.be.false;
    expect(wrapper.get('.card-corporation-box').text()).to.contain('Increase or decrease any colony tile track');
    expect(wrapper.find('.card-resource-trade').exists()).to.be.true;
    expect(wrapper.get('.card-resources-counter-number').text()).to.equal('0');
    await wrapper.setProps({card: {...card, resources: 2}});
    expect(wrapper.get('.card-resources-counter-number').text()).to.equal('2');
    await wrapper.setProps({played: false});
    expect(wrapper.text()).to.contain('35 M€ and 1 extra trade fleet');
    expect(wrapper.find('.card-resource-trade-fleet').exists()).to.be.true;
    wrapper.unmount();
  });

  it('shows Management Crisis as a loss of one TR', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.MANAGEMENT_CRISIS}}});
    const icons = wrapper.get('.card-content');
    expect(icons.findAll('.card-minus')).to.have.length(1);
    expect(icons.get('.card-res-amount').text()).to.equal('1');
    expect(icons.findAll('.card-tr')).to.have.length(1);
    expect(icons.get('.card-minus').element.compareDocumentPosition(icons.get('.card-tr').element) & Node.DOCUMENT_POSITION_FOLLOWING)
      .to.not.equal(0);
    wrapper.unmount();
  });

  it('keeps the Venus Habitat with the floater in the Negative Mass Fluids effect row', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.NEGATIVE_MASS_FLUIDS}}});
    const row = wrapper.get('.card-effect-box-row');
    expect(row.find('.card-tile-venus-cloud-city').exists()).to.be.true;
    expect(row.find('.card-resource-floater').exists()).to.be.true;
    expect(wrapper.get('.card-effect-box .card-description').text()).to.contain('Each floater');
  });

  it('keeps the Cheung Shing logo with its rebalanced effect and identity', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.CHEUNG_SHING_MARS_REBALANCED}}});
    expect(wrapper.get('.card-cheung-shing-logo').text()).to.equal('㨐');
    expect(wrapper.getComponent({name: 'CardTitle'}).props('title')).to.equal(CardName.CHEUNG_SHING_MARS_REBALANCED);
    expect(wrapper.get('.card-content').text()).to.contain('When you play a building tag, including this, you gain 3 M€.');
    wrapper.unmount();
  });

  it('shows the printed fan card title without changing its identity or tags', async () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.MARKET_MANIPULATION_CB}}});
    expect(wrapper.get('.card-title .card-title').text()).to.equal('Market Manipulation');
    expect(wrapper.getComponent({name: 'CardTitle'}).props('title')).to.equal(CardName.MARKET_MANIPULATION_CB);
    expect(wrapper.findAll('.card-tags .tag-earth')).to.have.length(1);
    await wrapper.setProps({card: {name: CardName.MARKET_MANIPULATION_CB, combinedDisplayName: 'Market Manipulation Copy'}});
    expect(wrapper.get('.card-title .card-title').text()).to.equal('Market Manipulation Copy');
    wrapper.unmount();
  });

  it('reserves space for expansion icons below the text', () => {
    for (const [name, needsSpace] of [
      [CardName.MOON_MINE_STANDARD_PROJECT_VARIANT_1, true],
      [CardName.SPACE_PORT, true],
      [CardName.MANUTECH, false], // Corporation expansion icons sit next to the logo.
      [CardName.ASTEROID, false],
    ] as const) {
      const wrapper = mount(Card, {...globalConfig, props: {card: {name}}});
      expect(wrapper.find('.bottom-padding-short').exists(), name).eq(needsSpace);
      wrapper.unmount();
    }
  });

  it('dims used action cards instead of showing a player cube in experimental UI', () => {
    PreferencesManager.INSTANCE.set('experimental_ui', true);

    const wrapper = shallowMount(Card, {
      ...globalConfig,
      props: {
        card: {name: CardName.ANTS},
        actionUsed: true,
      },
    });

    expect(wrapper.classes()).to.include('card-unavailable');
    expect(wrapper.find('.board-cube').exists()).to.eq(false);
  });

  it('renders a Custom Card Maker card via the customCard wire fallback', () => {
    const customCard: CustomCardModel = {
      type: CardType.AUTOMATED,
      cost: 12,
      tags: [],
      requirements: [],
      metadata: {description: 'Does a custom thing.', renderData: {is: 'root', rows: []} as ICardRenderRoot},
      module: 'customCards',
      compatibility: [],
    };
    const wrapper = mount(Card, {
      ...globalConfig,
      props: {
        card: {name: 'My Custom Card' as CardName, customCard},
      },
    });
    expect(wrapper.exists()).to.be.true;
    expect(wrapper.text()).to.contain('My Custom Card');
  });

  it('throws if a card is neither in the static manifest nor carries customCard fallback data', () => {
    expect(() => mount(Card, {
      ...globalConfig,
      props: {
        card: {name: 'Not A Real Card' as CardName},
      },
    })).to.throw('card not found');
  });

  it('updates when the card changes', async () => {
    const wrapper = shallowMount(Card, {
      ...globalConfig,
      props: {
        card: {name: CardName.ECOLINE},
      },
    });
    await wrapper.setProps({card: {name: CardName.ANTS}});
    expect(wrapper.vm.cardInstance.name).to.eq(CardName.ANTS);
  });
});
