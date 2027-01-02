import {mount, shallowMount} from '@vue/test-utils';
import {nextTick} from 'vue';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import OppositionRow from '@/client/components/turmoil/OppositionRow.vue';
import Turmoil from '@/client/components/turmoil/Turmoil.vue';
import {PartyName} from '@/common/turmoil/PartyName';
import {fakePoliticalAgendasModel} from '../testHelpers';
import GlobalEvent from '@/client/components/turmoil/GlobalEvent.vue';
import {GlobalEventName} from '@/common/turmoil/globalEvents/GlobalEventName';
import TurmoilAgendaReference from '@/client/components/turmoil/TurmoilAgendaReference.vue';

describe('Turmoil', () => {
  it('uses the Classic banners and seats the opposition leader exactly once', () => {
    const wrapper = mount(OppositionRow, {
      ...globalConfig,
      props: {
        classic: true,
        turmoil: {
          dominant: undefined, ruling: undefined, chairman: undefined, parties: [], lobby: [], reserve: [],
          distant: undefined, coming: undefined, current: undefined, politicalAgendas: undefined, policyActionUsers: [],
          opposition: [
            {name: PartyName.SCIENTISTS, partyLeader: 'red', delegates: [{color: 'red', number: 2}, {color: 'blue', number: 1}]},
            {name: PartyName.BUREAUCRATS, partyLeader: undefined, delegates: []},
          ],
          emerging: PartyName.SCIENTISTS,
        },
      },
    });
    const party = wrapper.get('.epic-opposition__party--emerging');
    expect(party.get('.party-name--scientists').text()).eq('Scientists');
    expect(party.findAll('.player-token.red')).to.have.length(2);
    expect(party.get('.epic-opposition__leader .player-token').classes()).to.include('red');
    expect(party.findAll('.player-token.blue')).to.have.length(1);
    expect(wrapper.get('.party-name--bureaucrats').text()).eq('Bureaucrats');
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(Turmoil, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mixins: [{
          methods: {
            getVisibilityState: () => true,
            setVisibilityState: () => {},
          },
        }],
      },
      props: {
        turmoil: {
          dominant: PartyName.REDS,
          ruling: PartyName.REDS,
          chairman: undefined,
          parties: [],
          lobby: [],
          reserve: [],
          distant: undefined,
          coming: undefined,
          current: undefined,
          politicalAgendas: fakePoliticalAgendasModel(),
          policyActionUsers: [],
        },
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('renders reserved color policy markers as persona cubes', () => {
    const wrapper = shallowMount(Turmoil, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mixins: [{
          methods: {
            getVisibilityState: () => true,
            setVisibilityState: () => {},
          },
        }],
      },
      props: {
        turmoil: {
          dominant: PartyName.UNITY,
          ruling: PartyName.SCIENTISTS,
          chairman: 'pearl',
          parties: [],
          lobby: [],
          reserve: [],
          distant: undefined,
          coming: undefined,
          current: undefined,
          politicalAgendas: fakePoliticalAgendasModel(),
          policyActionUsers: [
            {color: 'purple', turmoilPolicyActionUsed: true, politicalAgendasActionUsedCount: 0},
            {color: 'pearl', turmoilPolicyActionUsed: true, politicalAgendasActionUsedCount: 0},
          ],
        },
      },
    });

    const purpleMarker = wrapper.find('.policy-use-marker.board-cube--purple');
    const pearlMarker = wrapper.find('.policy-use-marker.board-cube--pearl');

    expect(purpleMarker.exists()).to.be.true;
    expect(purpleMarker.classes()).not.to.include('board-cube--persona');
    expect(pearlMarker.exists()).to.be.true;
    expect(pearlMarker.classes()).to.include('board-cube--persona');
  });

  it('renders repeatable policy counts separately from persona decoration', () => {
    const wrapper = shallowMount(Turmoil, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mixins: [{methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
        }}],
      },
      props: {
        agendaStyle: 'Random',
        morePartiesExpansion: true,
        turmoil: {
          dominant: PartyName.UNITY,
          ruling: PartyName.UNITY,
          chairman: undefined,
          parties: [],
          lobby: [],
          reserve: [],
          distant: undefined,
          coming: undefined,
          current: undefined,
          politicalAgendas: fakePoliticalAgendasModel(),
          policyActionUsers: [
            {color: 'red', turmoilPolicyActionUsed: false, politicalAgendasActionUsedCount: 1},
            {color: 'pearl', turmoilPolicyActionUsed: false, politicalAgendasActionUsedCount: 2},
            {color: 'credicor', turmoilPolicyActionUsed: false, politicalAgendasActionUsedCount: 3},
          ],
        },
      },
    });

    expect(wrapper.findAll('.policy-use-count').map((count) => count.text())).deep.eq(['1', '2', '3']);
    expect(wrapper.find('.policy-use-marker--count.board-cube--credicor .policy-use-count').text()).eq('3');
    expect(wrapper.findAll('.policy-use-marker--count.overlay')).to.have.length(0);
  });

  it('renders delegate counts above player token sprites', () => {
    const wrapper = shallowMount(Turmoil, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mixins: [{
          methods: {
            getVisibilityState: () => true,
            setVisibilityState: () => {},
          },
        }],
      },
      props: {
        turmoil: {
          dominant: PartyName.UNITY,
          ruling: PartyName.SCIENTISTS,
          chairman: undefined,
          parties: [{
            name: PartyName.GREENS,
            partyLeader: undefined,
            delegates: [
              {color: 'pearl', number: 2},
              {color: 'red', number: 1},
            ],
          }],
          lobby: [],
          reserve: [{color: 'vanger', number: 3}],
          distant: undefined,
          coming: undefined,
          current: undefined,
          politicalAgendas: fakePoliticalAgendasModel(),
          policyActionUsers: [],
        },
      },
    });

    const partyDelegateCounts = wrapper.findAll('.grid-delegates .count-in-send-delegate');
    const reserveDelegateCounts = wrapper.findAll('.turmoil-reserve .count-in-send-delegate');

    expect(partyDelegateCounts.map((count) => count.text())).deep.eq(['2', '1']);
    expect(reserveDelegateCounts.map((count) => count.text())).deep.eq(['3']);
  });

  it('shows the next generation events in the same board slots', async () => {
    const agendaMixin = {
      methods: {
        getVisibilityState: () => true,
        setVisibilityState: () => {},
      },
    };
    const board = (distant: GlobalEventName, coming: GlobalEventName, current: GlobalEventName) => ({
      dominant: PartyName.REDS,
      ruling: PartyName.REDS,
      chairman: undefined,
      parties: [],
      lobby: [],
      reserve: [],
      distant,
      coming,
      current,
      politicalAgendas: fakePoliticalAgendasModel(),
      policyActionUsers: [],
    });
    const wrapper = shallowMount(Turmoil, {
      ...globalConfig,
      global: {...globalConfig.global, mixins: [agendaMixin]},
      props: {turmoil: board(
        GlobalEventName.GLOBAL_DUST_STORM,
        GlobalEventName.SPONSORED_PROJECTS,
        GlobalEventName.STRONG_SOCIETY)},
    });

    // The next generation advances every slot in place: distant -> coming -> current.
    await wrapper.setProps({turmoil: board(
      GlobalEventName.SOLARNET_SHUTDOWN,
      GlobalEventName.GLOBAL_DUST_STORM,
      GlobalEventName.SPONSORED_PROJECTS)});

    // GlobalEvent.spec.ts proves the card body follows its prop; here the panel has to
    // pass the new events into the same three slots.
    const rendered = wrapper.findAllComponents(GlobalEvent)
      .map((event) => [event.props('type'), event.props('globalEventName')]);
    expect(rendered).to.deep.equal([
      ['distant', GlobalEventName.SOLARNET_SHUTDOWN],
      ['coming', GlobalEventName.GLOBAL_DUST_STORM],
      ['current', GlobalEventName.SPONSORED_PROJECTS],
    ]);
  });

  it('opens the agenda reference through Policies and closes it with Escape or Close', async () => {
    const wrapper = mount(Turmoil, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {teleport: true},
        mixins: [{methods: {getVisibilityState: () => false, setVisibilityState: () => {}}}],
      },
      props: {
        turmoil: {
          dominant: PartyName.SCIENTISTS, ruling: PartyName.SCIENTISTS, chairman: undefined,
          parties: [{name: PartyName.SCIENTISTS, partyLeader: undefined, delegates: []}],
          lobby: [], reserve: [], distant: undefined, coming: undefined, current: undefined,
          politicalAgendas: fakePoliticalAgendasModel(), policyActionUsers: [],
        },
      },
    });
    expect(wrapper.findComponent(TurmoilAgendaReference).exists()).is.false;
    expect(wrapper.find('.policies-global').exists()).is.true;
    await wrapper.setProps({agendaStyle: 'Chairman'});
    expect(wrapper.findComponent(TurmoilAgendaReference).exists()).is.false;
    expect(wrapper.find('.policies-global').exists()).is.false;
    await wrapper.find('.policies-clickable').trigger('click');
    expect(wrapper.find('[role="dialog"]').exists()).is.true;
    expect(wrapper.findComponent(TurmoilAgendaReference).props('parties')).to.deep.eq([
      {name: PartyName.SCIENTISTS, agenda: {bonusId: 'sb01', policyId: 'sp01'}},
    ]);
    expect(wrapper.findComponent(TurmoilAgendaReference).findAll('[data-agenda-id]')).to.have.length(6);
    window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    await nextTick();
    expect(wrapper.find('[role="dialog"]').exists()).is.false;

    await wrapper.setProps({agendaStyle: 'Random'});
    await wrapper.find('.policies-clickable').trigger('click');
    expect(wrapper.find('.policies-global').exists()).is.false;
    expect(wrapper.findComponent(TurmoilAgendaReference).findAll('[data-agenda-id]').map((option) => option.attributes('data-agenda-id')))
      .to.deep.eq(['sp01']);
    await wrapper.find('.close-button').trigger('click');
    expect(wrapper.findComponent(TurmoilAgendaReference).exists()).is.false;

    await wrapper.setProps({agendaStyle: 'PartyLeaders', morePartiesExpansion: true});
    await wrapper.find('.policies-clickable').trigger('click');
    expect(wrapper.findComponent(TurmoilAgendaReference).props('morePartiesExpansion')).is.true;
    expect(wrapper.findComponent(TurmoilAgendaReference).findAll('button')).to.have.length(12);
    expect(wrapper.findComponent(TurmoilAgendaReference).findAll('[data-agenda-id]')).to.have.length(6);
  });
});
