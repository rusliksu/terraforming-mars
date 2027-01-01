import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import GameEnd from '@/client/components/GameEnd.vue';
import VictoryPointChart from '@/client/components/gameend/VictoryPointChart.vue';
import WrybitGameEnd from '@/client/wrybit/pages/GameEnd.vue';
import {fakeGameModel, fakePlayerViewModel, fakePublicPlayerModel, fakeVictoryPointsBreakdown} from './testHelpers';
import {ConglomeratesTeamModel} from '@/common/models/ConglomeratesModel';
import {Difficulty} from '@/common/automa/AutomaTypes';

function fakeAutomaParticipant(total: number, instantWin: boolean, options: {humanMegacredits?: number, victoryPointsByGeneration?: Array<number>} = {}) {
  const {humanMegacredits = 10, victoryPointsByGeneration = []} = options;
  const marsBotPlayer = fakePublicPlayerModel({
    name: 'MarsBot',
    color: 'bronze',
    id: undefined,
    megacredits: 0,
    victoryPointsBreakdown: fakeVictoryPointsBreakdown({total}),
    victoryPointsByGeneration,
    globalParameterSteps: {'temperature': 2, 'oceans': 1},
    marsBot: {difficulty: Difficulty.NORMAL, tracks: [], actionDeckSize: 0, bonusDeckSize: 0, instantWin},
  });
  const participant = fakePlayerViewModel({game: fakeGameModel({mode: 'automa'})});
  participant.players[0].megacredits = humanMegacredits;
  participant.players.push(marsBotPlayer);
  return participant;
}

