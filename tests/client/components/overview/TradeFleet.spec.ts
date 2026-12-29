import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {nextTick} from 'vue';
import {globalConfig} from '../getLocalVue';
import TradeFleet from '@/client/components/overview/TradeFleet.vue';
import {TradeFleetDetails, buildTagDetails} from '@/client/components/overview/playerTagDetails';
import {fakePlayerViewModel, fakePublicPlayerModel} from '../testHelpers';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {CardName} from '@/common/cards/CardName';

describe('TradeFleet', () => {
  const fleet: TradeFleetDetails = {
    effects: [
      {source: CardName.CRYO_SLEEP, kind: 'discount', amount: 1},
      {source: CardName.RIM_FREIGHTERS, kind: 'discount', amount: 1},
      {source: CardName.TRADE_ENVOYS, kind: 'track', amount: 1},
      {source: CardName.VENUS_TRADE_HUB, kind: 'income', amount: 3},
    ],
    payments: [
      {resource: 'energy', amount: 1, available: true},
      {resource: 'titanium', amount: 1, available: false},
      {resource: 'megacredits', amount: 7, available: true},
    ],
  };

  it('uses a single discount badge and separates fees from track and income bonuses', async () => {
    const wrapper = mount(TradeFleet, {...globalConfig, attachTo: document.body, props: {fleet}});
    try {
      expect(wrapper.get('.fleet-marker').text()).eq('−2');
      expect(wrapper.find('.synergy-hint').exists()).eq(false);
      await wrapper.trigger('focus');
      await nextTick();
      const popup = document.querySelector('.fleet-details')!;
      expect(Array.from(popup.querySelectorAll('.fleet-fees strong'), (el) => el.textContent)).deep.eq(['7', '1', '1']);
      expect(popup.querySelector('.fleet-track')?.textContent).eq('↑1');
      expect(popup.querySelector('.fleet-income')?.textContent).eq('+3 M€');
      expect(popup.textContent).contains(CardName.CRYO_SLEEP);
      await wrapper.trigger('keydown', {key: 'Escape'});
      expect(document.querySelector('.fleet-details')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('prioritizes the warning and then the lock over a discount', async () => {
    const wrapper = mount(TradeFleet, {...globalConfig, attachTo: document.body, props: {fleet: {...fleet, huanNextGeneration: true}}});
    try {
      expect(wrapper.find('.fleet-marker.fleet-next svg').exists()).eq(true);
      await wrapper.trigger('pointerdown', {pointerType: 'touch'});
      await wrapper.trigger('click', {pointerType: 'touch'});
      await nextTick();
      const popup = document.querySelector('.fleet-details')!;
      expect(popup.textContent).contains('next generation');
      expect(popup.querySelector('.fleet-fees')).not.eq(null);
      await wrapper.setProps({fleet: {...fleet, blockedBy: CardName.HUAN}});
      expect(wrapper.find('.fleet-marker.fleet-blocked svg').exists()).eq(true);
      expect(popup.textContent).contains('Huan');
      expect(popup.textContent).contains('end of this generation');
      expect(popup.querySelector('.fleet-fees')).eq(null);
      expect(popup.querySelectorAll('.fleet-effect')).has.length(4);
      await wrapper.setProps({fleet: {effects: [], blockedBy: CardName.TRADE_EMBARGO}});
      expect(popup.textContent).contains(CardName.TRADE_EMBARGO);
      expect(popup.textContent).not.contains('Huan');
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps alternative payments on the owner’s fleet even without a permanent discount', async () => {
    const own = fakePublicPlayerModel({color: 'blue', colonyTradeContext: {
      payments: fleet.payments,
      alternativePayments: [{source: CardName.DELTA_WORKS, title: 'Pay 1 steel'}],
    }});
    const other = fakePublicPlayerModel({color: 'red', tradeFleet: {effects: fleet.effects}});
    const view = fakePlayerViewModel({players: [own, other], thisPlayer: own});
    const fleetOf = (player: typeof own) => buildTagDetails(player, view).tagsInOrder.find((detail) => detail.name === SpecialTags.FLEET_COUNT)?.fleet;
    expect(fleetOf(other)?.effects).deep.eq(fleet.effects);
    expect(fleetOf(other)?.payments).eq(undefined);
    expect(fleetOf(other)?.alternativePayments).eq(undefined);
    const wrapper = mount(TradeFleet, {...globalConfig, attachTo: document.body, props: {fleet: fleetOf(own)!}});
    try {
      expect(wrapper.find('.fleet-marker.fleet-alternative svg').exists()).eq(true);
      await wrapper.trigger('focus');
      await nextTick();
      const option = document.querySelector('.fleet-details .fleet-alternative')!;
      expect(option.textContent).eq('Pay 1 steel');
      expect(option.querySelector('img')?.src).contains('steel.png');
    } finally {
      wrapper.unmount();
    }
  });
});
