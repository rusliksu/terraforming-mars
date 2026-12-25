import {expect} from 'chai';
import {vi} from 'vitest';
import {FakeLocalStorage, useFakeLocalStorage} from './components/FakeLocalStorage';
import {PreferencesManager} from '../../src/client/utils/PreferencesManager';

describe('PreferencesManager', () => {
  useFakeLocalStorage();
  let instance: PreferencesManager;

  beforeEach(() => {
    PreferencesManager.resetForTest();
    instance = PreferencesManager.INSTANCE;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    PreferencesManager.resetForTest();
  });

  it('default values', () => {
    const values = instance.values();
    expect(values.hide_active_cards).eq(false);
    expect(values.lang).eq('en');
    expect(values.enable_sounds).eq(true);
    expect(values.animated_title).eq(true);
    expect(values.experimental_layout).eq(false);
  });

  for (const [width, height, touch, expected] of [
    [390, 844, true, true],
    [844, 390, true, true],
    [768, 1024, true, false],
    [390, 844, false, false],
  ] as const) {
    it(`chooses the initial classic layout for ${width}x${height}, touch=${touch}`, () => {
      vi.stubGlobal('screen', {width, height});
      vi.stubGlobal('matchMedia', (query: string) => ({matches: touch && query === '(pointer: coarse)'}));
      PreferencesManager.resetForTest();
      expect(PreferencesManager.INSTANCE.values().classic_mobile).eq(expected);
      expect(localStorage.getItem('classic_mobile')).is.null;
    });
  }

  it('ignores a previous permanent Wrybit choice and its mobile opt-out', () => {
    vi.stubGlobal('screen', {width: 390, height: 844});
    vi.stubGlobal('matchMedia', () => ({matches: true}));
    localStorage.setItem('experimental_layout', '1');
    localStorage.setItem('classic_mobile', '0');
    PreferencesManager.resetForTest();
    const values = PreferencesManager.INSTANCE.values();
    expect(values.experimental_layout).is.false;
    expect(values.classic_mobile).is.true;
  });

  it('restores Wrybit on reload but starts a fresh desktop session in classic', () => {
    instance.set('experimental_layout', true);
    instance.set('classic_mobile', true);
    instance.set('lang', 'ru');
    PreferencesManager.resetForTest();
    expect(PreferencesManager.INSTANCE.values().experimental_layout).is.true;
    vi.stubGlobal('sessionStorage', new FakeLocalStorage());
    PreferencesManager.resetForTest();
    const values = PreferencesManager.INSTANCE.values();
    expect(values.experimental_layout).is.false;
    expect(values.classic_mobile).is.false;
    expect(values.lang).eq('ru');
  });

  it('allows a temporary layout switch when session storage is disabled', () => {
    vi.stubGlobal('sessionStorage', undefined);
    PreferencesManager.resetForTest();
    const manager = PreferencesManager.INSTANCE;
    manager.set('experimental_layout', true);
    expect(manager.values().experimental_layout).is.true;
    expect(localStorage.getItem('experimental_layout')).is.null;
  });

  it('keeps an explicit classic choice on a phone', () => {
    vi.stubGlobal('screen', {width: 390, height: 844});
    vi.stubGlobal('matchMedia', () => ({matches: true}));
    instance.set('classic_mobile', false);
    PreferencesManager.resetForTest();
    expect(PreferencesManager.INSTANCE.values().classic_mobile).is.false;
  });

  it('setter updates storage and references', () => {
    const values = instance.values();

    expect(values.hide_active_cards).eq(false);
    expect(global.localStorage.hasItem('hide_active_cards')).is.false;
    expect(global.localStorage.getItem('hide_active_cards')).is.null;

    instance.set('hide_active_cards', true);

    expect(global.localStorage.getItem('hide_active_cards')).eq('1');
    expect(global.localStorage.hasItem('hide_active_cards')).is.true;
    expect(values.hide_active_cards).eq(true);

    instance.set('hide_active_cards', false);

    expect(global.localStorage.getItem('hide_active_cards')).eq('0');
    expect(values.hide_active_cards).eq(false);
  });

  it('setter does not update when setOnChange is true', () => {
    const values = instance.values();

    expect(values.hide_active_cards).eq(false);
    expect(global.localStorage.hasItem('hide_active_cards')).is.false;
    expect(global.localStorage.getItem('hide_active_cards')).is.null;

    instance.set('hide_active_cards', false, /* setOnChange */ true);

    expect(global.localStorage.hasItem('hide_active_cards')).is.false;
    expect(values.hide_active_cards).eq(false);
  });

  it('initially stored values override defaults', () => {
    global.localStorage.setItem('lang', 'fr');
    PreferencesManager.resetForTest();

    const values = PreferencesManager.INSTANCE.values();

    expect(values.lang).eq('fr');
  });

  it('ignores legacy hide_top_bar preference', () => {
    localStorage.setItem('hide_top_bar', '1');
    PreferencesManager.resetForTest();

    const values = PreferencesManager.INSTANCE.values() as Record<string, unknown>;

    expect('hide_top_bar' in values).eq(false);
  });

  it('restores the optional layout independently of experimental UI', () => {
    instance.set('experimental_layout', true);
    PreferencesManager.resetForTest();
    expect(PreferencesManager.INSTANCE.values().experimental_layout).is.true;
    expect(PreferencesManager.INSTANCE.values().experimental_ui).is.false;
  });
});
