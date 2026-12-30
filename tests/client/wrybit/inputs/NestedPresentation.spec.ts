import {flushPromises, mount} from '@vue/test-utils';
import {computed, markRaw, shallowRef} from 'vue';
import {expect} from 'chai';
import {vi} from 'vitest';
import PlayerInputFactory from '@/client/components/PlayerInputFactory.vue';
import PaymentForm from '@/client/components/PaymentForm.vue';
import SelectProjectCardToPlay from '@/client/components/SelectProjectCardToPlay.vue';
import SourceProject from '@/client/wrybit/inputs/SelectProjectCardToPlay.vue';
import SourcePayment from '@/client/wrybit/inputs/PaymentForm.vue';
import SourceOr from '@/client/wrybit/inputs/OrOptions.vue';
import SourceAnd from '@/client/wrybit/inputs/AndOptions.vue';
import {INPUT_PRESENTATIONS, InputPresentationRegistry} from '@/client/wrybit/inputs/presentation';
import {globalConfig} from '@tests/client/components/getLocalVue';
import {fakePlayerViewModel, fakePublicPlayerModel} from '@tests/client/components/testHelpers';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import {FakeLocalStorage} from '@tests/client/components/FakeLocalStorage';
import {CardName} from '@/common/cards/CardName';
import {InputResponse} from '@/common/inputs/InputResponse';
import {PlayerInputModel, SelectProjectCardToPlayModel} from '@/common/models/PlayerInputModel';

function projectInput(): SelectProjectCardToPlayModel {
  return {
    type: 'projectCard', title: 'Select a card to play', buttonLabel: 'Save',
    cards: [{name: CardName.ANTS, calculatedCost: 9}, {name: CardName.BIRDS, calculatedCost: 10}],
    paymentOptions: {heat: true}, microbes: 0, nereidMicrobes: 0, floaters: 0, anyFloaters: 0,
    lunaArchivesScience: 0, seeds: 0, graphene: 0, kuiperAsteroids: 0, auroraiData: 0, spireScience: 0,
  };
}

function mountProject(input: SelectProjectCardToPlayModel, wrybit: boolean) {
  const view = fakePlayerViewModel({waitingFor: input, thisPlayer: fakePublicPlayerModel({megacredits: 50})});
  return mount(SelectProjectCardToPlay, {
    global: {...globalConfig.global, provide: {
      [INPUT_PRESENTATIONS as symbol]: computed(() => wrybit ? {projectCard: markRaw(SourceProject), paymentForm: markRaw(SourcePayment)} : undefined),
    }},
    props: {playerView: view, playerinput: input, onsave: vi.fn(), showsave: true},
  });
}

