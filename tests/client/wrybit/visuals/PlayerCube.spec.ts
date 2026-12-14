import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import PlayerCube from '@/client/wrybit/visuals/common/PlayerCube.vue';
import {RESERVED_PLAYER_COLORS} from '@/common/Color';

describe('Wrybit player cube identity', () => {
  it('renders all reserved custom colors with the same acrylic body as standard colors', () => {
    for (const color of RESERVED_PLAYER_COLORS) {
      const wrapper = mount(PlayerCube, {props: {color, view: 'top', size: 22}});
      try {
        expect(wrapper.find('.board-cube--persona').exists()).is.false;
        expect(wrapper.find('.player-cube-body').exists()).is.true;
        expect(wrapper.findAll('.player-cube-face')).has.length(6);
        expect(wrapper.find('.player-cube').classes()).to.include('player-cube--' + color);
      } finally {
        wrapper.unmount();
      }
    }
    const standard = mount(PlayerCube, {props: {color: 'red', view: 'top', size: 22}});
    try {
      expect(standard.find('.player-cube-body').exists()).is.true;
      expect(standard.findAll('.player-cube-face')).has.length(6);
    } finally {
      standard.unmount();
    }
  });
});
