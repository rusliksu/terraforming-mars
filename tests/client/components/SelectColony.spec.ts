import {flushPromises, mount, shallowMount} from '@vue/test-utils';
import {vi} from 'vitest';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import {fakePlayerViewModel} from './testHelpers';
import {ColonyName} from '@/common/colonies/ColonyName';
import PlayerInputFactory from '@/client/components/PlayerInputFactory.vue';
import SelectColony from '@/client/components/SelectColony.vue';
import {PlayerViewModel} from '@/common/models/PlayerModel';

describe('SelectColony', () => {
  it('keeps the selected tile next to the action and submits only the last choice', async () => {
    const colonies = [ColonyName.LEAVITT, ColonyName.LUNA].map((name) =>
      ({name, colonies: [], isActive: true, trackPosition: 2, visitors: []}));
    const save = vi.fn();
    const playerView = fakePlayerViewModel({game: {colonies}});
    const wrapper = mount(PlayerInputFactory, {
      global: {...globalConfig.global, components: {PlayerInputFactory}},
      props: {
        playerView, onsave: save, showsave: true,
        playerinput: {type: 'or', title: 'Take action', buttonLabel: 'Save', options: [
          {type: 'and', title: 'Trade with a colony tile', buttonLabel: 'Trade', options: [
            {type: 'or', title: 'Pay trade fee', buttonLabel: 'Pay', options: [
              {type: 'option', title: 'Pay 3 energy', buttonLabel: 'Pay'},
            ]},
            {type: 'colony', title: 'Select colony tile for trade', buttonLabel: 'trade', coloniesModel: colonies},
          ]},
          {type: 'option', title: 'Pass', buttonLabel: 'Pass'},
        ]},
      },
    });
    try {
      await flushPromises();
      expect(wrapper.find('.colony-destination').exists()).is.false;
      expect(wrapper.get('[data-tm-colony-name="Leavitt"]').classes()).contains('colony-card');
      for (const {name} of colonies) {
        await wrapper.get(`.colony-picker input[value="${name}"]`).setValue(true);
        await flushPromises();
        expect(wrapper.findAll('.colony-destination')).has.length(1);
        expect(wrapper.get('.wf-action .colony-destination').text()).eq(name);
      }
      expect(save.mock.calls).has.length(0);
      await wrapper.get('.wf-action button').trigger('click');
      await flushPromises();
      expect(save.mock.calls).deep.eq([[{type: 'or', index: 0, response: {type: 'and', responses: [
        {type: 'or', index: 0, response: {type: 'option'}}, {type: 'colony', colonyName: ColonyName.LUNA},
      ]}}]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(SelectColony, {
      ...globalConfig,
      props: {
        playerView: {} as PlayerViewModel,
        playerinput: {
          title: 'Select a colony',
          buttonLabel: 'Save',
          type: 'colony',
          coloniesModel: [],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.exists()).to.be.true;
  });
});