describe('nested permanent input controllers', () => {
  for (const wrybit of [false, true]) {
    it('keeps the payable amount separate from returns in ' + (wrybit ? 'Wrybit' : 'Classic'), async () => {
      const input = projectInput();
      input.cards[0].name = CardName.DEIMOS_DOWN;
      input.cards[0].calculatedCost = 26;
      input.cards[0].playCost = {base: 31, changes: [
        {source: CardName.EARTH_CATAPULT, amount: -2},
        {source: CardName.SPACE_STATION, amount: -2},
        {source: CardName.RESEARCH_OUTPOST, amount: -1},
      ], rebates: [
        {source: CardName.CREDICOR, resources: [{resource: 'megacredits', amount: 4}]},
        {source: CardName.OPTIMAL_AEROBRAKING, resources: [{resource: 'megacredits', amount: 3}, {resource: 'heat', amount: 3}]},
      ]};
      const wrapper = mountProject(input, wrybit);
      try {
        await flushPromises();
        expect(wrapper.find('.payments_cards .synergy-hint, .project-cost .synergy-hint').exists()).is.false;
        const price = wrapper.get('[data-test="project-cost-preview"]');
        expect(price.text()).not.contains('Earth Catapult');
        expect(price.text()).not.contains('Optimal Aerobraking');
        expect(price.find('.resource-icon--heat').exists()).is.false;
        expect(wrapper.get('[data-test="price-change"]').text()).eq('−5');
        expect(wrapper.get('[data-test="pay-now"]').text()).eq('26');
        expect(wrapper.getComponent(PaymentForm).props('cost')).eq(26);
        expect(wrapper.get('[data-test="return-megacredits"]').text()).eq('+7');
        expect(wrapper.find('[data-test="rest-heat"]').exists()).is.false;
        expect(wrapper.get('[data-test="rest-megacredits"]').text()).eq('31');
        const details = wrapper.get('.payment-details');
        expect(details.get('.payment-discounts').text()).contains('Earth Catapult').and.contains('Space Station').and.contains('Research Outpost');
        expect(details.get('.payment-rebates').text()).contains('Rebates after play').and.contains('CrediCor').and.contains('Optimal Aerobraking');
        const cells = (unit: string) => details.get('[data-test=balance-' + unit + ']').findAll('td').map((cell) => cell.text());
        expect(cells('megacredits')).deep.eq(['50', '−26', '+7', '31']);
        expect(cells('heat')).deep.eq(['0', '—', '+3', '3']);
        expect(wrapper.get('[data-test="net-cost"]').text()).eq('19');
        await wrapper.get('.project-cost .tag-buffs-toggle').trigger('pointerenter', {pointerType: 'mouse'});
        expect(document.querySelectorAll('.tag-buffs-popup .card-resource-money')).has.length(3);
        await wrapper.get('input[value="Birds"]').setValue(true);
        expect(wrapper.find('[data-test="project-cost-preview"]').exists()).is.false;
        expect(wrapper.find('[data-test="balance-heat"]').exists()).is.false;
        expect(wrapper.find('.payment-discounts, .payment-rebates').exists()).is.false;
        expect(document.querySelector('.tag-buffs-popup')).eq(null);
        expect(wrapper.getComponent(PaymentForm).props('cost')).eq(10);
      } finally {
        wrapper.unmount();
      }
    });

    it('updates the impact before payment in ' + (wrybit ? 'Wrybit' : 'Classic'), async () => {
      const input = projectInput();
      input.cards[0].impact = [{basis: {type: 'count', count: {kind: 'total', count: 2}}, gains: [{resource: 'vp', amount: 2}]}];
      const wrapper = mountProject(input, wrybit);
      try {
        await flushPromises();
        expect(wrapper.get('.card-impact-result').text()).contains('+2');
        await wrapper.get('input[value="Birds"]').setValue(true);
        expect(wrapper.find('.card-impact').exists()).is.false;
        expect(wrapper.findComponent(PaymentForm).exists()).is.true;
      } finally {
        wrapper.unmount();
      }
    });
  }

  it('keeps the active project and payment while viewing the hand in the action tabs', async () => {
    const input: PlayerInputModel = {type: 'or', title: 'Take your first action', buttonLabel: 'Take action', options: [projectInput()]};
    const view = fakePlayerViewModel({waitingFor: input, cardsInHand: [{name: CardName.ANTS}, {name: CardName.BIRDS}], thisPlayer: fakePublicPlayerModel({megacredits: 50, heat: 4})});
    const registry = shallowRef<InputPresentationRegistry | undefined>({or: markRaw(SourceOr), projectCard: markRaw(SourceProject), paymentForm: markRaw(SourcePayment)});
    const save = vi.fn();
    const wrapper = mount(PlayerInputFactory, {global: {...globalConfig.global, components: {PlayerInputFactory}, provide: {
      [INPUT_PRESENTATIONS as symbol]: computed(() => registry.value),
    }}, props: {playerView: view, playerinput: input, onsave: save, showsave: true}});
    try {
      await flushPromises();
      await wrapper.get('input[value="Birds"]').setValue(true);
      const payment = wrapper.getComponent(PaymentForm).vm;
      payment.maxValue('heat');
      const uid = payment.$.uid;
      await wrapper.get('button[title="All cards"]').trigger('click');
      expect(wrapper.find('.hand-cards-panel').exists()).is.true;
      expect(wrapper.getComponent(PaymentForm).vm.$.uid).eq(uid);
      await wrapper.get('button[data-option-index="0"]').trigger('click');
      expect(wrapper.getComponent(PaymentForm).vm.$.uid).eq(uid);
      expect(payment.payment.heat).eq(4);
      expect(payment.payment.megacredits).eq(6);
      expect(save.mock.calls).has.length(0);
      registry.value = undefined;
      await flushPromises();
      expect(wrapper.getComponent(PaymentForm).vm.$.uid).eq(uid);
      expect(wrapper.get<HTMLInputElement>('input[value="Birds"]').element.checked).is.true;
    } finally {
      wrapper.unmount();
    }
  });
  it('preserves and/or/project/payment instances and exact response through view changes', async () => {
    const storage = new FakeLocalStorage();
    FakeLocalStorage.register(storage);
    PreferencesManager.resetForTest();
    PreferencesManager.INSTANCE.set('learner_mode', false);
    const project = projectInput();
    const input: PlayerInputModel = {type: 'and', title: 'Combined', buttonLabel: 'Save', options: [
      {type: 'or', title: 'Choose', buttonLabel: 'Save', options: [
        {type: 'card', title: 'Learner only', buttonLabel: 'Save', cards: [], min: 0, max: 1,
          showOnlyInLearnerMode: true, selectBlueCardAction: false, showOwner: false, showSelectAll: false}, project,
      ]},
    ]};
    const view = fakePlayerViewModel({waitingForId: 'nested', waitingFor: input, thisPlayer: fakePublicPlayerModel({megacredits: 50, heat: 4})});
    const registry = shallowRef<InputPresentationRegistry>();
    const save = vi.fn<(response: InputResponse) => void>();
    const wrapper = mount(PlayerInputFactory, {global: {...globalConfig.global, components: {PlayerInputFactory}, provide: {
      [INPUT_PRESENTATIONS as symbol]: computed(() => registry.value),
    }}, props: {playerView: view, playerinput: input, onsave: save, showsave: true}});
    try {
      await wrapper.get('input[value="Birds"]').setValue(true);
      await wrapper.get('[data-test=heat] .btn-max').trigger('click');
      const controller = wrapper.getComponent(SelectProjectCardToPlay).vm;
      const payment = wrapper.getComponent(PaymentForm).vm;
      const projectUid = controller.$.uid;
      const paymentUid = payment.$.uid;
      const allInputUids = wrapper.findAllComponents(PlayerInputFactory).map((component) => component.vm.$.uid);
      registry.value = {projectCard: markRaw(SourceProject), paymentForm: markRaw(SourcePayment), or: markRaw(SourceOr), and: markRaw(SourceAnd)};
      await flushPromises();
      expect(wrapper.find('.choice-block').exists()).is.true;
      expect(wrapper.getComponent(SelectProjectCardToPlay).vm.$.uid).eq(projectUid);
      expect(wrapper.getComponent(PaymentForm).vm.$.uid).eq(paymentUid);
      expect(wrapper.findAllComponents(PlayerInputFactory).map((component) => component.vm.$.uid)).deep.eq(allInputUids);
      expect(controller.cardName).eq(CardName.BIRDS);
      expect(payment.payment.heat).eq(4);
      expect(payment.payment.megacredits).eq(6);
      expect(save.mock.calls).has.length(0);
      registry.value = undefined;
      await flushPromises();
      expect(wrapper.getComponent(PaymentForm).vm.$.uid).eq(paymentUid);
      expect(wrapper.get<HTMLInputElement>('input[value="Birds"]').element.checked).is.true;
      wrapper.vm.saveData();
      expect(save.mock.calls).has.length(1);
      expect(save.mock.calls[0][0]).deep.eq({type: 'and', responses: [{type: 'or', index: 1,
        response: {type: 'projectCard', card: CardName.BIRDS, payment: payment.payment}}]});
    } finally {
      wrapper.unmount();
      FakeLocalStorage.deregister(storage);
      PreferencesManager.resetForTest();
    }
  });
});
