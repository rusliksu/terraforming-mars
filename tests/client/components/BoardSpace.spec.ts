import {mount} from '@vue/test-utils';
import {globalConfig} from './getLocalVue';
import {expect} from 'chai';
import BoardSpace from '@/client/components/BoardSpace.vue';
import WrybitBoardSpace from '@/client/wrybit/visuals/BoardSpace.vue';
import {TileType} from '@/common/TileType';
import {SpaceName} from '@/common/boards/SpaceName';
import {SpaceModel} from '@/common/models/SpaceModel';
import {SpaceType} from '@/common/boards/SpaceType';
import {SpaceBonus} from '@/common/boards/SpaceBonus';

describe('BoardSpace', () => {
  for (const [layout, component] of [['Classic', BoardSpace], ['Wrybit', WrybitBoardSpace]] as const) {
    it(`keeps Flying Garden and the city selectable as two spaces in ${layout}`, async () => {
      const colony = {x: -1, y: -1, bonus: [], spaceType: SpaceType.COLONY};
      const space: SpaceModel = {
        ...colony, id: SpaceName.GANYMEDE_COLONY, tileType: TileType.CITY, color: 'red',
        flyingGarden: {...colony, id: SpaceName.FLYING_GARDEN, tileType: TileType.GREENERY, color: 'blue'},
      };
      const wrapper = mount(component, {...globalConfig, props: {space, tileView: 'show'}});
      expect(wrapper.attributes('data_space_id')).eq(SpaceName.GANYMEDE_COLONY);
      const garden = wrapper.get('.board-flying-garden.board-space-selectable');
      expect(garden.attributes('data_space_id')).eq(SpaceName.FLYING_GARDEN);
      expect(garden.find('.board-cube').exists()).is.true;
      expect(wrapper.findAll('.board-cube')).to.have.lengthOf(2);
      await wrapper.setProps({tileView: 'hide'});
      expect(wrapper.find('.board-flying-garden').exists()).is.false;
      wrapper.unmount();
    });
  }

  it('has visible tile', async () => {
    const wrapper = mount(BoardSpace, {
      ...globalConfig,
      props: {
        space: {
          x: 0,
          y: 0,
          id: 'm01',
          bonus: [],
          spaceType: SpaceType.LAND,
        },
        tileView: 'show',
      },
    });

    expect(wrapper.find('[data-test="tile"]').classes()).to.not.contain('board-hidden-tile');
  });

  it('has hidden tile if hidden props is passed', async () => {
    const wrapper = mount(BoardSpace, {
      ...globalConfig,
      props: {
        space: {
          x: 0,
          y: 0,
          id: 'm01',
          bonus: [],
          spaceType: SpaceType.LAND,
        },
        tileView: 'hide',
      },
    });

    expect(wrapper.find('[data-test="tile"]').classes()).to.contain('board-hidden-tile');
  });
  it('adds a persona cube class for reserved player colors on the board', async () => {
    const wrapper = mount(BoardSpace, {
      ...globalConfig,
      props: {
        space: {id: 'm01', bonus: [], color: 'gold', x: 0, y: 0, spaceType: SpaceType.LAND},
        tileView: 'show',
      },
    });

    expect(wrapper.find('.board-cube').classes()).to.include('board-cube--persona');
  });

  it('renders a neutral player cube instead of a space bonus', async () => {
    const wrapper = mount(BoardSpace, {
      ...globalConfig,
      props: {
        space: {
          x: 0,
          y: 0,
          id: 'm01',
          bonus: [SpaceBonus.STEEL],
          spaceType: SpaceType.LAND,
          cube: 'martian-nature-wonders',
        },
        tileView: 'show',
      },
    });

    expect(wrapper.find('[data-test="cube"]').exists()).is.true;
    expect(wrapper.find('.board-space-bonuses').exists()).is.false;
  });
});
