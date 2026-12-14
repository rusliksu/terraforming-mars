import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import WrybitPlayerHome from '@/client/wrybit/visuals/PlayerHome.vue';
import {CardName} from '@/common/cards/CardName';
import {fakePlayerViewModel, fakePublicPlayerModel} from '@tests/client/components/testHelpers';
import {globalConfig} from '@tests/client/components/getLocalVue';

describe('Wrybit player layout', () => {
  it('keeps players above actions and Mars above the log in separate columns', () => {
    const player = fakePublicPlayerModel({tableau: [{name: CardName.HELION}]});
    const playerView = fakePlayerViewModel({thisPlayer: player, players: [player]});
    const wrapper = shallowMount(WrybitPlayerHome, {
      ...globalConfig,
      props: {playerView},
      global: {
        ...globalConfig.global,
        stubs: {HomeColumns: false, PlayersOverview: false, PlayersTable: false},
      },
    });
    const main = wrapper.get('.player-home-columns__main');
    const board = wrapper.get('.player-home-columns__board');
    expect(main.find('.players-table').exists()).is.true;
    expect(main.find('.player-home-block--actions').exists()).is.true;
    expect(board.find('.player-home-columns__mars').exists()).is.true;
    expect(board.find('.player-home-columns__log').exists()).is.true;
  });
});
