import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import MessageText from '@/client/components/common/MessageText.vue';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {Message} from '@/common/logs/Message';
import {ViewModel} from '@/common/models/PlayerModel';
import {RecursivePartial} from '@/common/utils/utils';
import {asComplete} from '../utils/models';

describe('MessageText', () => {
  const view = asComplete<ViewModel>({
    players: [{color: 'antistress', name: 'Антистресс'}],
  } as RecursivePartial<ViewModel>);

  it('renders a player token with the player color class', () => {
    const message: Message = {
      message: 'Select a card to keep and pass the rest to ${0}',
      data: [{type: LogMessageDataType.PLAYER, value: 'antistress'}],
    };
    const wrapper = mount(MessageText, {...globalConfig, props: {message, playerView: view}});
    try {
      expect(wrapper.text()).eq('Select a card to keep and pass the rest to Антистресс');
      const player = wrapper.get('[data-test="message-player"]');
      expect(player.text()).eq('Антистресс');
      expect(player.classes()).contains('player-bg-color-antistress');
      expect(message.message).eq('Select a card to keep and pass the rest to ${0}');
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps plain string titles working', () => {
    const wrapper = mount(MessageText, {...globalConfig, props: {message: 'Select a card to keep', playerView: view}});
    try {
      expect(wrapper.text()).eq('Select a card to keep');
      expect(wrapper.find('[data-test="message-player"]').exists()).eq(false);
    } finally {
      wrapper.unmount();
    }
  });
});
