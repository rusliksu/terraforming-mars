import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import HotkeyRow from '@/client/components/hotkeys/HotkeyRow.vue';
import {findHotkeyAction} from '@/client/hotkeys/hotkeyActions';

describe('HotkeyRow', () => {
  it('shows the key and the label', () => {
    const wrapper = mount(HotkeyRow, {...globalConfig, props: {row: findHotkeyAction('rate-ai')!, editing: false, capturing: false, duplicate: false}});
    expect(wrapper.find('kbd').text()).to.equal('I');
    expect(wrapper.text()).to.include('Rate AI decision');
  });

  it('marks a key assigned twice', () => {
    const wrapper = mount(HotkeyRow, {...globalConfig, props: {row: findHotkeyAction('rate-ai')!, editing: true, capturing: false, duplicate: true}});
    expect(wrapper.find('.hotkey-row').classes()).to.include('hotkey-row--duplicate');
  });
});
