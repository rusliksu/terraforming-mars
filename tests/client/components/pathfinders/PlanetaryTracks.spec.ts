import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import PlanetaryTracks from '@/client/components/pathfinders/PlanetaryTracks.vue';
import {fakeGameOptionsModel} from '../testHelpers';

describe('PlanetaryTracks', () => {
  it('shows the four EPIC tracks, current positions and both leaders without the deck', () => {
    const wrapper = mount(PlanetaryTracks, {
      ...globalConfig,
      props: {
        tracks: {
          venus: 5, earth: -1, mars: 6, jovian: 23, moon: 0,
          epicLeaders: {moon: [], venus: [], mars: ['red', 'blue'], jovian: []},
        },
        gameOptions: fakeGameOptionsModel(),
      },
    });
    const tracks = wrapper.findAll('.epic-planet');
    expect(tracks.map((row) => row.attributes('data-planet'))).deep.eq(['moon', 'venus', 'mars', 'jovian']);
    expect(tracks.map((row) => row.get('.is-current b').text())).deep.eq(['0', '5', '6', '23']);
    expect(tracks[2].findAll('.epic-planet__cube')).to.have.length(2);
    expect(tracks[2].find('.board-cube--red').exists()).is.true;
    expect(tracks[2].find('.board-cube--blue').exists()).is.true;
    expect(tracks[2].get('.is-current .is-production img').attributes('src')).eq('assets/resources/steel.png');
    expect(tracks[2].findAll('.is-current img')).to.have.length(2);
    expect(wrapper.find('.track-earth').exists()).is.false;
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(PlanetaryTracks, {
      ...globalConfig,
      props: {
        tracks: {
          venus: 0,
          earth: 0,
          mars: 0,
          jovian: 0,
          moon: 0,
        },
        gameOptions: fakeGameOptionsModel(),
      },
    });
    expect(wrapper.exists()).to.be.true;
  });
});
