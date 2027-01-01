import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {BoardName} from '@/common/boards/BoardName';
import {blankCustomBoard} from '@/common/boards/CustomBoardDefinition';
import {SpaceType} from '@/common/boards/SpaceType';
import {PartyName} from '@/common/turmoil/PartyName';
import {TileType} from '@/common/TileType';
import {isEpicOval} from '@/client/components/epic/epicOval';
import EpicTable from '@/client/components/epic/EpicTable.vue';
import {fakeGameModel} from './testHelpers';

function oval() {
  const game = fakeGameModel();
  game.gameOptions.boardName = BoardName.CUSTOM;
  game.gameOptions.customBoardRows = 19;
  const board = blankCustomBoard(19, 'Test');
  const widths = [10, 13, 16, 17, 18, 19, 18, 17, 16, 13, 10];
  game.spaces = widths.flatMap((width, i) => {
    const row = board.spaces.filter((s) => s.y === 4 + i);
    const trim = (row.length - width) / 2;
    return row.slice(trim, trim + width);
  });
  return game;
}

describe('Epic table overview', () => {
  it('keeps the opposition in server order and shows the emerging party and occupied seats', () => {
    const game = oval();
    const names = Object.values(PartyName);
    game.turmoil = fakeGameModel({turmoil: {
      parties: names.slice(0, 6).map((name) => ({name, delegates: []})),
      opposition: names.slice(6).reverse().map((name) => ({name, delegates: [{color: 'red', number: 2}]})),
      emerging: names[11],
    }}).turmoil;
    const wrapper = mount(EpicTable, {props: {game}});
    const opposition = wrapper.findAll('.party-line')[1].findAll('.party-seat');
    expect(opposition).has.length(6);
    expect(opposition[0].get('title').text()).to.include('Emerging party');
    expect(opposition[0].text()).to.include(names[11]);
    expect(opposition[0].text()).to.include('2/3');
    expect(opposition[1].get('title').text()).not.to.include('Emerging party');
  });

  it('only enables the overview for the centered oval, ignoring colony spaces', () => {
    const game = oval();
    expect(game.spaces.length).eq(167);
    expect(isEpicOval(game)).is.true;
    const [first, ...others] = game.spaces;
    game.spaces = [...game.spaces, {...first, id: '98', spaceType: SpaceType.COLONY}];
    expect(isEpicOval(game)).is.true;
    game.spaces = [{...first, x: first.x - 1}, ...others];
    expect(isEpicOval(game)).is.false;
    game.spaces = others;
    expect(isEpicOval(game)).is.false;
  });

  it('draws the whole surface and derives the reserve from the active seats without storing new state', async () => {
    const game = oval();
    game.gameOptions.expansions = {...game.gameOptions.expansions, moreParties: true, moon: true};
    const parties = Object.values(PartyName).slice(0, 6).map((name) => ({name, partyLeader: undefined, delegates: []}));
    const view = fakeGameModel({turmoil: {parties, ruling: parties[0].name}});
    game.turmoil = view.turmoil;
    const wrapper = mount(EpicTable, {props: {game}});
    expect(wrapper.findAll('[data-world=mars] .rift-hex')).has.length(167);
    expect(wrapper.findAll('.party-line').map((row) => row.findAll('.party-seat').length)).deep.eq([6, 6]);
    expect(wrapper.findAll('.party-line')[1].text()).to.include(PartyName.SPOME);
    const updated = {...game, spaces: [{...game.spaces[0], tileType: TileType.OCEAN}, ...game.spaces.slice(1)], oceans: 1};
    await wrapper.setProps({game: updated});
    expect(wrapper.get('[data-world=mars] .rift-hex text').text()).eq('OC');
    expect(wrapper.findAll('.rift-track')[2].text()).to.include('1 / 9');
    expect(wrapper.find('[data-world=mercury]').exists()).is.true;
  });
});
