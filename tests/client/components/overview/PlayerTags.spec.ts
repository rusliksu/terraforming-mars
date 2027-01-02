import {mount, shallowMount, VueWrapper, DOMWrapper} from '@vue/test-utils';
import {globalConfig} from '../getLocalVue';
import {expect} from 'chai';
import {CardName} from '@/common/cards/CardName';
import PlayerTags from '@/client/components/overview/PlayerTags.vue';
import {PlayerViewModel, PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {RecursivePartial} from '@/common/utils/utils';
import {Tag} from '@/common/cards/Tag';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {asComplete} from '../utils/models';
import {nextTick} from 'vue';

describe('PlayerTags', () => {
  let wrapper: VueWrapper<InstanceType<typeof PlayerTags>>;

  beforeEach(() => {
    const player: RecursivePartial<PublicPlayerModel> = {
      color: 'blue',
      tableau: [
        {
          name: CardName.CRESCENT_RESEARCH_ASSOCIATION, // 1/3 VP per moon tag
        },
        {
          name: CardName.ACQUIRED_COMPANY,
          discount: [{tag: Tag.MICROBE, amount: 1}],
        },
        {
          name: CardName.BACTOVIRAL_RESEARCH,
          discount: [{tag: Tag.VENUS, amount: 1}, {tag: Tag.MICROBE, amount: 2}],
        },
        {
          name: CardName.MOON_TETHER,
          discount: [{tag: undefined, amount: 4}],
        },
        {
          // 1/2 VP per Venus tag
          name: CardName.CULTIVATION_OF_VENUS,
        },
        {
          // 1 VP per Moon tag
          name: CardName.LUNA_SENATE,
        },
        {
          // 1 VP per adjacent city tile (uses nextToThis)
          name: CardName.COMMERCIAL_DISTRICT,
        },
        {
          name: CardName.EARTH_EMBASSY,
        },
      ],
      tags: {
        [Tag.BUILDING]: 0,
        [Tag.SPACE]: 0,
        [Tag.SCIENCE]: 0,
        [Tag.POWER]: 0,
        [Tag.EARTH]: 0,
        [Tag.JOVIAN]: 0,
        [Tag.VENUS]: 0,
        [Tag.PLANT]: 0,
        [Tag.MICROBE]: 0,
        [Tag.ANIMAL]: 0,
        [Tag.CITY]: 0,
        [Tag.CRIME]: 0,
        [Tag.EVENT]: 0,
      },
      underworldData: {
        tokens: [],
      },
      conglomeratesData: {
        coordination: 0,
      },
      victoryPointsBreakdown: {
        total: 1,
      },
      terraformRating: 100,
    };
    const playerView: RecursivePartial<PlayerViewModel> = {
      thisPlayer: player,
      id: 'playerid-foo',
      game: {
        gameOptions: {
          expansions: {
            corpera: true,
            promo: false,
            venus: true,
            colonies: false,
            prelude: false,
            prelude2: false,
            turmoil: false,
            community: false,
            ares: false,
            moon: false,
            pathfinders: false,
            ceo: false,
            starwars: false,
            underworld: false,
          },
          showTimers: false,
        },
        tags: [
          Tag.BUILDING,
          Tag.SPACE,
          Tag.SCIENCE,
          Tag.POWER,
          Tag.EARTH,
          Tag.JOVIAN,
          Tag.VENUS,
          Tag.PLANT,
          Tag.MICROBE,
          Tag.ANIMAL,
          Tag.CITY,
          Tag.EVENT,
        ],
      },
      players: [player],
    };
    wrapper = shallowMount(PlayerTags, {
      ...globalConfig,
      global: {...globalConfig.global, stubs: {TagBuffs: false, SynergyTooltip: false}},
      parentComponent: {
        methods: {
          getVisibilityState: () => {},
        },
      },
      props: {
        player: asComplete<PublicPlayerModel>(player),
        playerView: asComplete<PlayerViewModel>(playerView),
        hideZeroTags: false,
        conciseTagsViewDefaultValue: false,
      },
    });
  });

  function elem(tag: Tag | 'all'): DOMWrapper<Element> {
    return wrapper.find(`[data-test="discount-${tag}"]`);
  }

  function amount(e: DOMWrapper<Element>): string {
    return e.attributes()['amount'];
  }

  it('tag discounts - microbe', () => {
    expect(amount(elem(Tag.MICROBE))).to.eq('3');
  });

  it('tag discounts - venus', () => {
    expect(amount(elem(Tag.VENUS))).to.eq('1');
  });

  it('tag discounts - all', () => {
    expect(amount(elem('all'))).to.eq('4');
  });

  it('shows the source of each discount when hovering the hand count', async () => {
    const player = {...wrapper.props('player'), cardDiscount: 1, cardsInHandNbr: 9, tableau: [
      {name: CardName.RESEARCH_OUTPOST, discount: [{amount: 1}]},
      {name: CardName.SPACE_STATION, discount: [{tag: Tag.SPACE, amount: 2}]},
    ]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player}});
    try {
      const hand = overview.get('.hand-discount');
      expect(hand.get('.megacredits').text()).eq('-2');
      expect(hand.find('.discount-mark').exists()).is.false;
      expect(hand.find('.synergy-hint').exists()).is.false;
      expect(overview.get('[data-test="discount-space"]').element.closest('.tag-and-discount')?.querySelector('.synergy-hint')).eq(null);
      expect(hand.get('.tag-count-display').text()).eq('9');
      await hand.trigger('pointerenter', {pointerType: 'mouse'});
      const sources = [...document.querySelectorAll('.hand-discount-tooltip .discount-list-source')];
      expect(sources.map((element) => element.textContent)).to.have.members(['Iapetus', 'Research Outpost', 'Space Station']);
      expect(sources.find((element) => element.textContent === 'Research Outpost')?.closest('tr')?.textContent).contains('-1');
      expect(sources.find((element) => element.textContent === 'Space Station')?.closest('tr')?.textContent).contains('Space');
      await overview.setProps({player: {...player, cardDiscount: 0, tableau: [player.tableau[1]]}});
      expect(hand.find('.megacredits').exists()).is.false;
      expect(hand.find('.synergy-hint').exists()).is.false;
      await overview.setProps({player: {...player, cardDiscount: 0, tableau: []}});
      expect(overview.find('.hand-discount').exists()).is.false;
    } finally {
      overview.unmount();
    }
  });

  it('keeps discounts visible without lighting up tags until they are played', async () => {
    const tags = [Tag.EARTH, Tag.JOVIAN, Tag.VENUS];
    const player = {...wrapper.props('player'), tableau: [
      {name: CardName.SPACE_LANES, discount: tags.map((tag) => ({tag, amount: 2}))},
    ]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player, hideZeroTags: true}});
    try {
      for (const tag of tags) {
        const cell = overview.get(`.tag-and-discount:has(.tag-${tag})`);
        expect(cell.get('.tag-display').classes()).contains('tag-no-show');
        expect(cell.get('.tag-count-display').classes()).contains('tag-count-no-show');
        expect(cell.get('.tag-discount').text()).eq('-2');
      }
      const earth = overview.get('.tag-and-discount:has(.tag-earth)');
      await earth.trigger('pointerenter', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-source')?.textContent).eq(CardName.SPACE_LANES);
      await overview.setProps({player: {...player, tags: {...player.tags, [Tag.EARTH]: 1}}});
      expect(earth.get('.tag-display').classes()).not.contains('tag-no-show');
      expect(earth.get('.tag-count-display').classes()).not.contains('tag-count-no-show');
      expect(earth.get('.tag-count-display').text()).eq('1');
      expect(earth.get('.tag-discount').text()).eq('-2');
    } finally {
      overview.unmount();
    }
  });

  it('does not mark ordinary discounts on the tag or the hand as additional effects', async () => {
    const player = {...wrapper.props('player'), tableau: [
      {name: CardName.EARTH_OFFICE, discount: [{tag: Tag.EARTH, amount: 3}]},
    ]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player}});
    try {
      const earth = overview.get('[data-test="discount-earth"]');
      expect(earth.get('.megacredits').text()).eq('-3');
      expect(earth.find('sup.discount-mark').exists()).is.false;
      expect(earth.element.closest('.tag-and-discount')?.querySelector('.synergy-hint')).eq(null);
      const hand = overview.get('.hand-discount');
      expect(hand.find('.synergy-hint').exists()).is.false;
      await overview.setProps({player: {...player, cardDiscount: 33}});
      expect(hand.get('.megacredits--wide').text()).eq('-33');
      expect(hand.find('.synergy-hint').exists()).is.false;
      await overview.setProps({player: {...player, tableau: []}});
      expect(overview.find('.discount-mark, .synergy-hint').exists()).is.false;
    } finally {
      overview.unmount();
    }
  });

  it('marks a separate trigger alongside a shield, a discount and a cash rebate only when present', async () => {
    const tableau = [
      {name: CardName.PROTECTED_HABITATS},
      {name: CardName.GMO_CONTRACT},
      {name: CardName.MICROBIOTIC_OCEANIC_FAUNA, discount: [{tag: Tag.MICROBE, amount: 3}]},
    ];
    const player = {...wrapper.props('player'), tableau};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player}});
    try {
      const discount = overview.get('[data-test="discount-microbe"]');
      expect(discount.text()).eq('-3');
      expect(overview.get('[data-test="rebate-microbe"]').text()).eq('+2');
      expect(overview.find('[data-test="protection-microbe"]').exists()).is.true;
      await overview.setProps({player: {...player, tableau: [...tableau, {name: CardName.VIRAL_ENHANCERS}]}});
      expect(discount.text()).eq('-3*');
      expect(discount.get('sup.discount-mark').attributes('aria-hidden')).eq('true');
    } finally {
      overview.unmount();
    }
  });

  it('shows public discounts on the hand counter and refreshes the amounts', async () => {
    const player = {...wrapper.props('player'), cardsInHandNbr: 8, conditionalDiscounts: [
      {source: CardName.CUTTING_EDGE_TECHNOLOGY, condition: 'requirements' as const, amount: 7},
    ]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player}});
    const hand = overview.get('.hand-discount');
    expect(hand.get('.megacredits').text()).eq('-4*');
    expect(hand.get('.tag-count-display').text()).eq('8');
    await hand.trigger('pointerenter', {pointerType: 'mouse'});
    const tooltip = document.querySelector('.hand-discount-tooltip')!;
    expect(tooltip.textContent).contains('All cards');
    expect(tooltip.textContent).contains('Microbe');
    expect(tooltip.textContent).contains('cards with requirements');
    expect(tooltip.textContent).contains('-7');
    await overview.setProps({player: {...player, conditionalDiscounts: []}});
    expect(tooltip.textContent).not.contains('cards with requirements');
    await hand.trigger('pointerleave', {pointerType: 'mouse'});
    expect(document.querySelector('.hand-discount-tooltip')).eq(null);
    await hand.trigger('focus');
    expect(document.querySelector('.hand-discount-tooltip')).not.eq(null);
    await hand.trigger('keydown', {key: 'Escape'});
    expect(document.querySelector('.hand-discount-tooltip')).eq(null);
  });

  it('totals event rebates even at zero tags and shows space event rebates as tags with all resources', async () => {
    const player = {...wrapper.props('player'), cardDiscount: 0, tableau: [
      {name: CardName.MEDIA_GROUP}, {name: CardName.INTERPLANETARY_CINEMATICS}, {name: CardName.OPTIMAL_AEROBRAKING},
    ]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player, hideZeroTags: true}});
    try {
      expect(overview.get('[data-test="rebate-event"]').text()).eq('+5');
      expect(overview.get('.tag-and-discount:has(.tag-event) .tag-count-display').classes()).contains('tag-count-no-show');
      expect(overview.find('[data-test="rebate-space"]').exists()).is.false;
      await overview.get('.hand-discount').trigger('pointerenter', {pointerType: 'mouse'});
      const tooltip = document.querySelector('.hand-discount-tooltip')!;
      expect(tooltip.textContent).contains('Rebates after play');
      expect(tooltip.textContent).not.contains('Rebates after play (M€)');
      expect(tooltip.textContent).not.contains('Space event');
      expect(tooltip.textContent).contains('Media Group');
      expect(tooltip.textContent).contains('Optimal Aerobraking');
      const optimal = Array.from(tooltip.querySelectorAll('.rebate-row'))
        .find((row) => row.textContent?.includes('Optimal Aerobraking'))!;
      expect(optimal.querySelector('[data-test="rebate-resource-megacredits"]')?.textContent).eq('+3');
      expect(optimal.querySelector('[data-test="rebate-resource-heat"]')?.textContent).eq('+3');
      expect(optimal.querySelector('.rebate-condition-tags .tag-space')).not.eq(null);
      expect(optimal.querySelector('.rebate-condition-tags .tag-event')).not.eq(null);
      expect(optimal.querySelector('.rebate-condition-tags')?.textContent).contains('Space').contains('Event');
      const media = Array.from(tooltip.querySelectorAll('.rebate-row'))
        .find((row) => row.textContent?.includes('Media Group'))!;
      expect(media.querySelector('[data-test="rebate-resource-megacredits"]')?.textContent).eq('+3');
      expect(media.querySelector('[data-test="rebate-resource-heat"]')).eq(null);
      expect(media.querySelector('.discount-icon.tag-event')).not.eq(null);
      await overview.setProps({player: {...player, tableau: []}});
      expect(overview.find('.hand-discount').exists()).is.false;
    } finally {
      overview.unmount();
    }
  });

  it('reports Spire Tech rebates in titanium as well as M€', async () => {
    const player = {...wrapper.props('player'), cardDiscount: 0, tableau: [{name: CardName.SPIRE_TECH, resources: 1}]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player, hideZeroTags: true}});
    try {
      await overview.get('.hand-discount').trigger('pointerenter', {pointerType: 'mouse'});
      const tooltip = document.querySelector('.hand-discount-tooltip')!;
      const row = Array.from(tooltip.querySelectorAll('.rebate-row'))
        .find((candidate) => candidate.textContent?.includes(CardName.SPIRE_TECH))!;
      expect(row.querySelector('[data-test="rebate-resource-megacredits"]')?.textContent).eq('+1');
      expect(row.querySelector('[data-test="rebate-resource-titanium"]')?.textContent).eq('+1');
      expect(row.textContent).contains('At least two tags');
    } finally {
      overview.unmount();
    }
  });

  it('tag discounts - earth', () => {
    expect(elem(Tag.EARTH).exists()).to.eq(false);
  });

  it('nextToThis card sets asterisk on city-count tag', () => {
    const cityCount = wrapper.vm.tagsInOrder.find((t) => t.name === SpecialTags.CITY_COUNT);
    expect(cityCount!.score?.points).to.eq(0);
    expect(cityCount!.score?.asterisk).to.eq(true);
  });

  it('opens the points badge without a second star and keeps other effects in the same popup', async () => {
    const player = {...wrapper.props('player'), tags: {...wrapper.props('player').tags, [Tag.JOVIAN]: 4},
      tableau: [{name: CardName.GANYMEDE_COLONY}, {name: CardName.WATER_IMPORT_FROM_EUROPA}],
      victoryPointsBreakdown: {...wrapper.props('player').victoryPointsBreakdown, detailsCards: [
        {cardName: CardName.GANYMEDE_COLONY, victoryPoint: 4}, {cardName: CardName.WATER_IMPORT_FROM_EUROPA, victoryPoint: 4},
      ]}};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player}});
    const jovian = overview.get('.tag-and-discount:has(.tag-jovian)');
    expect(jovian.get('.points-per-tag').text()).eq('2');
    expect(jovian.find('.synergy-hint').exists()).is.false;
    await jovian.trigger('click', {pointerType: 'touch'});
    expect(document.querySelector('.tag-score-current b')?.textContent).eq('8 VP');
    expect(document.querySelector('.tag-score-next')).to.be.null;
    expect(Array.from(document.querySelectorAll('.tag-score-source b'), (el) => el.textContent)).deep.eq(['4 VP', '4 VP']);
    await overview.setProps({player: {...player, tableau: [...player.tableau, {name: CardName.SATURN_SYSTEMS}]}});
    expect(jovian.find('.synergy-hint').exists()).is.true;
    expect(document.querySelector('.tag-buffs-source')?.textContent).eq(CardName.SATURN_SYSTEMS);
    overview.unmount();
  });

  it('tag substitution - earth embassy', () => {
    const substitution = wrapper.find('[data-test="substitution-earth"]');
    expect(substitution.exists()).to.eq(true);
    const earth = wrapper.vm.tagsInOrder.find((t) => t.name === Tag.EARTH);
    expect(earth!.substitution).to.eq(Tag.MOON);
  });

  it('tag substitution - none for science', () => {
    expect(wrapper.find('[data-test="substitution-science"]').exists()).to.eq(false);
  });

  it('shows the points just once for a single Galactic tag and one scoring card', async () => {
    const player = asComplete<PublicPlayerModel>({
      ...wrapper.props('player'),
      tableau: [{name: CardName.ARTIFICIAL_MOON}],
      tags: {...wrapper.props('player').tags, [Tag.GALACTIC]: 1},
      victoryPointsBreakdown: {detailsCards: [{cardName: CardName.ARTIFICIAL_MOON, victoryPoint: 3}]},
    });
    const playerView = wrapper.props('playerView');
    wrapper = mount(PlayerTags, {
      ...globalConfig,
      props: {
        player,
        playerView: {
          ...playerView,
          thisPlayer: player,
          game: {...playerView.game, tags: [...playerView.game.tags, Tag.GALACTIC]},
        },
      },
    });

    const galactic = wrapper.get('.tag-and-discount:has(.tag-galactic)');
    expect(galactic.get('.tag-count-display').text()).to.eq('1');
    expect(galactic.get('.points-per-tag').text()).to.eq('3');
    await galactic.trigger('click', {pointerType: 'touch'});
    expect(document.querySelector('.tag-score-source span')?.textContent).eq(CardName.ARTIFICIAL_MOON);
    expect(document.querySelector('.tag-score-source b')?.textContent).eq('3 VP');
    expect(document.querySelector('.tag-score-current')).to.be.null;
    expect(document.querySelector('.tag-score-source small')).to.be.null;
    wrapper.unmount();
  });

  it('hides Galactic when the game does not include the tag', () => {
    expect(wrapper.find('tag-count-stub[tag="galactic"]').exists()).to.eq(false);
  });

  it('updates when the player changes', async () => {
    const player: PublicPlayerModel = wrapper.props('player');
    await wrapper.setProps({
      player: {
        ...player,
        tableau: [...player.tableau, {name: CardName.ANTS, discount: [{tag: Tag.MICROBE, amount: 5}]}],
      },
    });
    expect(amount(elem(Tag.MICROBE))).to.eq('8');
  });

  it('shows the fleet count after colonies without a redundant hint for Sky Docks', () => {
    const basePlayer: PublicPlayerModel = wrapper.props('player');
    const baseView: ViewModel = wrapper.props('playerView');
    const player = asComplete<PublicPlayerModel>({
      ...basePlayer,
      fleetSize: 2,
      tableau: [{name: CardName.SKY_DOCKS, discount: [{amount: 1}]}],
    });
    const playerView = asComplete<ViewModel>({
      ...baseView,
      thisPlayer: player,
      players: [player],
      game: {
        ...baseView.game,
        gameOptions: {
          ...baseView.game.gameOptions,
          expansions: {...baseView.game.gameOptions.expansions, colonies: true},
        },
      },
    });
    wrapper = mount(PlayerTags, {
      ...globalConfig,
      parentComponent: {methods: {getVisibilityState: () => {}}},
      props: {player, playerView, hideZeroTags: false, conciseTagsViewDefaultValue: false},
    });
    const tags = wrapper.findAll('.player-tags-secondary .tag-count-container');
    const colony = tags.findIndex((tag) => tag.find('.tag-colony-count').exists());
    const fleet = tags.findIndex((tag) => tag.find('.tag-fleet-count').exists());
    expect(colony).not.eq(-1);
    expect(fleet).eq(colony + 1);
    const fleetTag = tags[fleet]!;
    expect(fleetTag.find('.tag-count-display').text()).eq('2/2');
    expect(fleetTag.find('.tag-buffs-toggle').exists()).eq(true);
    expect(fleetTag.find('.synergy-hint, .fleet-marker').exists()).eq(false);
    expect(wrapper.find('[data-test="discount-all"]').exists()).eq(true);
    wrapper.unmount();
  });

  it('keeps unplayed trigger tags available in the compact bar', async () => {
    const player = {...wrapper.props('player'), tableau: [{name: CardName.VIRAL_ENHANCERS}]};
    const overview = mount(PlayerTags, {...globalConfig, props: {...wrapper.props(), player, hideZeroTags: true}});
    const triggers = overview.findAll('.player-tags-secondary .tag-buffs-toggle');
    expect(triggers).to.have.length(3);
    expect(triggers[0].get('.tag-display').classes()).contains('tag-no-show');
    await triggers[0].trigger('focus');
    expect(document.querySelector('.tag-buffs-source')?.textContent).eq(CardName.VIRAL_ENHANCERS);
    expect(overview.find('.tag-jovian').exists()).is.false;
    overview.unmount();
  });

  it('shows tag-trigger sources under the played tag', async () => {
    const basePlayer: PublicPlayerModel = wrapper.props('player');
    const baseView: ViewModel = wrapper.props('playerView');
    const player = asComplete<PublicPlayerModel>({
      ...basePlayer,
      fleetSize: 1,
      tableau: [{name: CardName.VENUSIAN_ANIMALS}],
    });
    const playerView = asComplete<ViewModel>({
      ...baseView,
      thisPlayer: player,
      players: [player],
    });
    wrapper = mount(PlayerTags, {
      ...globalConfig,
      parentComponent: {methods: {getVisibilityState: () => {}}},
      props: {player, playerView, hideZeroTags: false, conciseTagsViewDefaultValue: false},
    });
    const science = wrapper.findAll('.player-tags-secondary .tag-and-discount').find((tag) => tag.find('.tag-science').exists());
    expect(science?.classes()).includes('tag-buffs-toggle');
    await science!.trigger('pointerenter', {pointerType: 'mouse'});
    await nextTick();
    const popup = document.querySelector('[data-test="tag-buffs-popup"]');
    expect(popup?.textContent).contains('Venusian Animals');
    expect(popup?.textContent).contains('When you play a science tag');
    wrapper.unmount();
  });
});
