import {expect} from 'chai';
import {DirectedHeatUsage} from '@/server/cards/promo/DirectedHeatUsage';
import {SistemasSeebeck} from '@/server/cards/pathfinders/SistemasSeebeck';
import {IGame} from '@/server/IGame';
import {OrOptions} from '@/server/inputs/OrOptions';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {formatMessage, runAllActions} from '../../TestingUtils';
import {cast} from '@/common/utils/utils';

describe('DirectedHeatUsage', () => {
  let card: DirectedHeatUsage;
  let player: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    card = new DirectedHeatUsage();
    [game, player] = testGame(2);
    player.playedCards.push(card);
  });

  it('canAct', () => {
    player.stock.heat = 2;
    expect(card.canAct(player)).is.false;

    player.stock.heat = 3;
    expect(card.canAct(player)).is.true;
  });

  it('Should act, gain M€', () => {
    player.stock.heat = 3;
    card.action(player);
    runAllActions(game);

    const orOptions = cast(player.popWaitingFor(), OrOptions);
    const logStart = game.gameLog.length;
    orOptions.options[0].cb();

    expect(player.stock.heat).to.eq(0);
    expect(player.megaCredits).to.eq(4);
    expect(player.plants).to.eq(0);
    expect(game.gameLog.slice(logStart).map(formatMessage)).deep.eq([
      'blue lost 3:r:heat:',
      'blue gained 4:r:mc:',
    ]);
  });

  it('Should act, gain plants', () => {
    player.stock.heat = 3;
    card.action(player);
    runAllActions(game);

    const orOptions = cast(player.popWaitingFor(), OrOptions);
    const logStart = game.gameLog.length;
    orOptions.options[1].cb();

    expect(player.stock.heat).to.eq(0);
    expect(player.plants).to.eq(2);
    expect(player.megaCredits).to.eq(0);
    expect(game.gameLog.slice(logStart).map(formatMessage)).deep.eq([
      'blue lost 3:r:heat:',
      'blue gained 2:r:plants:',
    ]);
    expect(game.gameLog[logStart].effect).deep.eq({
      kind: 'resource', resource: 'heat', amount: -3, production: false, player: player.color,
    });
  });

  it('logs only the heat and energy actually spent with Sistemas Seebeck', () => {
    player.playedCards.push(new SistemasSeebeck());
    player.heat = 1;
    player.energy = 2;
    card.action(player);
    runAllActions(game);

    const orOptions = cast(player.popWaitingFor(), OrOptions);
    const logStart = game.gameLog.length;
    orOptions.options[1].cb();

    expect(game.gameLog.slice(logStart).map(formatMessage)).deep.eq([
      'blue lost 1:r:heat:',
      'blue lost 2:r:energy:',
      'blue gained 2:r:plants:',
    ]);
  });
});
