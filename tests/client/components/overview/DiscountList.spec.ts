import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import DiscountList from '@/client/components/overview/DiscountList.vue';
import {CardName} from '@/common/cards/CardName';
import {Resource} from '@/common/Resource';
import {Tag} from '@/common/cards/Tag';

describe('DiscountList', () => {
  it('mounts without errors', () => {
    const wrapper = shallowMount(DiscountList, {
      ...globalConfig,
      props: {
        discounts: [{source: CardName.CUTTING_EDGE_TECHNOLOGY, amount: 2, appliesTo: 'cards with requirements'}],
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('shows every rebate resource and renders tag conditions as tags', () => {
    const wrapper = shallowMount(DiscountList, {
      ...globalConfig,
      props: {
        discounts: [],
        rebates: [
          {
            source: CardName.OPTIMAL_AEROBRAKING,
            resources: [
              {resource: Resource.MEGACREDITS, amount: 3},
              {resource: Resource.HEAT, amount: 3},
            ],
            conditionTags: [Tag.SPACE, Tag.EVENT],
          },
          {
            source: CardName.MEDIA_GROUP,
            resources: [{resource: Resource.MEGACREDITS, amount: 3}],
            tag: Tag.EVENT,
          },
          {
            source: CardName.SPIRE_TECH,
            resources: [
              {resource: Resource.MEGACREDITS, amount: 1},
              {resource: Resource.TITANIUM, amount: 1},
            ],
            condition: 'At least two tags',
          },
        ],
      },
    });

    expect(wrapper.get('.rebate-title').text()).eq('Rebates after play');
    const rows = wrapper.findAll('.rebate-row');
    expect(rows).has.length(3);

    expect(rows[0].get('[data-test="rebate-resource-megacredits"]').text()).eq('+3');
    expect(rows[0].get('[data-test="rebate-resource-heat"]').text()).eq('+3');
    const conditionTags = rows[0].get('.rebate-condition-tags');
    expect(conditionTags.findAll('.discount-icon')).has.length(2);
    expect(conditionTags.find('.discount-icon.tag-space').exists()).is.true;
    expect(conditionTags.find('.discount-icon.tag-event').exists()).is.true;
    expect(conditionTags.text()).contains('Space').contains('Event');

    expect(rows[1].get('[data-test="rebate-resource-megacredits"]').text()).eq('+3');
    expect(rows[1].find('[data-test="rebate-resource-heat"]').exists()).is.false;
    expect(rows[1].find('.discount-icon.tag-event').exists()).is.true;

    expect(rows[2].get('[data-test="rebate-resource-megacredits"]').text()).eq('+1');
    expect(rows[2].get('[data-test="rebate-resource-titanium"]').text()).eq('+1');
    expect(rows[2].text()).contains('At least two tags');
  });
});
