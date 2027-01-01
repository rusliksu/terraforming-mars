import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import SelectParty from '@/client/components/SelectParty.vue';
import {fakeGameModel, fakePlayerViewModel} from './testHelpers';
import AppButton from '@/client/components/common/AppButton.vue';
import {PartyName} from '@/common/turmoil/PartyName';

describe('SelectParty', () => {
  it('sends an allowed opposition choice while leaving a full party unavailable', async () => {
    const game = fakeGameModel({turmoil: {
      parties: [{name: PartyName.MARS, delegates: []}],
      opposition: [{name: PartyName.SPOME, delegates: []}, {name: PartyName.REDS, delegates: [{color: 'red', number: 3}]}],
      emerging: PartyName.REDS,
    }});
    let response: unknown;
    const wrapper = shallowMount(SelectParty, {...globalConfig, props: {
      playerView: fakePlayerViewModel({game}),
      playerinput: {title: 'Select a party', buttonLabel: 'Send', type: 'party', parties: [PartyName.SPOME]},
      onsave: (value: unknown) => response = value, showsave: true,
    }});
    const rows = wrapper.findAll('.epic-party-options');
    expect(rows).has.length(2);
    expect(rows[1].findAll('input')).has.length(1);
    await rows[1].get('input').setValue(true);
    wrapper.vm.saveData();
    expect(response).deep.eq({type: 'party', partyName: PartyName.SPOME});
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(SelectParty, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a party',
          buttonLabel: 'Save',
          type: 'party',
          parties: [],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('button is disabled until a party is selected', async () => {
    const wrapper = shallowMount(SelectParty, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a party',
          buttonLabel: 'Save',
          type: 'party',
          parties: [PartyName.MARS, PartyName.GREENS],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.findComponent(AppButton).props('disabled')).is.true;

    await wrapper.setData({selectedParty: PartyName.GREENS});

    expect(wrapper.findComponent(AppButton).props('disabled')).is.false;
  });
});
