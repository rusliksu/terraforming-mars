import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import InputIntro from '@/client/wrybit/inputs/InputIntro.vue';
import {fakePlayerViewModel} from '@tests/client/components/testHelpers';
import {globalConfig} from '@tests/client/components/getLocalVue';
import {TileType} from '@/common/TileType';
import {DEFAULT_GLOBAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {Message} from '@/common/logs/Message';
import {CardName} from '@/common/cards/CardName';

describe('source input intros from native display data', () => {
  it('labels final greenery without claiming that a solo win terraformed every parameter', async () => {
    const view = fakePlayerViewModel();
    view.game.isTerraformed = false;
    const wrapper = mount(InputIntro, {...globalConfig, props: {playerView: view,
      input: {type: 'space', title: 'Select space for greenery tile', buttonLabel: 'Place', spaces: ['03'],
        tileType: TileType.GREENERY, finalGreenery: true}}});
    try {
      expect(wrapper.get('.or-tab-intro-finale').text()).eq('Final greenery');
      view.game.isTerraformed = true;
      await wrapper.setProps({playerView: {...view, game: {...view.game}}});
      expect(wrapper.get('.or-tab-intro-finale').text()).eq('Mars is terraformed');
    } finally {
      wrapper.unmount();
    }
  });

  it('shows the actual tile despite an ambiguous caption and uses our custom ocean maximum', async () => {
    const view = fakePlayerViewModel();
    view.game.oceans = 4;
    view.game.gameOptions.globalParameters = {...DEFAULT_GLOBAL_PARAMETERS, oceans: {max: 15}};
    const wrapper = mount(InputIntro, {...globalConfig, props: {playerView: view,
      input: {type: 'space', title: 'Select space for city tile', buttonLabel: 'Place', spaces: ['03'], tileType: TileType.OCEAN}}});
    try {
      expect(wrapper.find('.board-space-tile--ocean').exists()).is.true;
      expect(wrapper.text()).contains('4 of 15 oceans are already on Mars');
      expect(wrapper.find('[data_space_id]').exists()).is.false;
      await wrapper.setProps({input: {type: 'space', title: 'Select a space', buttonLabel: 'Place', spaces: ['03'], tileType: TileType.GREENERY}});
      expect(wrapper.find('.board-space-tile--greenery').exists()).is.true;
      expect(wrapper.text()).not.contains('oceans');
      await wrapper.setProps({input: {type: 'space', title: 'Select space for city tile', buttonLabel: 'Place', spaces: ['03']}});
      expect(wrapper.find('.placement-tile-preview').exists()).is.false;
      expect(wrapper.text()).eq('Select space for city tile');
    } finally {
      wrapper.unmount();
    }
  });

  it('highlights the receiving player in a draft prompt', () => {
    const view = fakePlayerViewModel();
    view.players = [{...view.thisPlayer, color: 'antistress', name: 'Антистресс'}];
    const title: Message = {
      message: 'Select a card to keep and pass the rest to ${0}',
      data: [{type: LogMessageDataType.PLAYER, value: 'antistress'}],
    };
    const wrapper = mount(InputIntro, {...globalConfig, props: {playerView: view,
      input: {type: 'card', title, buttonLabel: 'Select', cards: [{name: CardName.ANTS}], min: 1, max: 1,
        showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false}}});
    try {
      const player = wrapper.get('[data-test="message-player"]');
      expect(player.text()).eq('Антистресс');
      expect(player.classes()).contains('player-bg-color-antistress');
      expect(wrapper.text()).contains('pass the rest to Антистресс');
    } finally {
      wrapper.unmount();
    }
  });

  it('uses our custom tile art and preserves the full translated message caption', () => {
    const title = {message: 'Select ${0}', data: [{type: 0, value: 'a cell'}]};
    const wrapper = mount(InputIntro, {...globalConfig, props: {playerView: fakePlayerViewModel(),
      input: {type: 'space', title, buttonLabel: 'Place', spaces: ['03'], tileType: TileType.VENUS_GAS_MINE}}});
    try {
      expect(wrapper.find('.board-space-tile--venus-gas-mine').exists()).is.true;
      expect(wrapper.text()).eq('Select a cell');
      expect(title.message).eq('Select ${0}');
    } finally {
      wrapper.unmount();
    }
  });
});
