import {nextTick} from 'vue';
import {mount, shallowMount} from '@vue/test-utils';
import {globalConfig} from '../getLocalVue';
import {expect} from 'chai';
import {CardName} from '@/common/cards/CardName';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import PlayerInfo from '@/client/components/overview/PlayerInfo.vue';
import PlayedCardCounts from '@/client/components/overview/PlayedCardCounts.vue';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {RecursivePartial} from '@/common/utils/utils';
import {fakeGameModel, fakePlayerViewModel, fakePublicPlayerModel, fakeTimerModel} from '../testHelpers';
import {asComplete} from '../utils/models';

describe('PlayerInfo', () => {
  it('Played card count test', () => {
    const thisPlayer: RecursivePartial<PublicPlayerModel> = {
      color: 'blue',
      availableBlueCardActions: [CardName.BIRDS],
      tableau: [
        {name: CardName.BIRDS},
        {name: CardName.ACQUIRED_COMPANY},
        {name: CardName.BACTOVIRAL_RESEARCH},
      ],
      timer: fakeTimerModel(),
      victoryPointsBreakdown: {
        total: 1,
      },
      tags: {},
    };
    const playerView: RecursivePartial<PlayerViewModel> = {
      thisPlayer: thisPlayer,
      id: 'playerid-foo',
      game: {
        gameOptions: {
          showTimers: false,
          expansions: {},
        },
      },
      players: [thisPlayer],
    };
    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        stubs: {PlayedCardCounts: false, PlayedCardGroup: false, SynergyTooltip: false},
        mocks: {
          getVisibilityState: () => false,
          setVisibilityState: () => {},
          isServerSideRequestInProgress: false,
        },
      },
      props: {
        player: asComplete<PublicPlayerModel>(thisPlayer),
        playerView: asComplete<PlayerViewModel>(playerView),
        playerIndex: 0,
        actionLabel: 'none',
      },
    });
    expect(playerInfo.get('.played-cards-count').text()).eq('3');
    expect(playerInfo.get('[data-test="played-active"]').text()).eq('1');
    expect(playerInfo.get('[data-test="played-automated"]').text()).eq('2');
    expect(playerInfo.get('[data-test="played-event"]').text()).eq('0');
    const actions = playerInfo.getComponent(TagBuffs).props('buffs');
    expect(actions).has.length(1);
    expect(actions[0]).deep.include({source: CardName.BIRDS, kind: 'action', text: 'Action: Add an animal to this card.'});
  });

  it('lists only the played cards in the chosen filter and lets the player browse them', async () => {
    const {tableau} = fakePublicPlayerModel({tableau: [
      {name: CardName.HELION}, {name: CardName.ASIMOV}, {name: CardName.FOCUSED_ORGANIZATION},
      {name: CardName.PETS}, {name: CardName.BIRDS}, {name: CardName.ALLIED_BANK}, {name: CardName.MICRO_MILLS}, {name: CardName.ASTEROID},
    ]});
    const wrapper = mount(PlayedCardCounts, {...globalConfig, attachTo: document.body, props: {cards: tableau, compact: true}});
    const names = () => Array.from(document.querySelectorAll('.played-group-row > span:first-child'), (node) => node.textContent);
    try {
      const active = wrapper.get('[data-test="played-active"]');
      await active.trigger('pointerenter', {pointerType: 'mouse'});
      expect(names()).deep.eq([CardName.BIRDS, CardName.PETS]);
      expect(document.querySelector('.played-card-popup')).eq(null);
      const row = document.querySelector<HTMLButtonElement>('.played-group-row');
      row?.click();
      await nextTick();
      await nextTick();
      const back = document.querySelector<HTMLButtonElement>('.card-pager-return');
      expect(document.activeElement).eq(back);
      expect(document.querySelector('.card-pager-header b')?.textContent).eq('1 / 2');
      back?.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
      await nextTick();
      expect(document.querySelector('.card-pager-header b')?.textContent).eq('2 / 2');
      back?.click();
      await nextTick();
      await nextTick();
      expect(document.activeElement).eq(row);
      await active.trigger('keydown', {key: 'Escape'});
      expect(names()).deep.eq([]);

      const green = wrapper.get('[data-test="played-automated"]');
      await green.trigger('focus');
      expect(names()).deep.eq([CardName.MICRO_MILLS]);
      await green.trigger('keydown', {key: 'Escape'});
      const preludes = wrapper.get('[data-test="played-prelude"]');
      await preludes.trigger('focus');
      expect(names()).deep.eq([CardName.ALLIED_BANK, CardName.FOCUSED_ORGANIZATION]);
      await preludes.trigger('keydown', {key: 'Escape'});
      const events = wrapper.get('[data-test="played-event"]');
      await events.trigger('pointerenter', {pointerType: 'touch'});
      expect(names()).deep.eq([]);
      await events.trigger('click', {pointerType: 'touch'});
      expect(names()).deep.eq([CardName.ASTEROID]);
      await wrapper.setProps({cards: []});
      expect(document.querySelector('.played-group-popup')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('shows ongoing rules independently of available actions and counts a flipped Pharmacy Union as an event', async () => {
    const {tableau} = fakePublicPlayerModel({tableau: [
      {name: CardName.PROTECTED_HABITATS}, {name: CardName.DIRIGIBLES},
      {name: CardName.PHARMACY_UNION, isDisabled: true}, {name: CardName.BIRDS}, {name: CardName.FOCUSED_ORGANIZATION},
      {name: CardName.OLYMPUS_CONFERENCE}, {name: CardName.SOLAR_LOGISTICS}, {name: CardName.EARTH_OFFICE},
    ]});
    const wrapper = mount(PlayedCardCounts, {...globalConfig, props: {cards: tableau}});
    try {
      expect(wrapper.get('[data-test="played-event"]').text()).eq('1');
      expect(wrapper.text()).not.contains('∞');
      await wrapper.get('[data-test="played-active"]').trigger('focus');
      expect(document.querySelectorAll('.played-group-row')).to.have.length(6);
      document.querySelector<HTMLButtonElement>('.played-switch')!.click();
      await nextTick();
      const rows = Array.from(document.querySelectorAll('.played-group-row'));
      expect(rows).to.have.length(5);
      expect(rows[0].querySelector('.played-rule .tag-earth')).not.eq(null);
      expect(rows[1].textContent).contains('Solar Logistics').not.contains('Effect:');
      expect(rows[1].querySelectorAll('.played-rule')).to.have.length(2);
      expect(rows[1].querySelector('.played-rule .tag-space')).not.eq(null);
      expect(rows[1].querySelector('.played-rule .tag-event')).not.eq(null);
      expect(rows[1].querySelector('.played-rules')?.getAttribute('aria-label')).contains('space event, draw a card');
      expect(rows[2].querySelector('.played-rule .tag-science')).not.eq(null);
      expect(rows[3].querySelector('.played-rule .tag-venus')).not.eq(null);
      expect(rows[3].querySelector('.card-red-arrow')).eq(null);
      expect(rows[4].querySelector('.shield-icon')).not.eq(null);
      await wrapper.setProps({cards: []});
      expect(document.querySelector('.played-group-popup')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('separates preludes from Collector projects and explains the rest of the tableau on focus', async () => {
    const {tableau} = fakePublicPlayerModel({tableau: [
      {name: CardName.HELION}, {name: CardName.ASIMOV},
      {name: CardName.ALBEDO_PLANTS}, {name: CardName.FOCUSED_ORGANIZATION}, {name: CardName.ALLIED_BANK},
      {name: CardName.BIRDS}, {name: CardName.MICRO_MILLS}, {name: CardName.ASTEROID},
    ]});
    const counts = mount(PlayedCardCounts, {...globalConfig, props: {cards: tableau}});
    try {
      expect(counts.findAll('.played-card-tile').map((tile) => tile.text())).deep.eq(['1', '1', '1', '3']);
      expect(counts.get('.played-cards-count').text()).eq('8');
      expect(counts.find('.synergy-hint').exists()).is.false;
      await counts.get('.played-cards-count').trigger('focus');
      const popup = document.querySelector('.played-card-popup')!;
      expect(popup.textContent).contains('Corporations').contains('CEOs').contains('Preludes');
      expect(Array.from(popup.querySelectorAll('b'), (node) => node.textContent)).deep.eq(['1', '1', '1', '3', '1', '1', '8']);

      await counts.setProps({cards: []});
      expect(counts.findAll('.played-card-tile').map((tile) => tile.text())).deep.eq(['0', '0', '0']);
      expect(counts.get('.played-cards-count').text()).eq('0');
      expect(popup.querySelectorAll('b')).has.length(4);
      expect(popup.querySelector('small')).eq(null);
      await counts.get('.played-cards-count').trigger('keydown', {key: 'Escape'});
      expect(document.querySelector('.played-card-popup')).eq(null);
    } finally {
      counts.unmount();
    }
  });

  it('does not show spectator hand control to a spectator', () => {
    const player = fakePublicPlayerModel({
      color: 'blue',
      name: 'Blue',
      tableau: [{name: CardName.HELION} as any],
      spectatorCards: {
        cardsInHand: [{name: 'Micro-Mills'} as any],
        ceoCardsInHand: [],
        preludeCardsInHand: [{name: 'Self-Sufficient Settlement'} as any],
      },
    });
    const playerView = {
      id: 's-spectator-id',
      thisPlayer: undefined,
      game: fakeGameModel(),
      players: [player],
      runId: 'run-id',
    } as any as PlayerViewModel;
    const visibility: Record<string, boolean> = {};
    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mocks: {
          getVisibilityState: (key: string) => visibility[key] === true,
          setVisibilityState: (key: string, value: boolean) => {
            visibility[key] = value;
          },
          isServerSideRequestInProgress: false,
        },
      },
      props: {
        player,
        playerView,
        playerIndex: 0,
        actionLabel: 'none',
      },
    });

    expect(playerInfo.find('.played-cards-button').attributes('title')).eq('table');
    expect(playerInfo.find('.spectator-hand-button').exists()).eq(false);
    expect(visibility.spectator_hand_0).eq(undefined);
  });

  it('shows Elo rating next to the player name', () => {
    const player = fakePublicPlayerModel({
      color: 'blue',
      name: 'GydRo',
      tableau: [{name: CardName.HELION} as any],
    });
    const playerView = {
      id: 'player-id',
      thisPlayer: player,
      game: fakeGameModel(),
      players: [player],
      runId: 'run-id',
    } as any as PlayerViewModel;

    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mocks: {
          getVisibilityState: () => false,
          setVisibilityState: () => {},
          isServerSideRequestInProgress: false,
        },
      },
      props: {
        player,
        playerView,
        playerIndex: 0,
        actionLabel: 'none',
      },
    });

    const badge = playerInfo.findComponent({name: 'PlayerEloBadge'});
    expect(badge.exists()).eq(true);
    expect(badge.props('playerName')).eq('GydRo');
    expect(badge.props('compact')).eq(true);
  });

  it('passes end-game Elo delta to the rating badge', () => {
    const player = fakePublicPlayerModel({
      color: 'blue',
      name: 'GydRo',
      tableau: [{name: CardName.HELION} as any],
    });
    const playerView = {
      id: 'player-id',
      thisPlayer: player,
      game: fakeGameModel(),
      players: [player],
      runId: 'run-id',
    } as any as PlayerViewModel;

    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mocks: {
          getVisibilityState: () => false,
          setVisibilityState: () => {},
          isServerSideRequestInProgress: false,
        },
      },
      props: {
        player,
        playerView,
        playerIndex: 0,
        actionLabel: 'none',
        eloDelta: -8,
      },
    });

    const badge = playerInfo.findComponent({name: 'PlayerEloBadge'});
    expect(badge.props('eloDelta')).eq(-8);
  });

  it('shows a bot-controlled marker', () => {
    const player = fakePublicPlayerModel({isBotControlled: true});
    const playerView = {
      id: 'player-id',
      thisPlayer: player,
      game: fakeGameModel(),
      players: [player],
      runId: 'run-id',
    } as any as PlayerViewModel;

    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mocks: {
          getVisibilityState: () => false,
          setVisibilityState: () => {},
          isServerSideRequestInProgress: false,
        },
      },
      props: {player, playerView, playerIndex: 0, actionLabel: 'none'},
    });

    const marker = playerInfo.find('.bot-controlled-marker');
    expect(marker.exists()).is.true;
    expect(marker.text()).eq('BOT');
  });

  it('does not show spectator hand control to a player', () => {
    const player = fakePublicPlayerModel({
      color: 'blue',
      name: 'Blue',
      tableau: [{name: CardName.HELION} as any],
      spectatorCards: {
        cardsInHand: [{name: 'Micro-Mills'} as any],
        ceoCardsInHand: [],
        preludeCardsInHand: [],
      },
    });
    const playerView = {
      id: 'player-id',
      thisPlayer: player,
      game: fakeGameModel(),
      players: [player],
      runId: 'run-id',
    } as any as PlayerViewModel;

    const playerInfo = shallowMount(PlayerInfo, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        mocks: {
          getVisibilityState: () => false,
          setVisibilityState: () => {},
          isServerSideRequestInProgress: false,
        },
      },
      props: {
        player,
        playerView,
        playerIndex: 0,
        actionLabel: 'none',
      },
    });

    expect(playerInfo.find('.spectator-hand-button').exists()).eq(false);
  });

  for (const run of [
    {discordId: undefined, expected: undefined},
    {discordId: '111', expected: 'https://discord.com/users/111'},
  ] as const) {
    it('Discord profile link ' + JSON.stringify(run), () => {
      const thisPlayer: RecursivePartial<PublicPlayerModel> = {
        color: 'blue',
        discordId: run.discordId,
        tableau: [],
        timer: fakeTimerModel(),
        victoryPointsBreakdown: {total: 0},
        tags: {},
      };
      const playerView: RecursivePartial<PlayerViewModel> = {
        thisPlayer: thisPlayer,
        id: 'playerid-foo',
        game: {gameOptions: {showTimers: false}},
        players: [thisPlayer],
      };
      const playerInfo = shallowMount(PlayerInfo, {
        ...globalConfig,
        global: {
          ...globalConfig.global,
          mocks: {
            getVisibilityState: () => false,
            setVisibilityState: () => {},
            isServerSideRequestInProgress: false,
          },
        },
        props: {
          player: asComplete<PublicPlayerModel>(thisPlayer),
          playerView: asComplete<PlayerViewModel>(playerView),
          playerIndex: 0,
          actionLabel: 'none',
        },
      });
      const link = playerInfo.find('a.player-info-discord');
      expect(link.exists() ? link.attributes('href') : undefined).eq(run.expected);
    });
  }

  for (const run of [
    {mode: 'solo', expected: false},
    {mode: 'automa', expected: false},
    {mode: 'multiplayer', expected: true},
  ] as const) {
    it('first player badge ' + JSON.stringify(run), () => {
      const thisPlayer = fakePublicPlayerModel({color: 'blue'});
      const playerInfo = shallowMount(PlayerInfo, {
        ...globalConfig,
        global: {
          ...globalConfig.global,
          mocks: {
            getVisibilityState: () => false,
            setVisibilityState: () => {},
            isServerSideRequestInProgress: false,
          },
        },
        props: {
          player: thisPlayer,
          playerView: fakePlayerViewModel({thisPlayer, players: [thisPlayer], game: fakeGameModel({mode: run.mode})}),
          playerIndex: 0,
          actionLabel: 'none',
          firstForGen: true,
        },
      });

      expect(playerInfo.find('.icon-first-player').exists()).eq(run.expected);
    });
  }
});
