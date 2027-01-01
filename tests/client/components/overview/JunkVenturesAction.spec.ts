import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import {fakePublicPlayerModel} from '../testHelpers';
import {CardName} from '@/common/cards/CardName';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {availableActionBuffs} from '@/client/components/overview/tagBuffs';

describe('Junk Ventures', () => {
  it('explains the shuffle and the choice without adding graphics to adjacent actions', async () => {
    const player = fakePublicPlayerModel({availableBlueCardActions: [CardName.JUNK_VENTURES, CardName.BIRDS]});
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: 'Available card actions', buffs: availableActionBuffs(player)}});
    try {
      await wrapper.trigger('focus');
      const rows = document.querySelectorAll('.tag-buffs-row');
      expect(rows[0].querySelector('.tag-action-text')?.textContent).contains('SHUFFLE THE DISCARD PILE').contains('KEEP 1');
      expect(rows[0].querySelector('img.junk-action')?.getAttribute('src')).contains('junk-ventures-action.svg');
      expect(rows[1].querySelector('.junk-action')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });
});
