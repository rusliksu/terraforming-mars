import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {nextTick} from 'vue';
import {globalConfig} from '../getLocalVue';
import TradeFleet from '@/client/components/overview/TradeFleet.vue';
import {TradeFleetDetails, buildTagDetails} from '@/client/components/overview/playerTagDetails';
import {fakePlayerViewModel, fakePublicPlayerModel} from '../testHelpers';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {CardName} from '@/common/cards/CardName';
import {fleetActions} from '@/client/components/overview/tradeFleetActions';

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
    const own = fakePublicPlayerModel({color: 'blue', tableau: [{name: CardName.DELTA_WORKS}], colonyTradeContext: {
      tradeAvailable: true,
      payments: fleet.payments,
      alternativePayments: [{source: CardName.DELTA_WORKS, title: 'Pay 1 steel'}],
    }});
    const other = fakePublicPlayerModel({color: 'red', tradeFleet: {effects: fleet.effects}});
    const view = fakePlayerViewModel({players: [own, other], thisPlayer: own});
    const fleetOf = (player: typeof own) => buildTagDetails(player, view).tagsInOrder.find((detail) => detail.name === SpecialTags.FLEET_COUNT)?.fleet;
    expect(fleetOf(other)?.effects).deep.eq(fleet.effects);
    expect(fleetOf(other)?.payments).eq(undefined);
    expect(fleetOf(other)?.actions).eq(undefined);
    const wrapper = mount(TradeFleet, {...globalConfig, attachTo: document.body, props: {fleet: fleetOf(own)!}});
    try {
      expect(wrapper.find('.fleet-marker.fleet-alternative svg').exists()).eq(true);
      await wrapper.trigger('focus');
      await nextTick();
      const option = document.querySelector('.fleet-details .fleet-alternative')!;
      expect(option.textContent).contains(CardName.DELTA_WORKS);
      expect(option.textContent).contains('Pay 1 steel');
      expect(option.querySelector('img')?.src).contains('steel.png');
    } finally {
      wrapper.unmount();
    }
  });

  it('opens the actual launch-pad with its resources and returns to the same fleet row', async () => {
    const name = CardName.TITAN_FLOATING_LAUNCHPAD;
    const own = fakePublicPlayerModel({
      tableau: [
        {name: CardName.JOVIAN_LANTERNS, resources: 3},
        {name, resources: 2},
        {name: CardName.AERIAL_MAPPERS, resources: 4},
        {name: CardName.EINSTEIN_ROSEN_GATEWAY},
      ],
      availableBlueCardActions: [name],
      colonyTradeContext: {tradeAvailable: true, payments: fleet.payments, alternativePayments: [{source: name, title: 'Pay 1 floater'}]},
    });
    const view = fakePlayerViewModel({players: [own], thisPlayer: own});
    const details = buildTagDetails(own, view).tagsInOrder.find((detail) => detail.name === SpecialTags.FLEET_COUNT)?.fleet;
    const wrapper = mount(TradeFleet, {...globalConfig, attachTo: document.body, props: {fleet: details!}});
    try {
      expect(wrapper.find('.fleet-floater img').exists()).eq(true);
      await wrapper.trigger('keydown', {key: 'Enter'});
      await nextTick();
      const row = document.querySelector<HTMLButtonElement>('[role="dialog"] .fleet-ready')!;
      expect(row.textContent).contains('Trade for 1 floater');
      expect(row.textContent).contains('or +1 floater on a Jovian card');
      expect(row.querySelector('strong')?.textContent).eq('2');
      expect(document.activeElement).eq(row);
      row.click();
      await nextTick();
      await nextTick();
      expect(document.querySelector('.card-pager-preview .card-resources-counter-number')?.textContent?.trim()).eq('2');
      const back = document.querySelector<HTMLButtonElement>('.card-pager-return')!;
      expect(document.activeElement).eq(back);
      expect(document.querySelector('.card-pager-header b')?.textContent).eq('1 / 2');
      document.querySelector<HTMLButtonElement>('.card-pager-targets button:last-child')!.click();
      await nextTick();
      expect(document.querySelector('.card-pager-preview .card-resources-counter-number')?.textContent?.trim()).eq('3');
      back.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
      await nextTick();
      expect(document.querySelector('.card-pager-header b')?.textContent).eq('1 / 2');
      back.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      await nextTick();
      await nextTick();
      expect(document.querySelector('.card-pager-preview')).eq(null);
      expect(document.activeElement).eq(row);
      row.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      await nextTick();
      expect(document.querySelector('.fleet-details')).eq(null);
      expect(document.activeElement).eq(wrapper.element);
    } finally {
      wrapper.unmount();
    }
  });

  it('distinguishes adding a floater from spending one, even when Huan blocks trade', () => {
    const name = CardName.TITAN_FLOATING_LAUNCHPAD;
    const own = fakePublicPlayerModel({
      tableau: [{name}],
      availableBlueCardActions: [name],
      colonyTradeContext: {tradeAvailable: true},
    });
    const action = () => fleetActions(own, own.colonyTradeContext!)[0];
    expect(action()).includes({ready: false, count: 0, status: 'No floaters on this card', otherAction: '+1 floater on a Jovian card'});
    own.tableau[0].resources = 2;
    own.colonyTradeContext!.tradeAvailable = false;
    expect(action().status).eq('No colonies available for trade');
    own.tradesThisGeneration = 1;
    expect(action().status).eq('No fleets available');
    own.tradeFleet = {blockedBy: CardName.HUAN, effects: []};
    expect(action()).includes({ready: false, count: 2, status: undefined, otherAction: '+1 floater on a Jovian card'});
    own.actionsThisGeneration = [name];
    expect(action()).includes({ready: false, status: 'Action already used this generation', otherAction: undefined});
    expect(action().floaterTargets).eq(undefined);
  });

  it('checks individual card actions independently of ordinary trade payments', () => {
    const names = [CardName.COLONIAL_ONE, CardName.TRADE_AGREEMENTS, CardName.EINSTEIN_ROSEN_GATEWAY];
    const own = fakePublicPlayerModel({
      tableau: names.map((name) => ({name})), availableBlueCardActions: names, plants: 2, steel: 1,
      colonyTradeContext: {tradeAvailable: true},
    });
    const action = (name: CardName) => fleetActions(own, own.colonyTradeContext!).find((row) => row.card.name === name)!;
    expect(action(CardName.COLONIAL_ONE)).includes({ready: false, otherAction: 'Move a colony track by 1 step'});
    own.tableau[0].resources = 1;
    expect(action(CardName.COLONIAL_ONE).ready).eq(true);
    expect(action(CardName.TRADE_AGREEMENTS).status).eq('Trade for 2 plants');
    own.steel = 2;
    expect(action(CardName.TRADE_AGREEMENTS).status).eq('Trade for 2 steel or 2 plants');
    own.plants = 0;
    expect(action(CardName.TRADE_AGREEMENTS).status).eq('Trade for 2 steel');
    own.availableBlueCardActions = [CardName.EINSTEIN_ROSEN_GATEWAY];
    own.tradesThisGeneration = 1;
    own.colonyTradeContext!.tradeAvailable = false;
    expect(action(CardName.TRADE_AGREEMENTS).ready).eq(false);
    expect(action(CardName.EINSTEIN_ROSEN_GATEWAY).ready).eq(true);
    own.tradeFleet = {blockedBy: CardName.HUAN, effects: []};
    expect(action(CardName.EINSTEIN_ROSEN_GATEWAY)).includes({ready: false, status: undefined});
    own.availableBlueCardActions = [];
    expect(action(CardName.EINSTEIN_ROSEN_GATEWAY)).includes({ready: false, status: undefined});
    own.tradeFleet = {blockedBy: CardName.TRADE_EMBARGO, effects: []};
    expect(action(CardName.EINSTEIN_ROSEN_GATEWAY)).includes({ready: false, status: undefined});
  });
});
