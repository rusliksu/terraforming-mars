import {mount} from '@vue/test-utils';
import {computed, defineComponent, markRaw, shallowRef, PropType} from 'vue';
import {expect} from 'chai';
import PaymentForm from '@/client/components/PaymentForm.vue';
import SourcePaymentForm from '@/client/wrybit/inputs/PaymentForm.vue';
import {newDefaultLedger} from '@/client/components/PaymentLedger';
import {CardName} from '@/common/cards/CardName';
import {CardModel} from '@/common/models/CardModel';
import {Units} from '@/common/Units';
import {INPUT_PRESENTATIONS, InputPresentationRegistry, PaymentFormBinding} from '@/client/wrybit/inputs/presentation';
import {globalConfig} from '@tests/client/components/getLocalVue';

describe('permanent payment controller presentation', () => {
  const asteroid: CardModel = {
    name: CardName.ASTEROID, calculatedCost: 14,
    stockChanges: [{source: CardName.ASTEROID, resource: 'titanium', amount: 2}],
    playCost: {base: 14, changes: [], rebates: [
      {source: CardName.OPTIMAL_AEROBRAKING, resources: [{resource: 'megacredits', amount: 3}, {resource: 'heat', amount: 3}]},
    ]},
  };

  it('separates board changes and later choices from spendable stock', async () => {
    const registry = computed(() => ({paymentForm: markRaw(SourcePaymentForm)}));
    const projectCard: CardModel = {
      name: CardName.VOLCANIC_MINERALS, calculatedCost: 3,
      stockChanges: [{source: CardName.VOLCANIC_MINERALS, resource: 'heat', amount: -4}],
      boardChanges: [{kind: 'event', before: 0, amount: 1}, {kind: 'hand', before: 3, amount: -1}],
      stockChoices: [{
        source: CardName.VOLCANIC_MINERALS,
        outcomes: [{amounts: [{resource: 'titanium', amount: 4}]}, {amounts: [{resource: 'steel', amount: 6}]}],
      }],
    };
    const wrapper = mount(PaymentForm, {...globalConfig, props: {
      project: true, cost: 3, order: ['megacredits'],
      ledger: {...newDefaultLedger(), megacredits: {available: 12, rate: 1}},
      projectCard, projectStock: Units.of({megacredits: 12, heat: 7}),
      showsave: true, buttonLabel: 'Save',
    }, global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: registry}}});
    try {
      expect(wrapper.get('[data-test=balance-heat] b').text()).eq('3');
      expect(wrapper.findAll('.payment-outcome')).has.length(2);
      expect(wrapper.get('[data-test=board-event] b').text()).eq('1');
      expect(wrapper.get('[data-test=board-hand] b').text()).eq('2');
      expect(wrapper.find('[data-test=balance-titanium]').exists()).is.false;
      expect(wrapper.find('[data-test=balance-steel]').exists()).is.false;
      expect(wrapper.find('[data-test=heat]').exists()).is.false;
      await wrapper.get('[data-test=save]').trigger('click');
      expect(wrapper.emitted('save')?.[0][0]).to.include({megacredits: 3, heat: 0, titanium: 0, steel: 0});
    } finally {
      wrapper.unmount();
    }
  });

  it('updates projected stock without making future gains spendable', async () => {
    const registry = computed(() => ({paymentForm: markRaw(SourcePaymentForm)}));
    const wrapper = mount(PaymentForm, {...globalConfig, props: {
      project: true, cost: 14, order: ['titanium', 'megacredits'],
      ledger: {...newDefaultLedger(), titanium: {available: 2, rate: 3}, megacredits: {available: 30, rate: 1}},
      projectCard: asteroid, projectStock: Units.of({titanium: 2, megacredits: 30, heat: 5}),
      showsave: true, buttonLabel: 'Save',
    }, global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: registry}}});
    try {
      expect(wrapper.get('[data-test=rest-megacredits]').text()).eq('25');
      expect(wrapper.get('[data-test=rest-titanium]').text()).eq('2');
      expect(wrapper.find('[data-test=rest-heat]').exists()).is.false;
      const cells = (unit: string) => wrapper.get('[data-test=balance-' + unit + ']').findAll('td').map((cell) => cell.text());
      expect(cells('heat')).deep.eq(['5', '—', '+3', '8']);
      expect(cells('titanium')).deep.eq(['2', '−2', '+2', '2']);
      expect(wrapper.find('[data-test=heat]').exists()).is.false;
      expect(wrapper.vm.presentationBinding.plusLimit('titanium')).eq(2);
      await wrapper.get('[data-test=titanium] .btn-minus').trigger('click');
      expect(wrapper.get('[data-test=rest-megacredits]').text()).eq('22');
      expect(wrapper.get('[data-test=rest-titanium]').text()).eq('3');
      expect(cells('titanium')).deep.eq(['2', '−1', '+2', '3']);
      expect(cells('megacredits')).deep.eq(['30', '−11', '+3', '22']);
      await wrapper.get('[data-test=save]').trigger('click');
      expect(wrapper.emitted('save')?.[0][0]).to.include({titanium: 1, megacredits: 11, heat: 0});
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps new resources off the titanium payment row and never covers a shortage with a gain', async () => {
    const registry = computed(() => ({paymentForm: markRaw(SourcePaymentForm)}));
    const wrapper = mount(PaymentForm, {...globalConfig, props: {
      project: true, cost: 14, order: ['titanium', 'megacredits'],
      ledger: {...newDefaultLedger(), titanium: {available: 5, rate: 3}},
      projectCard: asteroid, projectStock: Units.of({titanium: 5, heat: 5}),
      showsave: true, buttonLabel: 'Save',
    }, global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: registry}}});
    try {
      expect(wrapper.get('[data-test=rest-titanium]').text()).eq('2');
      expect(wrapper.find('[data-test=rest-megacredits]').exists()).is.false;
      expect(wrapper.find('[data-test=rest-heat]').exists()).is.false;
      const cells = (unit: string) => wrapper.get('[data-test=balance-' + unit + ']').findAll('td').map((cell) => cell.text());
      expect(cells('megacredits')).deep.eq(['0', '—', '+3', '3']);
      expect(cells('heat')).deep.eq(['5', '—', '+3', '8']);
      wrapper.vm.presentationBinding.setValue('titanium', 6);
      await wrapper.vm.$nextTick();
      expect(wrapper.get('[data-test=rest-titanium]').text()).eq('-1');
      await wrapper.get('[data-test=save]').trigger('click');
      expect(wrapper.emitted('save')).is.undefined;
      expect(wrapper.vm.warning).has.property('message', 'You do not have enough ${0}');
    } finally {
      wrapper.unmount();
    }
  });

  it('renders the source balance using our energy and Nereid ledger and exact commands', async () => {
    const registry = computed(() => ({paymentForm: markRaw(SourcePaymentForm)}));
    const wrapper = mount(PaymentForm, {...globalConfig, props: {
      cost: 10, order: ['energy', 'nereidMicrobes', 'megacredits'],
      ledger: {...newDefaultLedger(), energy: {available: 3, rate: 1, reserved: true}, nereidMicrobes: {available: 2, rate: 3}, megacredits: {available: 20, rate: 1}},
      showsave: true, buttonLabel: 'Save',
    }, global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: registry}}});
    try {
      await wrapper.get('[data-test=energy] [data-test=target]').trigger('click');
      expect(wrapper.vm.payment.energy).eq(3);
      expect(wrapper.vm.payment.nereidMicrobes).eq(2);
      expect(wrapper.vm.payment.megacredits).eq(1);
      expect(wrapper.get('[data-test=rest-energy]').text()).eq('0');
      expect(wrapper.find('.card-warning').exists()).is.true;
      await wrapper.get('[data-test=nereidMicrobes] .btn-minus').trigger('click');
      expect(wrapper.vm.payment.nereidMicrobes).eq(1);
      expect(wrapper.vm.payment.megacredits).eq(4);
      await wrapper.get('[data-test=save]').trigger('click');
      expect(wrapper.emitted('save')?.[0][0]).deep.eq(wrapper.vm.payment);
    } finally {
      wrapper.unmount();
    }
  });
  it('keeps the draft and controller while replacing its view and delegates commands and validation', async () => {
    const SourceView = markRaw(defineComponent({props: {binding: {type: Object as PropType<PaymentFormBinding>, required: true}}, template: '<section data-source-payment><button data-plus @click="binding.plus(\'heat\')">+</button><button data-save @click="binding.save()">Save</button><span>{{binding.payment.heat}}/{{binding.payment.megacredits}}</span></section>'}));
    const registry = shallowRef<InputPresentationRegistry>();
    const wrapper = mount(PaymentForm, {...globalConfig, props: {
      cost: 10, order: ['heat', 'megacredits'],
      ledger: {...newDefaultLedger(), heat: {available: 4, rate: 1}, megacredits: {available: 20, rate: 1}},
      showsave: true, buttonLabel: 'Save',
    }, global: {...globalConfig.global, provide: {[INPUT_PRESENTATIONS as symbol]: computed(() => registry.value)}}});
    try {
      const controller = wrapper.vm.$.uid;
      await wrapper.get('[data-test=heat] .btn-max').trigger('click');
      expect(wrapper.vm.payment.heat).eq(4);
      expect(wrapper.vm.payment.megacredits).eq(6);
      registry.value = {paymentForm: SourceView};
      await wrapper.vm.$nextTick();
      expect(wrapper.get('[data-source-payment]').text()).contains('4/6');
      expect(wrapper.vm.$.uid).eq(controller);
      expect(wrapper.emitted('save')).is.undefined;
      await wrapper.get('[data-plus]').trigger('click');
      expect(wrapper.vm.payment.heat).eq(4);
      wrapper.vm.payment.megacredits = 0;
      await wrapper.get('[data-save]').trigger('click');
      expect(wrapper.vm.warning).eq("Haven't spent enough");
      expect(wrapper.emitted('save')).is.undefined;
      registry.value = undefined;
      await wrapper.vm.$nextTick();
      expect(wrapper.get<HTMLInputElement>('[data-test=heat] input').element.value).eq('4');
      expect(wrapper.get<HTMLInputElement>('[data-test=megacredits] input').element.value).eq('0');
      expect(wrapper.vm.$.uid).eq(controller);
    } finally {
      wrapper.unmount();
    }
  });
});
