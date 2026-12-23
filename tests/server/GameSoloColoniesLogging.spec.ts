import {expect} from 'chai';
import {formatMessage, testGame} from '../TestingUtils';

describe('Solo colonies setup logging', () => {
  it('logs the megacredit production loss when removing a colony in solo games', () => {
    const [game, player] = testGame(1, {expansions: {colonies: true}});

    expect(player.production.megacredits).eq(-2);
    expect(game.gameLog.map(formatMessage)).includes(`${player.color} lost 2:p:mc:`);
  });
});
