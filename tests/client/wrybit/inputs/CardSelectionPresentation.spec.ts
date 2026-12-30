import {flushPromises, mount} from '@vue/test-utils';
import {computed, markRaw, shallowRef} from 'vue';
import {expect} from 'chai';
import {vi} from 'vitest';
import SelectCard from '@/client/components/SelectCard.vue';
import SourceSelectCard from '@/client/wrybit/inputs/SelectCard.vue';
import {INPUT_PRESENTATIONS, InputPresentationRegistry} from '@/client/wrybit/inputs/presentation';
import {globalConfig} from '@tests/client/components/getLocalVue';
import {fakePlayerViewModel} from '@tests/client/components/testHelpers';
import {SelectCardModel} from '@/common/models/PlayerInputModel';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {handCardFilter, resetCardFilterState} from '@/client/wrybit/visuals/cardfilter/cardFilterState';

describe('card selection presentation', () => {
  afterEach(() => resetCardFilterState());

  it('blocks stale confirmation and submits a fresh pick through the Wrybit footer', async () => {
    const input: SelectCardModel = {type: 'card', title: 'Choose', buttonLabel: 'Save', cards: [{name: CardName.WAVE_POWER}],
      min: 0, max: 1, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false};
    const save = vi.fn();
    const wrapper = mount(SelectCard, {...globalConfig, props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: save, showsave: true},
      global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: computed(() => ({card: markRaw(SourceSelectCard)}))}}});
    try {
      await wrapper.get('input[type=checkbox]').setValue(true);
      await wrapper.setProps({playerinput: {...input, cards: [{name: CardName.SPONSORS}]}});
      await wrapper.get('[data-hotkey="confirm"]').trigger('click');
      expect(save.mock.calls).is.empty;
      await wrapper.get('input[type=checkbox]').setValue(true);
      await wrapper.get('[data-hotkey="confirm"]').trigger('click');
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.SPONSORS]}]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps maximum picks editable after a fresh equal DTO and through classic return', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}, {name: CardName.ASTEROID}];
    const input: SelectCardModel = {type: 'card', title: 'Sell patents', buttonLabel: 'Sell', cards,
      min: 0, max: 2, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false};
    const registry = shallowRef<InputPresentationRegistry | undefined>({card: markRaw(SourceSelectCard)});
    const save = vi.fn();
    const wrapper = mount(SelectCard, {...globalConfig, props: {playerView: fakePlayerViewModel({cardsInHand: cards}), playerinput: input, onsave: save, showsave: true},
      global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: computed(() => registry.value)}}});
    try {
      await wrapper.findAll('input[type=checkbox]')[0].setValue(true);
      await wrapper.findAll('input[type=checkbox]')[1].setValue(true);
      const uid = wrapper.vm.$.uid;
      const fresh = JSON.parse(JSON.stringify(input)) as SelectCardModel;
      await wrapper.setProps({playerinput: fresh, playerView: fakePlayerViewModel({cardsInHand: fresh.cards})});
      const controls = () => wrapper.findAll<HTMLInputElement>('input[type=checkbox]');
      expect(wrapper.vm.$.uid).eq(uid);
      expect(controls().map((control) => control.element.checked)).deep.eq([true, true, false]);
      expect(controls().map((control) => control.element.disabled)).deep.eq([false, false, true]);
      registry.value = undefined;
      await flushPromises();
      expect(wrapper.vm.$.uid).eq(uid);
      expect(controls().map((control) => control.element.disabled)).deep.eq([false, false, true]);
      registry.value = {card: markRaw(SourceSelectCard)};
      await flushPromises();
      await controls()[0].setValue(false);
      await controls()[2].setValue(true);
      expect(wrapper.vm.getData()).deep.eq([CardName.BIRDS, CardName.ASTEROID]);
      registry.value = undefined;
      await flushPromises();
      expect(wrapper.vm.$.uid).eq(uid);
      wrapper.vm.saveData();
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.BIRDS, CardName.ASTEROID]}]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('replaces a single pick from Classic in Wrybit and submits only the replacement', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.ASTEROID}, {name: CardName.BIRDS, isDisabled: true}];
    const input: SelectCardModel = {type: 'card', title: 'Keep card', buttonLabel: 'Keep', cards,
      min: 0, max: 1, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false};
    const registry = shallowRef<InputPresentationRegistry>();
    const save = vi.fn();
    const wrapper = mount(SelectCard, {...globalConfig, props: {playerView: fakePlayerViewModel(), playerinput: input, onsave: save, showsave: true},
      global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: computed(() => registry.value)}}});
    try {
      await wrapper.get('[data-card-name="Ants"] input').setValue(true);
      const uid = wrapper.vm.$.uid;
      registry.value = {card: markRaw(SourceSelectCard)};
      await flushPromises();
      expect(wrapper.findAll('input[type=checkbox]')).has.length(2);
      const original = wrapper.get<HTMLInputElement>('[data-card-name="Ants"] input');
      expect(original.element.checked).is.true;
      const replacement = wrapper.get<HTMLInputElement>('[data-card-name="Asteroid"] input');
      expect(replacement.element.disabled).is.false;
      await replacement.setValue(true);
      expect(original.element.checked).is.false;
      expect(replacement.element.checked).is.true;
      expect(Array.isArray(wrapper.vm.cards)).is.true;
      expect(wrapper.get('.select-card-actions').text()).contains('Keep');
      expect(wrapper.get('.select-card-actions').text()).not.contains('Keep 1');
      expect(wrapper.vm.$.uid).eq(uid);
      expect(save.mock.calls).has.length(0);
      wrapper.vm.saveData();
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ASTEROID]}]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('retains multiple picks, native maximum and exact response when a filter hides the selection', async () => {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}, {name: CardName.ASTEROID}];
    const input: SelectCardModel = {type: 'card', title: 'Sell patents', buttonLabel: 'Sell', cards,
      min: 0, max: 2, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: true};
    const registry = shallowRef<InputPresentationRegistry>();
    const save = vi.fn();
    const wrapper = mount(SelectCard, {...globalConfig, props: {playerView: fakePlayerViewModel({cardsInHand: cards}), playerinput: input, onsave: save, showsave: true},
      global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: computed(() => registry.value)}}});
    try {
      await wrapper.findAll('input[type=checkbox]')[0].setValue(true);
      await wrapper.findAll('input[type=checkbox]')[1].setValue(true);
      const uid = wrapper.vm.$.uid;
      registry.value = {card: markRaw(SourceSelectCard)};
      await flushPromises();
      expect(wrapper.find('[data-source-card-choice]').exists()).is.true;
      expect(wrapper.vm.$.uid).eq(uid);
      const inputs = wrapper.findAll<HTMLInputElement>('input[type=checkbox]');
      expect(inputs.map((control) => control.element.checked)).deep.eq([true, true, false]);
      expect(inputs[2].element.disabled).is.true;
      handCardFilter.tags.add(Tag.SCIENCE);
      await flushPromises();
      expect(wrapper.get('.card-filter-hidden-note').text()).contains('2');
      expect(wrapper.vm.getData()).deep.eq([CardName.ANTS, CardName.BIRDS]);
      expect(save.mock.calls).has.length(0);
      registry.value = undefined;
      await flushPromises();
      expect(wrapper.vm.$.uid).eq(uid);
      wrapper.vm.saveData();
      expect(save.mock.calls).deep.eq([[{type: 'card', cards: [CardName.ANTS, CardName.BIRDS]}]]);
    } finally {
      wrapper.unmount();
    }
  });
});
