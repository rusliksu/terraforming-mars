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
    const buffs = availableActionBuffs(player);
    expect(buffs[0].text).contains('SHUFFLE THE DISCARD PILE').contains('KEEP 1');
    expect(buffs[0].icons.condition[0]).deep.include({text: '↻'});
    expect(buffs[0].icons.result[0]).deep.include({type: 'cards', amount: 3});
    expect(buffs[0].icons.result[1]).deep.include({type: '-'});
    expect(buffs[0].icons.result[2]).deep.include({type: 'cards', amount: 2});
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: 'Available card actions', buffs}});
    try {
      await wrapper.trigger('focus');
      const rows = document.querySelectorAll('.tag-buffs-row');
      expect(rows[0].querySelector('.card-red-arrow')).not.eq(null);
      expect(rows[0].querySelector('.tag-action-text')).eq(null);
      expect(rows[1].textContent).not.contains('↻');
    } finally {
      wrapper.unmount();
    }
  });
});
