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

  it('uses the whole icon as the trigger without an extra count', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      attachTo: document.body,
      slots: {default: '<span>Science</span>'},
      props: {buffs, label: 'Tag effects'},
    });
    try {
      const toggle = wrapper.get('.tag-buffs-toggle');
      expect(toggle.text()).eq('Science');
      await toggle.trigger('mouseenter');
      await nextTick();
      const popup = document.querySelector('[data-test="tag-buffs-popup"]');
      expect(popup?.id).eq(toggle.attributes('aria-describedby'));
      expect((popup as HTMLElement).style.left).eq('10px');
      expect(popup?.querySelectorAll('.card-container')).has.length(1);
      expect(popup?.querySelector('.card-effect-box')).not.eq(null);
      expect(popup?.textContent).contains('Venusian Animals');
      expect(popup?.textContent).contains('When you play a science tag');
      await toggle.trigger('mouseleave');
      await nextTick();
      expect(document.querySelector('[data-test="tag-buffs-popup"]')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('shows a card only once for multiple matching effects and closes on Escape', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      attachTo: document.body,
      props: {buffs: [...buffs, ...buffs], label: 'Science'},
    });
    try {
      await wrapper.trigger('focus');
      expect(document.querySelectorAll('.tag-buffs-popup .card-container')).has.length(1);
      await wrapper.trigger('keydown', {key: 'Escape'});
      expect(document.querySelector('.tag-buffs-popup')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('renders nothing without buffs', () => {
    const wrapper = mount(TagBuffs, {...globalConfig, props: {buffs: [], label: 'Tag effects'}});
    expect(wrapper.find('.tag-buffs-toggle').exists()).eq(false);
  });
});
