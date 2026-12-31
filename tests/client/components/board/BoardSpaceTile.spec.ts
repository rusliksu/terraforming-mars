import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import BoardSpaceTile from '@/client/components/board/BoardSpaceTile.vue';
import WrybitSpaceTile from '@/client/wrybit/visuals/board/BoardSpaceTile.vue';
import {SpaceType} from '@/common/boards/SpaceType';
import {TileType} from '@/common/TileType';

describe('BoardSpaceTile', () => {
  for (const [theme, component] of [['Classic', BoardSpaceTile], ['Wrybit', WrybitSpaceTile]] as const) {
    for (const tileType of [TileType.LUNA_TRAIN_STATION, TileType.LUNA_MINING_HUB]) {
      it(`${theme} shows lunar adjacency steel without Ares for ${TileType[tileType]}`, async () => {
        const wrapper = mount(component, {
          ...globalConfig,
          props: {
            aresExtension: false,
            space: {x: 1, y: 3, id: 'm18', bonus: [], tileType, spaceType: SpaceType.LAND, color: undefined, highlight: undefined},
          },
        });
        expect(wrapper.attributes('title')).to.contain('1 steel');
        expect(wrapper.findAll('.board-space-bonus--steel')).to.have.lengthOf(1);
        await wrapper.setProps({tileView: 'hide'});
        expect(wrapper.find('.board-space-bonus--steel').exists()).to.be.false;
        wrapper.unmount();
      });
    }
  }

  it('mounts without errors', () => {
    const wrapper = shallowMount(BoardSpaceTile, {
      ...globalConfig,
      props: {
        space: {
          x: 0,
          y: 0,
          id: '01',
          bonus: [],
          color: undefined,
          tileType: undefined,
          spaceType: SpaceType.LAND,
          highlight: undefined,
        },
      },
    });
    expect(wrapper.exists()).to.be.true;
  });
});
