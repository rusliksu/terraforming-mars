import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import {fakePublicPlayerModel} from '../testHelpers';
import Card from '@/client/components/card/Card.vue';
import CardPanel from '@/client/components/logpanel/CardPanel.vue';
import {CardName} from '@/common/cards/CardName';
import {LogMessage} from '@/common/logs/LogMessage';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {LogMessageType} from '@/common/logs/LogMessageType';

describe('CardPanel', () => {
  it('shows the same visible score as the played card and never infers it from resources', async () => {
    const name = CardName.BIRDS;
    const wrapper = shallowMount(CardPanel, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, '', [{type: LogMessageDataType.CARD, value: name}]),
        players: [fakePublicPlayerModel({tableau: [{name, resources: 4, currentVictoryPoints: 4}]})],
      },
    });
    expect(wrapper.getComponent(Card).props('card').currentVictoryPoints).eq(4);
    await wrapper.setProps({players: [fakePublicPlayerModel({tableau: [{name, resources: 4}]})]});
    expect(wrapper.getComponent(Card).props('card')).not.to.have.property('currentVictoryPoints');
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(CardPanel, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, '', []),
        players: [],
      },
    });
    expect(wrapper.exists()).to.be.true;
  });
});
