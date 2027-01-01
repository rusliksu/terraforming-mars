import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import FleetCardPreview from '@/client/components/overview/FleetCardPreview.vue';
import {CardName} from '@/common/cards/CardName';

describe('FleetCardPreview', () => {
  it('previews one floater without spending it and respects hidden scores', async () => {
    const cards = [
      {name: CardName.TITAN_FLOATING_LAUNCHPAD, resources: 2},
      {name: CardName.JOVIAN_LANTERNS, resources: 3},
      {name: CardName.CLOUD_TOURISM, resources: 2},
    ];
    const wrapper = mount(FleetCardPreview, {...globalConfig, props: {cards, index: 0, showPoints: true}});
    try {
      expect(wrapper.get('.card-pager-targets').text()).contains('2 → 3');
      expect(wrapper.find('.fleet-gain').exists()).eq(false);
      await wrapper.setProps({index: 1});
      expect(wrapper.get('.card-pager-targets').text()).contains('3 → 4');
      expect(wrapper.get('.fleet-gain').text()).eq('+1 VP');
      expect(wrapper.get('.card-resources-counter-number').text()).eq('3');
      await wrapper.setProps({index: 2});
      expect(wrapper.get('.fleet-gain').text()).eq('+1 VP');
      await wrapper.setProps({showPoints: false});
      expect(wrapper.find('.fleet-gain').exists()).eq(false);
      await wrapper.setProps({showPoints: true, cards: [...cards.slice(0, 2), {name: CardName.CLOUD_TOURISM, resources: 3}]});
      expect(wrapper.find('.fleet-gain').exists()).eq(false);
    } finally {
      wrapper.unmount();
    }
  });
});
