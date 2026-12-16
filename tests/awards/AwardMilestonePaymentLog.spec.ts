import {expect} from 'chai';
import {Payment} from '../../src/common/inputs/Payment';
import {Message} from '../../src/common/logs/Message';
import {cast} from '../../src/common/utils/utils';
import {OrOptions} from '../../src/server/inputs/OrOptions';
import {SelectPayment} from '../../src/server/inputs/SelectPayment';
import {IGame} from '../../src/server/IGame';
import {testGame} from '../TestGame';
import {formatMessage, runAllActions} from '../TestingUtils';

function lastMessage(game: IGame): string {
  return formatMessage(game.gameLog[game.gameLog.length - 1]);
}

function titleMessage(title: string | Message): string {
  return typeof title === 'string' ? title : title.message;
}

describe('Award and milestone payment log', () => {
  it('shows the payment when funding an award', () => {
    const [game, player] = testGame(2);
    player.megaCredits = 8;

    const actions = cast(player.getActions(), OrOptions);
    const fundAwards = cast(actions.options.find((option) =>
      titleMessage(option.title).startsWith('Fund an award')), OrOptions);
    fundAwards.options[0].cb();
    runAllActions(game);

    const award = game.fundedAwards[0].award;
    expect(lastMessage(game)).eq(`blue funded ${award.name} award [ -8:r:mc: ]`);
  });

  it('shows the payment when claiming a milestone', () => {
    const [game, player] = testGame(2);
    player.megaCredits = 8;
    player.setTerraformRating(35);

    const actions = cast(player.getActions(), OrOptions);
    const claimMilestone = cast(actions.options.find((option) => option.title === 'Claim a milestone'), OrOptions);
    claimMilestone.options[0].cb();
    runAllActions(game);

    const milestone = game.claimedMilestones[0].milestone;
    expect(lastMessage(game)).eq(`blue claimed ${milestone.name} milestone [ -8:r:mc: ]`);
  });

  it('shows resources actually spent on a milestone', () => {
    const [game, player] = testGame(2);
    player.canUseHeatAsMegaCredits = true;
    player.heat = 8;
    player.setTerraformRating(35);

    const actions = cast(player.getActions(), OrOptions);
    const claimMilestone = cast(actions.options.find((option) => option.title === 'Claim a milestone'), OrOptions);
    claimMilestone.options[0].cb();
    runAllActions(game);
    cast(player.popWaitingFor(), SelectPayment).cb(Payment.of({heat: 8}));
    runAllActions(game);

    const milestone = game.claimedMilestones[0].milestone;
    expect(lastMessage(game)).eq(`blue claimed ${milestone.name} milestone [ -8:r:heat: ]`);
  });

  it('omits the payment for a free award', () => {
    const [game, player] = testGame(2);
    game.fundAward(player, game.awards[0]);

    expect(lastMessage(game)).eq(`blue funded ${game.awards[0].name} award`);
  });
});
