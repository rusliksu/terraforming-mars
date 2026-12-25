import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {nextTick} from 'vue';
import {globalConfig} from '../getLocalVue';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {TagBuff} from '@/client/components/overview/tagBuffs';
import {CardName} from '@/common/cards/CardName';

describe('TagBuffs', () => {
  const buffs: Array<TagBuff> = [{
    kind: 'trigger',
    source: CardName.VENUSIAN_ANIMALS,
    text: 'When you play a science tag, including this, add 1 animal to this card.',
  }];

  it('shows the count and expands its sources on hover', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      attachTo: document.body,
      props: {buffs, label: 'Tag effects'},
    });
    try {
      const toggle = wrapper.get('[data-test="tag-buffs-toggle"]');
      expect(toggle.text()).eq('1');
      await toggle.trigger('mouseenter');
      await nextTick();
      const popup = document.querySelector('[data-test="tag-buffs-popup"]');
      expect(popup?.textContent).contains('Venusian Animals');
      expect(popup?.textContent).contains('When you play a science tag');
      await toggle.trigger('mouseleave');
      await nextTick();
      expect(document.querySelector('[data-test="tag-buffs-popup"]')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('renders nothing without buffs', () => {
    const wrapper = mount(TagBuffs, {...globalConfig, props: {buffs: [], label: 'Tag effects'}});
    expect(wrapper.find('[data-test="tag-buffs-toggle"]').exists()).eq(false);
  });
});
