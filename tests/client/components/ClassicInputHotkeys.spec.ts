import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import {onHotkey, stopHoldScroll} from '@/client/hotkeys/hotkeyDispatcher';
import {ITEM_NAV_CLASS, resetHotkeyNavigation} from '@/client/hotkeys/hotkeyItems';
import OrOptions from '@/client/components/OrOptions.vue';
import PlayerInputFactory from '@/client/components/PlayerInputFactory.vue';
import SelectCard from '@/client/components/SelectCard.vue';
import SelectOption from '@/client/components/SelectOption.vue';
import SelectProductionToLose from '@/client/components/SelectProductionToLose.vue';
import SelectResource from '@/client/components/SelectResource.vue';
import {fakePlayerViewModel} from './testHelpers';
import {InputResponse} from '@/common/inputs/InputResponse';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {CardName} from '@/common/cards/CardName';
import {Units} from '@/common/Units';

const originalRects = HTMLElement.prototype.getClientRects;

function press(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {key, cancelable: true});
  document.body.dispatchEvent(event);
  onHotkey(event);
  return event;
}

describe('Classic input hotkeys', () => {
  beforeEach(() => {
    HTMLElement.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
  });

  afterEach(() => {
    press('Escape');
    resetHotkeyNavigation();
    stopHoldScroll();
    HTMLElement.prototype.getClientRects = originalRects;
    document.body.innerHTML = '';
  });

  it('navigates classic SelectResource options and confirms with the shared dispatcher', async () => {
    let response: InputResponse | undefined;
    const wrapper = mount(SelectResource, {
      ...globalConfig,
      attachTo: document.body,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a resource type',
          buttonLabel: 'Save',
          type: 'resource',
          include: ['steel', 'titanium'],
        },
        onsave: (out: InputResponse) => {
          response = out;
        },
        showsave: true,
        showtitle: true,
      },
    });
    try {
      expect(wrapper.find('[data-hotkey-group]').exists()).is.true;
      const confirm = wrapper.get('button[data-hotkey="confirm"]');
      expect(confirm.find('.hotkey-keys').exists()).is.true;
      expect(press('ArrowRight').defaultPrevented).is.true;
      const labels = wrapper.findAll('label');
      expect(labels[0].classes()).include(ITEM_NAV_CLASS);
      expect(press('Enter').defaultPrevented).is.true;
      await wrapper.vm.$nextTick();
      expect(wrapper.findAll<HTMLInputElement>('input[type="radio"]').map((input) => input.element.checked)).deep.eq([true, false]);
      expect(press('Enter').defaultPrevented).is.true;
      expect(response).deep.eq({type: 'resource', resource: 'steel'});
    } finally {
      wrapper.unmount();
    }
  });

  it('confirms a classic SelectOption with Enter', () => {
    let response: InputResponse | undefined;
    const wrapper = mount(SelectOption, {
      ...globalConfig,
      attachTo: document.body,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Do something',
          buttonLabel: 'OK',
          type: 'option',
        },
        onsave: (out: InputResponse) => {
          response = out;
        },
        showsave: true,
        showtitle: true,
      },
    });
    try {
      expect(wrapper.find('button[data-hotkey="confirm"]').exists()).is.true;
      expect(press('Enter').defaultPrevented).is.true;
      expect(response).deep.eq({type: 'option'});
    } finally {
      wrapper.unmount();
    }
  });

  it('marks classic SelectCard as a group with confirm and cancel actions', () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {Card: true}},
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select cards',
          buttonLabel: 'Keep',
          type: 'card',
          cards,
          max: 2,
          min: 0,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
      },
    });
    try {
      expect(wrapper.find('[data-hotkey-group]').exists()).is.true;
      expect(wrapper.find('[data-hotkey="confirm"]').exists()).is.true;
      expect(wrapper.find('[data-hotkey="cancel"]').exists()).is.true;
    } finally {
      wrapper.unmount();
    }
  });

  it('navigates classic SelectCard cards with arrows, toggles them with Enter and confirms with Enter', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    let response: InputResponse | undefined;
    const wrapper = mount(SelectCard, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {Card: true}},
      attachTo: document.body,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select cards',
          buttonLabel: 'Keep',
          type: 'card',
          cards,
          max: 2,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: (out: InputResponse) => {
          response = out;
        },
        showsave: true,
        showtitle: true,
      },
    });
    try {
      const labels = wrapper.findAll('label[data-card-name]');
      expect(press('ArrowRight').defaultPrevented).is.true;
      expect(labels[0].classes()).include(ITEM_NAV_CLASS);
      expect(press('ArrowRight').defaultPrevented).is.true;
      expect(labels[1].classes()).include(ITEM_NAV_CLASS);
      expect(press('Enter').defaultPrevented).is.true;
      await wrapper.vm.$nextTick();
      expect(wrapper.findAll<HTMLInputElement>('input[type="checkbox"]').map((input) => input.element.checked)).deep.eq([false, true]);
      expect(response).is.undefined;
      expect(press('Enter').defaultPrevented).is.true;
      expect(response).deep.eq({type: 'card', cards: [CardName.BIRDS]});
    } finally {
      wrapper.unmount();
    }
  });

  it('navigates classic OrOptions actions with arrows and chooses one with Enter', async () => {
    let response: InputResponse | undefined;
    const wrapper = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {PlayerInputFactory},
      },
      attachTo: document.body,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          type: 'or',
          title: 'Choose an action',
          buttonLabel: '',
          options: [
            {type: 'option', title: 'First action', buttonLabel: 'Choose'},
            {type: 'option', title: 'Second action', buttonLabel: 'Choose'},
          ],
        },
        onsave: (out: InputResponse) => {
          response = out;
        },
        showsave: true,
        showtitle: true,
      },
    });
    try {
      const labels = wrapper.findAll('label.form-radio');
      expect(labels).has.length(2);
      // OrOptions starts on its recommended option, so the cursor steps to the next one.
      expect(press('ArrowDown').defaultPrevented).is.true;
      expect(labels[0].classes()).not.include(ITEM_NAV_CLASS);
      expect(labels[1].classes()).include(ITEM_NAV_CLASS);
      expect(press('Enter').defaultPrevented).is.true;
      await wrapper.vm.$nextTick();
      expect(wrapper.findAll<HTMLInputElement>('input[type="radio"]').map((input) => input.element.checked)).deep.eq([false, true]);
      expect(press('Enter').defaultPrevented).is.true;
      expect(response).deep.eq({type: 'or', index: 1, response: {type: 'option'}});
    } finally {
      wrapper.unmount();
    }
  });

  it('marks the classic SelectProductionToLose submit button and key hint', () => {
    const wrapper = shallowMount(SelectProductionToLose, {
      ...globalConfig,
      props: {
        playerView: {} as PlayerViewModel,
        playerinput: {
          title: 'Select production to lose',
          buttonLabel: 'Save',
          type: 'productionToLose',
          payProduction: {
            cost: 2,
            units: Units.of({megacredits: -3}),
          },
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    try {
      const button = wrapper.get('button[data-hotkey="confirm"]');
      expect(button.text()).include('Save');
      expect(button.findComponent({name: 'HotkeyKeys'}).exists()).is.true;
    } finally {
      wrapper.unmount();
    }
  });
});
