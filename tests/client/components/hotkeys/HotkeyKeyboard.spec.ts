import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import HotkeyKeyboard from '@/client/components/hotkeys/HotkeyKeyboard.vue';
import {resetBindings, setBinding} from '@/client/hotkeys/hotkeyStore';
import {detectedLayout} from '@/client/hotkeys/hotkeyKeyLabels';

function mountKeyboard(language: string) {
  return mount(HotkeyKeyboard, {...globalConfig, props: {language, editing: false, highlighted: new Set<string>(), pressed: new Set<string>(), modArmed: false}});
}

describe('HotkeyKeyboard', () => {
  afterEach(() => {
    resetBindings();
    detectedLayout.value = undefined;
  });

  it('draws QWERTZ for German and colors the keys with a shortcut', () => {
    const wrapper = mountKeyboard('de');
    const keys = wrapper.findAll('.hotkey-keyboard__key').map((key) => key.attributes('data-key'));
    expect(keys.indexOf('Z')).to.be.lessThan(keys.indexOf('U'));
    const rating = wrapper.find('[data-key="I"]');
    expect(rating.classes()).to.include('hotkey-keyboard__key--general');
    expect(rating.find('.hotkey-keyboard__use').text()).to.equal('AI');
  });

  it('follows changed bindings at once', async () => {
    const wrapper = mountKeyboard('en');
    setBinding('rate-ai', ['KeyM']);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-key="M"]').classes()).to.include('hotkey-keyboard__key--general');
  });

  it('labels the keys with the real layout of the device (AZERTY), the shortcuts stay on their position', async () => {
    setBinding('log-search', ['KeyQ']);
    detectedLayout.value = new Map([['KeyQ', 'a'], ['KeyA', 'q'], ['KeyW', 'z']]);
    const wrapper = mountKeyboard('en');
    await wrapper.vm.$nextTick();
    const allCards = wrapper.find('[data-key="Q"]');
    expect(allCards.text()).to.include('A');
    expect(allCards.find('.hotkey-keyboard__use').text()).to.equal('Log');
  });

  it('has arrow up and down as two half keys', () => {
    const wrapper = mountKeyboard('en');
    expect(wrapper.findAll('.hotkey-keyboard__stack .hotkey-keyboard__key--half')).has.length(2);
  });
});
