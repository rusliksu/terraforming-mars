import {shallowMount} from '@vue/test-utils';
import {nextTick, ref} from 'vue';
import {globalConfig} from '../getLocalVue';
import {expect} from 'chai';
import CardRequirementComponent from '@/client/components/card/CardRequirementComponent.vue';
import WrybitRequirement from '@/client/wrybit/visuals/card/CardRequirementComponent.vue';
import {OCEAN_REQUIREMENT_MULTIPLIER} from '@/client/components/card/cardRequirementContext';
import {Tag} from '@/common/cards/Tag';
import {Resource} from '@/common/Resource';

describe('CardRequirementComponent', () => {
  for (const [generation, max, expected] of [[1, false, 'Gen 1'], [4, false, 'Gen 4'], [6, true, 'max Gen 6']] as const) {
    it(`renders ${expected} once with its numeric boundary`, () => {
      const wrapper = shallowMount(CardRequirementComponent, {
        ...globalConfig,
        props: {requirement: {generation, count: generation, max}},
      });
      expect(wrapper.text().replace(/\s+/g, ' ').trim()).eq(expected);
      expect(wrapper.findAll('.card-item-container')).has.length(1);
    });
  }

  for (const [layout, component] of [['Classic', CardRequirementComponent], ['Wrybit', WrybitRequirement]] as const) {
    it(`scales only ocean requirements in ${layout} when the game supplies a multiplier`, async () => {
      const multiplier = ref(2);
      const wrapper = shallowMount(component, {
        ...globalConfig,
        global: {...globalConfig.global, provide: {[OCEAN_REQUIREMENT_MULTIPLIER as symbol]: multiplier}},
        props: {requirement: {oceans: 1, count: 1}},
      });
      expect(wrapper.text()).to.eq('2');
      expect(wrapper.findAll('.card-ocean--req')).to.have.length(1);

      await wrapper.setProps({requirement: {oceans: 3, count: 3, max: true}});
      expect(wrapper.text().replace(/\s+/g, '')).to.eq('max6');
      expect(wrapper.findAll('.card-ocean--req')).to.have.length(1);

      await wrapper.setProps({requirement: {oxygen: 8, count: 8}});
      expect(wrapper.text()).to.eq('8%');
      await wrapper.setProps({requirement: {temperature: -14, count: -14}});
      expect(wrapper.text()).to.eq('-14°C');

      await wrapper.setProps({requirement: {oceans: 3, count: 3}});
      expect(wrapper.text()).to.eq('6');
      multiplier.value = 1;
      await nextTick();
      expect(wrapper.text()).to.eq('');
      expect(wrapper.findAll('.card-ocean--req')).to.have.length(3);
    });
  }

  it('renders temperature requirement', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {temperature: -14, count: -14},
      },
    });
    expect(wrapper.text()).to.include('-14');
    expect(wrapper.find('.card-temperature--req').exists()).to.be.true;
  });

  it('renders tag requirement', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {tag: Tag.SCIENCE, count: 2},
      },
    });
    expect(wrapper.find('.tag-science').exists()).to.be.true;
  });

  it('renders a production requirement', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {production: Resource.TITANIUM, count: 2},
      },
    });
    expect(wrapper.find('.card-resource-titanium').exists()).to.be.true;
  });

  it('renders a plants production requirement with the singular plant icon class', () => {
    // Regression: Resource.PLANTS is 'plants', but the icon CSS class is the singular
    // 'card-resource-plant' (shared with every other plant-resource icon in the app) —
    // naively interpolating the resource value produces a nonexistent 'card-resource-plants'
    // class, rendering as a blank grey box.
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {production: Resource.PLANTS, count: 2},
      },
    });
    expect(wrapper.find('.card-resource-plant').exists()).to.be.true;
    expect(wrapper.find('.card-resource-plants').exists()).to.be.false;
  });

  it('renders a greenery-last-action requirement as a greenery tile plus an asterisk', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {greeneryLastAction: true},
      },
    });
    expect(wrapper.find('.greenery-tile').exists()).to.be.true;
    expect(wrapper.find('.card-asterix').exists()).to.be.true;
  });

  it('renders a slash between two adjacent-greeneries requirement icons', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {greeneries: 2, adjacent: true, count: 2},
      },
    });
    expect(wrapper.findAll('.greenery-tile')).to.have.length(2);
    expect(wrapper.find('.card-slash').exists()).to.be.true;
  });

  it('does not render a slash for a plain (non-adjacent) 2-greeneries requirement', () => {
    const wrapper = shallowMount(CardRequirementComponent, {
      ...globalConfig,
      props: {
        requirement: {greeneries: 2, count: 2},
      },
    });
    expect(wrapper.findAll('.greenery-tile')).to.have.length(2);
    expect(wrapper.find('.card-slash').exists()).to.be.false;
  });
});
