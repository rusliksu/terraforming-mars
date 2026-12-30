import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import CardImpactPanel from '@/client/components/cardImpact/CardImpactPanel.vue';
import {CardImpactLine} from '@/common/models/CardImpact';
import {Tag} from '@/common/cards/Tag';
import {CardName} from '@/common/cards/CardName';

describe('CardImpactPanel', () => {
  it('shows the discount amount and reveals the source on demand', async () => {
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {
      name: CardName.ANTS, calculatedCost: 8,
      playCost: {base: 9, changes: [{source: CardName.RESEARCH_OUTPOST, amount: -1}], rebates: []},
    }}});
    try {
      expect(wrapper.get('[data-test="price-change"]').text()).eq('−1');
      expect(wrapper.text()).not.contains('Research Outpost');
      await wrapper.get('.project-cost .tag-buffs-toggle').trigger('pointerenter', {pointerType: 'mouse'});
      const row = document.querySelector('.tag-buffs-popup .tag-buffs-row');
      expect(row?.querySelector('.tag-buffs-source')?.textContent).eq('Research Outpost');
      expect(row?.querySelector('.card-resource-money')?.textContent).eq('-1');
      expect(row?.querySelector('.tag-cards, .tag-buffs-condition, .tag-buffs-separator')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('renders nothing without impact', () => {
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {name: CardName.ANTS}}});
    expect(wrapper.find('.card-impact').exists()).is.false;
  });

  it('skips the price strip for a resource-only rebate and preserves the card impact', async () => {
    const card = {name: CardName.GREENHOUSES, calculatedCost: 6, playCost: {base: 6, changes: [], rebates: [
      {source: CardName.VIRAL_ENHANCERS, resources: [{resource: 'plants' as const, amount: 1}]},
    ]}};
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card}});
    try {
      expect(wrapper.find('.card-impact-frame').exists()).is.false;
      const impact: Array<CardImpactLine> = [
        {basis: {type: 'count', count: {kind: 'cities', where: 'everywhere', count: 2}}, gains: [{resource: 'plants', amount: 2}]},
      ];
      await wrapper.setProps({card: {...card, impact}});
      expect(wrapper.get('.card-impact-result').text()).contains('+2');
      expect(wrapper.find('[data-test="project-cost-preview"]').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('shows surplus credits after a free play and keeps non-credit gains out of the total', async () => {
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {
      name: CardName.TECHNOLOGY_DEMONSTRATION, calculatedCost: 0,
      playCost: {base: 5, changes: [{source: CardName.EARTH_CATAPULT, amount: -2}, {source: CardName.QUANTUM_EXTRACTOR, amount: -2},
        {source: CardName.SPACE_STATION, amount: -2}], rebates: [
        {source: CardName.MEDIA_GROUP, resources: [{resource: 'megacredits', amount: 3}]},
        {source: CardName.OPTIMAL_AEROBRAKING, resources: [{resource: 'megacredits', amount: 3}, {resource: 'heat', amount: 3}]},
      ]},
    }}});
    try {
      expect(wrapper.get('[data-test="price-change"]').text()).eq('−5');
      expect(wrapper.get('[data-test="pay-now"]').text()).eq('0');
      expect(wrapper.get('[data-test="net-cost"]').text()).eq('+6');
      expect(wrapper.text()).contains('Net gain');
      expect(wrapper.find('[data-test="return-heat"]').exists()).is.false;
      expect(wrapper.find('[data-test="return-megacredits"]').exists()).is.false;
      expect(wrapper.text().match(/\+6/g)).has.length(1);
      expect(wrapper.text()).not.contains('Optimal Aerobraking');
      await wrapper.get('.tag-buffs-toggle:has([data-test="net-cost"])').trigger('pointerenter', {pointerType: 'mouse'});
      expect(document.querySelectorAll('.tag-buffs-popup .card-resource-money')).has.length(2);
      expect(document.querySelector('.tag-buffs-popup .card-resource-heat')).eq(null);
      expect(document.querySelector('.tag-buffs-popup')?.textContent).contains('Optimal Aerobraking');
    } finally {
      wrapper.unmount();
    }
  });

  it('groups payouts from the same source and shows the minimum base cost as a condition', async () => {
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {
      name: CardName.ECOLOGY_RESEARCH, calculatedCost: 21, playCost: {base: 21, changes: [], rebates: [
        {source: CardName.CREDICOR, resources: [{resource: 'megacredits', amount: 4}]},
        {source: CardName.SPLICE, resources: [{resource: 'megacredits', amount: 2}]},
        {source: CardName.SPLICE, resources: [{resource: 'megacredits', amount: 2}]},
      ]},
    }}});
    try {
      const gain = wrapper.get('[data-test="return-megacredits"]');
      expect(gain.text()).eq('+8');
      await wrapper.get('.tag-buffs-toggle:has([data-test="return-megacredits"])').trigger('focus');
      const rows = document.querySelectorAll('.tag-buffs-row');
      expect(rows).has.length(2);
      expect(rows[0].querySelector('.tag-buffs-condition')?.textContent).eq('≥20');
      expect(rows[1].querySelector('.card-resource-money')?.textContent).eq('4');
    } finally {
      wrapper.unmount();
    }
  });

  it('shows an increased price and accounts separately for the Reds payment', () => {
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {
      name: CardName.OPEN_CITY, calculatedCost: 26, additionalProjectCosts: {redsCost: 3},
      playCost: {base: 23, changes: [{source: CardName.BLOCKHOUSE, amount: 3}], rebates: []},
    }}});
    expect(wrapper.get('[data-test="price-change"]').text()).eq('+3');
    expect(wrapper.get('[data-test="pay-now"]').text()).eq('26');
    expect(wrapper.get('[data-test="net-cost"]').text()).eq('29');
  });

  it('shows basis and result, production on its own area', () => {
    const impact: Array<CardImpactLine> = [{
      basis: {type: 'count', count: {kind: 'tag', tag: Tag.PLANT, own: 2, wild: 1, self: 0, others: false}},
      gains: [{resource: 'plants', amount: 3, production: true}],
    }];
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {name: CardName.ANTS, impact}}});
    expect(wrapper.findAll('.card-impact-line')).has.length(1);
    expect(wrapper.find('.card-impact-basis').text()).contains('2').and.contains('+ 1');
    expect(wrapper.find('.tag-wild').exists()).is.true;
    expect(wrapper.find('.log-effect--production').text()).eq('+3');
  });

  it('lists attack targets as player color chips with the name as tooltip', () => {
    const impact: Array<CardImpactLine> = [{
      basis: {type: 'attack', resource: 'plants', max: 8},
      gains: [],
      targets: [
        {player: {color: 'green', name: 'Green'}, amount: 5},
        {player: {color: 'blue', name: 'Blue'}, amount: 0, protected: true},
      ],
    }];
    const wrapper = mount(CardImpactPanel, {...globalConfig, props: {card: {name: CardName.DEIMOS_DOWN, impact}}});
    const chips = wrapper.findAll('.card-impact-target');
    expect(chips).has.length(2);
    expect(chips[0].classes()).contains('player-bg-color-green');
    expect(chips[0].attributes('title')).eq('Green');
    expect(chips[0].text()).eq('−5');
    expect(chips[1].find('.card-impact-shield').exists()).is.true;
  });
});
