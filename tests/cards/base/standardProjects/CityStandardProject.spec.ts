import {expect} from 'chai';
import {CityStandardProject} from '../../../../src/server/cards/base/standardProjects/CityStandardProject';
import {formatMessage, testGame} from '../../../TestingUtils';
import {Payment} from '../../../../src/common/inputs/Payment';

describe('CityStandardProject', () => {
  it('logs the megacredit production gain', () => {
    const card = new CityStandardProject();
    const [, player] = testGame(1);
    player.megaCredits = card.cost;

    card.payAndExecute(player, Payment.of({megacredits: card.cost}));

    expect(player.game.gameLog.map(formatMessage)).includes(`${player.color} gained 1:p:mc:`);
  });
});