describe('GameEnd', () => {
  it('links to the replay with spectator access from a player results page', () => {
    const playerView = fakePlayerViewModel();
    playerView.game.spectatorId = 'sreplay-link';
    const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant: playerView}});
    expect(wrapper.get('a[href^="replay?"]').attributes('href')).eq('replay?id=sreplay-link');
    expect(wrapper.get('.game-end-spectator a').attributes('href')).eq(`${window.location.origin}/spectator?id=sreplay-link`);
  });

  it('mounts without errors', () => {
    const wrapper = shallowMount(GameEnd, {
      ...globalConfig,
      props: {
        participant: fakePlayerViewModel(),
      },
    });
    expect(wrapper.exists()).to.be.true;
    expect(wrapper.text()).to.contain('Rematch (same setup)');
    expect(wrapper.text()).not.to.contain('Spectator:');
    const rematchLink = wrapper.findAll('a').find((link) => link.text().includes('Rematch (same setup)'));
    expect(rematchLink).to.not.be.undefined;
    expect(rematchLink?.attributes('title')).to.eq('Start a new game with the same initial setup');
    expect(rematchLink?.attributes('href')).to.contain('new-game?cloneGameId=');
  });

  for (const run of [
    {isSoloModeWin: true, expected: 'You win!'},
    {isSoloModeWin: false, expected: 'Sorry, you lose.'},
  ] as const) {
    it('shows the solo result ' + JSON.stringify(run), () => {
      const participant = fakePlayerViewModel({game: fakeGameModel({mode: 'solo', isSoloModeWin: run.isSoloModeWin})});
      const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant}});
      expect(wrapper.get('.game_end h2').text()).eq(run.expected);
      expect(wrapper.find('.game-end-winner-announcement').exists()).eq(run.isSoloModeWin);
    });
  }

  it('uses M€ to break VP ties and announces both winners of an exact tie in a regular game', () => {
    const players = [
      fakePublicPlayerModel({id: 'p-red', color: 'red', name: 'Red', megacredits: 1}),
      fakePublicPlayerModel({id: 'p-blue', color: 'blue', name: 'Blue', megacredits: 5}),
      fakePublicPlayerModel({id: 'p-green', color: 'green', name: 'Green', megacredits: 5}),
    ];
    const participant = fakePlayerViewModel({players, thisPlayer: players[0], game: fakeGameModel({mode: 'multiplayer'})});
    const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant}});

    expect(wrapper.findAll('[data-test="result-place"] + td').map((cell) => cell.text())).deep.eq(['Blue', 'Green', 'Red']);
    expect(wrapper.findAll('[data-test="result-place"]').map((cell) => cell.text())).deep.eq(['1', '1', '3']);
    expect(wrapper.findAll('.game-end-winner-announcement .log-player').map((name) => name.text())).deep.eq(['Blue', 'Green']);
  });

  it('places surrendered players in a shared remaining-place range and marks them', () => {
    const winner = fakePublicPlayerModel({
      id: 'p-winner' as any,
      name: 'Winner',
      victoryPointsBreakdown: {total: 70},
    });
    const surrendered = fakePublicPlayerModel({
      id: 'p-surrendered' as any,
      name: 'Surrendered',
      isBotControlled: true,
      isSurrendered: true,
      victoryPointsBreakdown: {total: 100},
    });
    const wrapper = shallowMount(GameEnd, {
      ...globalConfig,
      props: {
        participant: fakePlayerViewModel({
          game: fakeGameModel({mode: 'multiplayer'}),
          players: [surrendered, winner],
          thisPlayer: winner,
        }),
      },
    });

    expect((wrapper.vm as any).playersInPlace.map((player: {name: string}) => player.name)).deep.eq(['Winner', 'Surrendered']);
    expect((wrapper.vm as any).getPlayerPlaceLabel(winner)).eq('1');
    expect((wrapper.vm as any).getPlayerPlaceLabel(surrendered)).eq('2');
    const flag = wrapper.find('[data-test="surrendered-player-flag"]');
    expect(flag.exists()).eq(true);
    expect(flag.attributes('title')).eq('Surrendered');
    expect(wrapper.find('.bot-controlled-marker').exists()).eq(true);
    expect(wrapper.text()).not.to.contain('Left');
  });

  it('ties all surrendered players across the remaining places', () => {
    const winner = fakePublicPlayerModel({
      id: 'p-winner' as any,
      name: 'Winner',
      victoryPointsBreakdown: {total: 70},
    });
    const lowCash = fakePublicPlayerModel({
      id: 'p-low-cash' as any,
      name: 'Low cash',
      isSurrendered: true,
      megacredits: 5,
      victoryPointsBreakdown: {total: 100},
    });
    const highCash = fakePublicPlayerModel({
      id: 'p-high-cash' as any,
      name: 'High cash',
      isSurrendered: true,
      megacredits: 15,
      victoryPointsBreakdown: {total: 100},
    });
    const wrapper = shallowMount(GameEnd, {
      ...globalConfig,
      props: {
        participant: fakePlayerViewModel({
          game: fakeGameModel({mode: 'multiplayer'}),
          players: [lowCash, winner, highCash],
          thisPlayer: winner,
        }),
      },
    });

    expect((wrapper.vm as any).playersInPlace.map((player: {name: string}) => player.name)).deep.eq(['Winner', 'Low cash', 'High cash']);
    expect((wrapper.vm as any).getPlayerPlaceLabel(winner)).eq('1');
    expect((wrapper.vm as any).getPlayerPlaceLabel(lowCash)).eq('2–3');
    expect((wrapper.vm as any).getPlayerPlaceLabel(highCash)).eq('2–3');
    expect(wrapper.findAll('[data-test="result-place"]').map((cell) => cell.text())).deep.eq(['1', '2–3', '2–3']);
  });

  it('explains where every end-game navigation entry leads', () => {
    const playerView = fakePlayerViewModel();
    playerView.game.spectatorId = 'sreplay-link';
    const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant: playerView}});

    const tooltipFor = (text: string) => wrapper.findAll('a')
      .find((link) => link.text().includes(text))?.attributes('data-tooltip');

    expect(tooltipFor('Game replay')).eq('Watch the saved states of this game');
    expect(tooltipFor('Create New Game')).eq('Start a new game and invite the other players');
    expect(tooltipFor('Rematch (same setup)')).eq('Open a new lobby with the same settings');
    expect(tooltipFor('Go to main page')).eq('Main menu: start a game or open the guides');
    expect(tooltipFor('Elo & History')).eq('Elo ratings and finished games');

    // The entries explain themselves through tooltips; no extra plaque on the page.
    expect(wrapper.find('[data-test="end-game-navigation-hint"]').exists()).is.false;
    expect(wrapper.find('.game-end-navigation-hint').exists()).is.false;
  });

  it('ranks players by their team\'s combined score in a Conglomerates game, not their own individual total', () => {
    // Red has the highest INDIVIDUAL total (10), but red+yellow's team total (13) is lower
    // than blue+green's (16) -- milestone/award VP is team-only, so ranking must go by team.
    const players = [
      fakePublicPlayerModel({color: 'red', victoryPointsBreakdown: {total: 10}, megacredits: 0}),
      fakePublicPlayerModel({color: 'blue', victoryPointsBreakdown: {total: 5}, megacredits: 0}),
      fakePublicPlayerModel({color: 'yellow', victoryPointsBreakdown: {total: 3}, megacredits: 0}),
      fakePublicPlayerModel({color: 'green', victoryPointsBreakdown: {total: 3}, megacredits: 0}),
    ];
    const teamA: ConglomeratesTeamModel = {
      id: 'team-1', playerIds: [], playerColors: ['red', 'yellow'], teamColor: 'orange',
      memberScores: [10, 3], name: 'Team A',
      victoryPoints: {players: 13, milestones: 0, awards: 0, bonuses: 0, total: 13},
    };
    const teamB: ConglomeratesTeamModel = {
      id: 'team-2', playerIds: [], playerColors: ['blue', 'green'], teamColor: 'purple',
      memberScores: [5, 3], name: 'Team B',
      victoryPoints: {players: 8, milestones: 8, awards: 0, bonuses: 0, total: 16},
    };
    const wrapper = shallowMount(GameEnd, {
      ...globalConfig,
      props: {
        participant: fakePlayerViewModel({
          players,
          game: fakeGameModel({mode: 'multiplayer', conglomerates: {teams: [teamA, teamB]}}),
        }),
      },
    });

    const vm = wrapper.vm as any;
    expect(vm.winners.map((p: any) => p.color)).to.have.members(['blue', 'green']);
  });

  // The human scores 20.
  for (const run of [
    {total: 15, instantWin: false, expected: 'You beat MarsBot! (20 vs 15)'},
    {total: 20, instantWin: false, expected: 'MarsBot wins! (20 vs 20)Tie goes to MarsBot!'},
    {total: 25, instantWin: false, expected: 'MarsBot wins! (25 vs 20)'},
    {total: 15, instantWin: true, expected: 'MarsBot wins! (Generation 1 reached)'},
  ] as const) {
    it('announces the winner against MarsBot ' + JSON.stringify(run), () => {
      const participant = fakeAutomaParticipant(run.total, run.instantWin);
      const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant}});
      expect(wrapper.find('.game_end > div').text()).to.eq(run.expected);
      expect(wrapper.find('.game-end-winner-announcement').exists()).is.false;
    });
  }

  for (const run of [
    {instantWin: false, expected: {row: true, column: true, chartLine: true}},
    {instantWin: true, expected: {row: false, column: false, chartLine: false}},
  ] as const) {
    it('shows no MarsBot score after its win at the generation limit, ' + JSON.stringify(run), () => {
      const participant = fakeAutomaParticipant(30, run.instantWin, {victoryPointsByGeneration: [21, 25]});
      const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant}});
      const botNameCell = wrapper.findAll('[data-test="result-place"] + td').find((cell) => cell.text() === 'MarsBot');
      const botDetailsTitle = wrapper.findAll('.game-end-player').find((title) => title.text() === 'MarsBot');

      expect({
        row: botNameCell !== undefined,
        column: botDetailsTitle !== undefined,
        chartLine: wrapper.findComponent(VictoryPointChart).props('datasets').some((dataset) => dataset.label === 'MarsBot'),
      }).deep.eq(run.expected);
      if (!run.instantWin) {
        expect(botNameCell?.find('a').exists()).is.false;
        expect(botDetailsTitle?.find('a').exists()).is.false;
      }
    });
  }

  for (const run of [
    {total: 15, humanMegacredits: 10, expected: ['blue', 'MarsBot']},
    {total: 20, humanMegacredits: 10, expected: ['MarsBot', 'blue']},
    {total: 20, humanMegacredits: 0, expected: ['MarsBot', 'blue']},
    {total: 25, humanMegacredits: 10, expected: ['MarsBot', 'blue']},
  ] as const) {
    it('ranks MarsBot with the other players ' + JSON.stringify(run), () => {
      const participant = fakeAutomaParticipant(run.total, false, {humanMegacredits: run.humanMegacredits});
      const wrapper = shallowMount(GameEnd, {...globalConfig, props: {participant}});
      expect(wrapper.findAll('[data-test="result-place"] + td').map((cell) => cell.text())).deep.eq(run.expected);
      expect(wrapper.findAll('[data-test="result-place"]').map((cell) => cell.text())).deep.eq(['1', '2']);
    });
  }

  it('Wrybit ranks MarsBot first on a VP tie even when the human has more M€', () => {
    const participant = fakeAutomaParticipant(20, false, {humanMegacredits: 10});
    const wrapper = shallowMount(WrybitGameEnd, {...globalConfig, props: {participant}});

    expect(wrapper.get('.game-end-winer-announcement').text()).to.contain('Tie goes to MarsBot!');
    expect(wrapper.findAll('.game-end-player-cell').map((cell) => cell.text())).deep.eq(['MarsBot', 'blue']);
    const winnerCell = wrapper.get('.game-end-winner-row .game-end-player-cell');
    expect(winnerCell.text()).eq('MarsBot');
    expect(winnerCell.find('a').exists()).is.false;
  });

  it('Wrybit announces the generation-limit win without ranking MarsBot or highlighting the human', () => {
    const participant = fakeAutomaParticipant(15, true);
    const wrapper = shallowMount(WrybitGameEnd, {...globalConfig, props: {participant}});

    expect(wrapper.get('.game-end-winer-announcement').text()).eq('MarsBot wins! (Generation 1 reached)');
    expect(wrapper.findAll('.game-end-player-cell').map((cell) => cell.text())).deep.eq(['blue']);
    expect(wrapper.find('.game-end-winner-row').exists()).is.false;
  });
});
