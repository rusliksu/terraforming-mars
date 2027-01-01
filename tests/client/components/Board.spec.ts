import {shallowMount} from '@vue/test-utils';
import {globalConfig} from './getLocalVue';
import {expect} from 'chai';
import Board from '@/client/components/Board.vue';
import BoardSpace from '@/client/components/BoardSpace.vue';
import {EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {SpaceModel} from '@/common/models/SpaceModel';
import {SpaceType} from '@/common/boards/SpaceType';
import {DEFAULT_EXPANSIONS} from '@/common/cards/GameModule';
import {BoardName} from '@/common/boards/BoardName';
import {SpaceName} from '@/common/boards/SpaceName';
import {TileType} from '@/common/TileType';
import {blankCustomBoard} from '@/common/boards/CustomBoardDefinition';
import {decodeCustomBoard} from '@/common/boards/customBoardCodec';
import {EPIC_OVAL_CODE, LEGACY_EPIC_OVAL_CODE} from '@/client/components/create/epicOvalBoard';
import {vi} from 'vitest';

const spaces: SpaceModel[] = [
  {
    x: 0,
    y: 0,
    id: 'c01',
    bonus: [],
    spaceType: SpaceType.COLONY,
    color: undefined,
    highlight: undefined,
    tileType: undefined,
  },
  {
    x: 0,
    y: 0,
    id: 'c02',
    bonus: [],
    spaceType: SpaceType.COLONY,
    color: undefined,
    highlight: undefined,
    tileType: undefined,
  },
  {
    x: 0,
    y: 0,
    id: 'c69',
    bonus: [],
    spaceType: SpaceType.COLONY,
    color: undefined,
    highlight: undefined,
    tileType: undefined,
  },
  {
    x: 0,
    y: 0,
    id: '04',
    bonus: [],
    spaceType: SpaceType.OCEAN,
    color: undefined,
    highlight: undefined,
    tileType: undefined,
  },
];

describe('Board', () => {
  it('moves the Venus track and its bonuses off Mars only when the Venus surface is enabled', async () => {
    const expansions = {...DEFAULT_EXPANSIONS, venus: true};
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions, venusScaleLevel: 8, altVenusBoard: true, boardName: BoardName.THARSIS},
    });
    expect(wrapper.find('.global-numbers-venus .val-is-active').text()).eq('8');
    expect(wrapper.find('.global-alt-venus').exists()).is.true;
    await wrapper.setProps({expansions: {...expansions, venusPhase2: true}});
    expect(wrapper.find('.global-numbers-venus').exists()).is.false;
    expect(wrapper.find('.global-alt-venus').exists()).is.false;
    expect(wrapper.classes()).includes('board-cont--venus-relocated');
    expect(wrapper.findAll('.global-numbers-oxygen .global-numbers-value')).to.have.lengthOf(15);
    expect(wrapper.findAll('.global-numbers-temperature .global-numbers-value')).to.have.lengthOf(20);
  });

  it('has visible tiles on the board', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, tileView: 'hide', venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    const boardSpacesWrappers = wrapper.findAllComponents(BoardSpace).filter((wrapper) => {
      return wrapper.attributes('data-test') === 'board-space';
    });

    expect(
      boardSpacesWrappers.every((wrapper) => wrapper.props('tileView') === 'hide'),
    ).to.be.true;
  });

  it('has hidden tiles on the board', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    const boardSpacesWrappers = wrapper.findAllComponents(BoardSpace).filter((wrapper) => {
      return wrapper.attributes('data-test') === 'board-space';
    });

    expect(
      boardSpacesWrappers.every((wrapper) => wrapper.props('tileView') === 'show'),
    ).to.be.true;
  });

  it('emits toggleTileView on toggle button click', async () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    await wrapper.find('[data-test=hide-tiles-button]').trigger('click');
    expect(wrapper.emitted('toggleTileView')?.length).to.be.eq(1);
  });

  it('renders "show tiles" in toggle button if tiles are hidden', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    expect(wrapper.find('[data-test=hide-tiles-button]').text()).to.be.eq('show tiles');
  });

  it('renders "hide tiles" in toggle button if tiles are visible', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, tileView: 'hide', venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    expect(wrapper.find('[data-test=hide-tiles-button]').text()).to.be.eq('hide tiles');
  });

  const customSpaces: SpaceModel[] = [
    {id: '100', x: 4, y: 0, bonus: [], spaceType: SpaceType.LAND, color: undefined, highlight: undefined, tileType: undefined},
    {id: '101', x: 2, y: 2, bonus: [], spaceType: SpaceType.OCEAN, color: undefined, highlight: undefined, tileType: undefined},
    {id: '102', x: 5, y: 4, bonus: [], spaceType: SpaceType.RESTRICTED, color: undefined, highlight: undefined, tileType: undefined},
  ];
  const stretched = {
    temperature: {min: -40, max: 20, step: 2, bonuses: []},
    oxygen: {min: 0, max: 20, step: 1, bonuses: []},
    venus: {min: 0, max: 30, step: 2, bonuses: []},
    oceans: {max: 12},
    heatForTemperature: 8,
  };
  // Only the ceiling is raised -- min/step for both tracks still match official, so this should
  // keep the painted curve (capped + pegged) rather than falling back to the plain list.
  const extendedMaxOnly = {
    temperature: {min: -30, max: 20, step: 2, bonuses: []},
    oxygen: {min: 0, max: 24, step: 1, bonuses: []},
    venus: {min: 0, max: 30, step: 2, bonuses: []},
    oceans: {max: 9},
    heatForTemperature: 8,
  };

  it('positions custom-board spaces by pixel', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM},
    });
    expect(wrapper.find('#board_legend').exists()).to.be.false;

    const spaceWrappers = wrapper.findAllComponents(BoardSpace)
      .filter((w) => w.attributes('data-test') === 'board-space');
    expect(spaceWrappers).to.have.length(3);
    expect(spaceWrappers.every((w) => w.props('pixel') !== undefined)).to.be.true;
    // maxY is 4, so the middle row is y=2 (zero row-shift): left === 49*x + 6.
    const middle = spaceWrappers.find((w) => w.props('space').id === '101')!;
    expect(middle.props('pixel')).to.deep.eq({left: 49 * 2 + 6, top: 34 + 41 * 2});
    const bottom = spaceWrappers.find((w) => w.props('space').id === '102')!;
    expect(bottom.props('pixel')).to.deep.eq({left: 49 * 5 + 6 - 49, top: 34 + 41 * 4});
  });

  it('keeps the painted Mars + curved tracks for a custom board on standard parameters', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM},
    });
    expect(wrapper.find('.board-without-venus').exists()).to.be.true;
    expect(wrapper.find('.board-cont--custom').exists()).to.be.false;
    expect(wrapper.find('.global-numbers--custom').exists()).to.be.false;
    // The hex grid is transformed to fit the painted diamond.
    expect(wrapper.find('#main_board').attributes('style') ?? '').to.match(/scale\(/);
  });

  it('renders only the present cells of a carved custom board (voids are just gaps)', () => {
    const twoSpaces: SpaceModel[] = [
      {id: '100', x: 2, y: 0, bonus: [], spaceType: SpaceType.LAND, color: undefined, highlight: undefined, tileType: undefined},
      {id: '101', x: 2, y: 4, bonus: [], spaceType: SpaceType.LAND, color: undefined, highlight: undefined, tileType: undefined},
    ];
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces: twoSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM, customBoardRows: 5},
    });
    const spaceWrappers = wrapper.findAllComponents(BoardSpace)
      .filter((w) => w.attributes('data-test') === 'board-space');
    expect(spaceWrappers).to.have.length(2);
  });

  it('centres the Classic EPIC oval on the playable rows with either set of tracks', async () => {
    const oval = decodeCustomBoard(EPIC_OVAL_CODE);
    const wrapper = shallowMount(Board, {
      global: {...globalConfig.global, stubs: {EpicTracks: false}},
      props: {
        spaces: [...oval.spaces, spaces[0]], boardName: BoardName.CUSTOM, customBoardRows: oval.rows, epicOval: true,
        expansions: DEFAULT_EXPANSIONS, venusScaleLevel: 0, globalParameters: EPIC_OVAL_PARAMETERS,
      },
    });
    const grid = wrapper.get('#main_board').element as HTMLElement;
    expect(grid.style.width).eq('928px');
    expect(grid.style.height).eq('461px');
    const cells = wrapper.findAllComponents(BoardSpace).filter((cell) => cell.props('pixel') !== undefined);
    expect(cells).to.have.length(167);
    const pixels = cells.map((cell) => cell.props('pixel')!);
    expect(pixels[0].top).eq(0);
    expect(pixels[166].top + 51).eq(461);
    for (const top of new Set(pixels.map((pixel) => pixel.top))) {
      const row = pixels.filter((pixel) => pixel.top === top).map((pixel) => pixel.left);
      expect(Math.min(...row) + Math.max(...row) + 46).eq(928);
    }

    await wrapper.setProps({globalParameters: undefined});
    expect(wrapper.classes()).to.include('board-cont--epic');
    expect(grid.style.transform).eq('');
    expect(wrapper.findAll('.epic-tracks .oxygen .tick')).to.have.length(15);
    expect(wrapper.get('.oxygen .tick:has(image)').text()).eq('8');
    expect(wrapper.findAll('.water .step')).to.have.length(9);
  });

  it('aligns Classic EPIC tiles only with the loaded TTS print and restores fallback on error', async () => {
    vi.stubGlobal('__EPIC_MARS_ART__', '/assets/board/epic-mars-tts.png');
    try {
      const printed = decodeCustomBoard(EPIC_OVAL_CODE).spaces.map((s, i) => ({...s, a9: String(i + 1)}));
      const wrapper = shallowMount(Board, {
        ...globalConfig,
        props: {
          spaces: printed, boardName: BoardName.CUSTOM, customBoardRows: 19, epicOval: true,
          expansions: DEFAULT_EXPANSIONS, venusScaleLevel: 0,
        },
      });
      const grid = wrapper.get('#main_board');
      const art = grid.get('img.epic-mars-print');
      expect(grid.classes()).not.to.include('board--epic-print');
      await art.trigger('load');
      expect(grid.classes()).to.include('board--epic-print');
      const rect = (grid.element as HTMLElement).style;
      const cells = wrapper.findAllComponents(BoardSpace);
      // Centres measured on the 4020 x 2100 print, in source pixels.
      for (const [index, x, y] of [[0, 1083, 158], [74, 156, 1050], [78, 980, 1050], [92, 3864, 1050], [166, 2937, 1942]]) {
        const pixel = cells[index].props('pixel')!;
        expect((pixel.left + 23) * 4020 / parseFloat(rect.width)).closeTo(x, 1);
        expect((pixel.top + 25.5) * 2100 / parseFloat(rect.height)).closeTo(y, 1);
      }
      await art.trigger('error');
      expect(grid.classes()).not.to.include('board--epic-print');
      expect(rect.width).eq('928px');
      await wrapper.setProps({spaces: decodeCustomBoard(LEGACY_EPIC_OVAL_CODE).spaces});
      expect(grid.find('img.epic-mars-print').exists()).is.false;
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shows current steps, bonuses and ocean progress on the Classic EPIC tracks', async () => {
    const wrapper = shallowMount(Board, {
      global: {...globalConfig.global, stubs: {EpicTracks: false}},
      props: {
        spaces: decodeCustomBoard(EPIC_OVAL_CODE).spaces, boardName: BoardName.CUSTOM, customBoardRows: 19, epicOval: true,
        expansions: {...DEFAULT_EXPANSIONS, venus: true}, venusScaleLevel: 16, globalParameters: EPIC_OVAL_PARAMETERS,
        temperature: -23, oxygen_level: 6.5, oceans_count: 12,
      },
    });
    const tracks = wrapper.get('.epic-tracks');
    const ring = tracks.get('svg');
    // Both scales increase to the right, one above Mars and one below it.
    for (const kind of ['oxygen', 'temperature']) {
      const labels = ring.findAll('.' + kind + ' .tick text');
      const [left, middle, right] = [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]];
      expect(Number(left.attributes('x'))).lessThan(Number(middle.attributes('x')));
      expect(Number(middle.attributes('x'))).lessThan(Number(right.attributes('x')));
      const offset = Number(middle.attributes('y')) - Number(left.attributes('y'));
      expect(kind === 'oxygen' ? -offset : offset).greaterThan(150);
    }
    expect(ring.get('.water [aria-current]').text()).eq('12');
    expect(tracks.findAll('.temperature .tick')).to.have.length(40);
    expect(tracks.findAll('.temperature .tick:has(image)').map((tick) => tick.text())).deep.eq(['-24', '-20', '0']);
    expect(tracks.get('.oxygen .tick:has(image)').attributes('title')).eq('6% · Raise temperature one step');
    expect(tracks.findAll('.tick[aria-current]').map((tick) => tick.text())).deep.eq(['-23', '6.5', '16']);
    expect(tracks.findAll('.oxygen .reached')).to.have.length(13);
    expect(tracks.findAll('.water .step')).to.have.length(21);
    expect(tracks.findAll('.water .reached')).to.have.length(12);

    await wrapper.setProps({oceans_count: 21, oxygen_level: 15, expansions: {...DEFAULT_EXPANSIONS, venus: true, venusPhase2: true}});
    expect(tracks.find('.venus').exists()).is.false;
    expect(tracks.get('.oxygen .tick:last-child').attributes('aria-current')).eq('step');
    expect(tracks.findAll('.water .reached')).to.have.length(21);
  });

  it('keeps a carved custom board centred on its declared row count', () => {
    // Drop the bottom row: deriving the pivot from the remaining spaces would shift every
    // row horizontally (customSpacePixel), shearing the hexagon into an arrow.
    const carved = blankCustomBoard(9, 'Carved').spaces
      .filter((space) => space.y < 8)
      .map((space): SpaceModel => ({id: space.id, x: space.x, y: space.y, bonus: [], spaceType: space.spaceType,
        color: undefined, highlight: undefined, tileType: undefined}));
    const wrapper = shallowMount(Board, {...globalConfig,
      props: {spaces: carved, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM, customBoardRows: 9}});
    const rows = new Map<number, {min: number, max: number}>();
    for (const space of wrapper.findAllComponents(BoardSpace)) {
      const model = space.props('space') as SpaceModel;
      const pixel = space.props('pixel') as {left: number} | undefined;
      if (pixel === undefined) {
        continue;
      }
      const row = rows.get(model.y) ?? {min: Infinity, max: -Infinity};
      row.min = Math.min(row.min, pixel.left);
      row.max = Math.max(row.max, pixel.left);
      rows.set(model.y, row);
    }
    expect(rows.size).eq(8);
    const centres = [...rows.values()].map((row) => (row.min + row.max) / 2);
    expect(new Set(centres).size).eq(1, 'all present rows share one vertical axis');
  });

  it('keeps the painted Mars + curved tracks when only oceans.max is customized', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: {
          temperature: {min: -30, max: 8, step: 2, bonuses: []},
          oxygen: {min: 0, max: 14, step: 1, bonuses: []},
          venus: {min: 0, max: 30, step: 2, bonuses: []},
          oceans: {max: 3},
          heatForTemperature: 8,
        },
      },
    });
    expect(wrapper.find('.board-without-venus').exists()).to.be.true;
    expect(wrapper.find('.board-cont--custom').exists()).to.be.false;
    expect(wrapper.find('.global-numbers--custom').exists()).to.be.false;
    expect(wrapper.find('#main_board').attributes('style') ?? '').to.match(/scale\(/);
    // The oceans readout itself is always a plain count/max text, curved layout or not -- it
    // just needs to reflect the customized max, which it does regardless of this fix.
    expect(wrapper.find('.global-numbers-oceans').text()).to.contain('0/3');
  });

  it('drops the painting for a plain readout when parameters are stretched', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM, globalParameters: stretched},
    });
    expect(wrapper.find('.board-cont--custom').exists()).to.be.true;
    expect(wrapper.find('.board-with-venus').exists()).to.be.false;
    expect(wrapper.find('.board-without-venus').exists()).to.be.false;
    expect(wrapper.find('.global-numbers--custom').exists()).to.be.true;
    // Locks in that the "+N" badges are painted-curve-only UI, never shown in the plain-list
    // fallback -- stretched's own maxes (20/20) are also past official, but that shouldn't matter.
    expect(wrapper.find('.global-numbers-temperature-extra').exists()).to.be.false;
    expect(wrapper.find('.global-numbers-oxygen-extra').exists()).to.be.false;
  });

  it('keeps the painted Mars + curved tracks when only temperature/oxygen max is stretched', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: extendedMaxOnly,
      },
    });
    expect(wrapper.find('.board-without-venus').exists()).to.be.true;
    expect(wrapper.find('.board-cont--custom').exists()).to.be.false;
    expect(wrapper.find('.global-numbers--custom').exists()).to.be.false;
    expect(wrapper.find('#main_board').attributes('style') ?? '').to.match(/scale\(/);
  });

  it('caps rendered track marks at the official max even when the configured max is higher', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: extendedMaxOnly, oxygen_level: 0, temperature: -30,
      },
    });
    // Official: oxygen 0..14 step 1 = 15 marks; temperature -30..8 step 2 = 20 marks.
    expect(wrapper.find('.global-numbers-oxygen').findAll('.global-numbers-value')).to.have.length(15);
    expect(wrapper.find('.global-numbers-temperature').findAll('.global-numbers-value')).to.have.length(20);
    expect(wrapper.find('.global-numbers-oxygen').find('.val-16').exists()).to.be.false;
    expect(wrapper.find('.global-numbers-oxygen').find('.val-20').exists()).to.be.false;
    expect(wrapper.find('.global-numbers-oxygen').find('.val-24').exists()).to.be.false;
    // Temperature's own official values are all even too, so -- unlike oxygen's 16/20/24 -- 10 is
    // only reachable if the capping didn't happen (stretched max is 20, so 10 would otherwise be
    // a real mark).
    expect(wrapper.find('.global-numbers-temperature').find('.val-10').exists()).to.be.false;
    expect(wrapper.find('.global-numbers-temperature').find('.val-20').exists()).to.be.false;
  });

  it('pegs the marker at the official max once the live value exceeds it', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: extendedMaxOnly, oxygen_level: 18, temperature: 12,
      },
    });
    const oxygenActive = wrapper.find('.global-numbers-oxygen').findAll('.val-is-active');
    expect(oxygenActive).to.have.length(1);
    expect(oxygenActive[0].classes()).to.include('val-14');

    const temperatureActive = wrapper.find('.global-numbers-temperature').findAll('.val-is-active');
    expect(temperatureActive).to.have.length(1);
    expect(temperatureActive[0].classes()).to.include('val-8');
  });

  it('shows the extra-steps badge with the right count once past official max', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: extendedMaxOnly, oxygen_level: 18, temperature: 12,
      },
    });
    expect(wrapper.find('.global-numbers-oxygen-extra').text()).to.eq('+4');
    expect(wrapper.find('.global-numbers-temperature-extra').text()).to.eq('+2');
  });

  it('hides the extra-steps badge while at or below the official max', () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: extendedMaxOnly, oxygen_level: 10, temperature: -10,
      },
    });
    expect(wrapper.find('.global-numbers-oxygen-extra').exists()).to.be.false;
    expect(wrapper.find('.global-numbers-temperature-extra').exists()).to.be.false;
  });

  it('still falls back fully when a venus-only stretch leaves temperature/oxygen standard', () => {
    const venusExtended = {
      temperature: {min: -30, max: 8, step: 2, bonuses: []},
      oxygen: {min: 0, max: 14, step: 1, bonuses: []},
      venus: {min: 0, max: 40, step: 2, bonuses: []},
      oceans: {max: 9},
      heatForTemperature: 8,
    };
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, expansions: DEFAULT_EXPANSIONS, tileView: 'show', venusScaleLevel: 0, boardName: BoardName.CUSTOM,
        globalParameters: venusExtended,
      },
    });
    expect(wrapper.find('.global-numbers--custom').exists()).to.be.true;
    expect(wrapper.find('.board-cont--custom').exists()).to.be.true;
  });

  it('renders the configured oval tracks and their active marks', async () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {
        spaces: customSpaces, boardName: BoardName.CUSTOM, expansions: DEFAULT_EXPANSIONS, venusScaleLevel: 0,
        globalParameters: EPIC_OVAL_PARAMETERS, temperature: -23, oxygen_level: 6.5, oceans_count: 12,
      },
    });
    const temperature = wrapper.get('.global-numbers-temperature');
    const oxygen = wrapper.get('.global-numbers-oxygen');
    expect(temperature.findAll('.global-numbers-value')).to.have.length(40);
    expect(oxygen.findAll('.global-numbers-value')).to.have.length(31);
    expect(temperature.get('.val-is-active').text()).to.eq('-23');
    expect(oxygen.get('.val-is-active').text()).to.eq('6.5');
    expect(oxygen.get('.val-6').attributes('title')).to.eq('Raise temperature one step');
    expect(oxygen.get('.val-8').attributes('title')).to.be.undefined;
    expect(wrapper.get('.global-numbers-oceans').text()).to.eq('12/21');

    await wrapper.setProps({temperature: 9, oxygen_level: 15, oceans_count: 21});
    expect(temperature.get('.val-is-active').text()).to.eq('+9');
    expect(oxygen.get('.val-is-active').text()).to.eq('15');
    expect(wrapper.get('.global-numbers-oceans .board-ocean-checkmark').attributes('alt')).to.eq('Completed!');
  });

  it('updates off-Mars spaces when the spaces change', async () => {
    const wrapper = shallowMount(Board, {
      ...globalConfig,
      props: {spaces, expansions: DEFAULT_EXPANSIONS, venusScaleLevel: 0, boardName: BoardName.THARSIS},
    });

    const updated = spaces.map((s) => s.id === SpaceName.GANYMEDE_COLONY ? {...s, tileType: TileType.CITY} : s);
    await wrapper.setProps({spaces: updated});

    const ganymede = wrapper.findAllComponents(BoardSpace).find((w) => w.props('text') === 'Ganymede Colony');
    expect(ganymede?.props('space').tileType).to.eq(TileType.CITY);
  });
});
