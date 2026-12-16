import {Payment, paymentTotal} from '../../common/inputs/Payment';
import {IAward} from '../awards/IAward';
import {IGame} from '../IGame';
import {IMilestone} from '../milestones/IMilestone';
import {IPlayer} from '../IPlayer';

function paidMarkdown(payment: Payment | undefined): string | undefined {
  if (payment === undefined || paymentTotal(payment) === 0) {
    return undefined;
  }
  return Payment.toLogString(payment);
}

/** Logs an award funding, including the paid resources when the player paid for it. */
export function logFundedAward(game: IGame, player: IPlayer, award: IAward, payment?: Payment): void {
  const paid = paidMarkdown(payment);
  if (paid === undefined) {
    game.log('${0} funded ${1} award', (b) => b.player(player).award(award));
  } else {
    game.log('${0} funded ${1} award [ ${2} ]', (b) => b.player(player).award(award).markdown(paid));
  }
}

/** Logs a milestone claim, including the paid resources when the player paid for it. */
export function logClaimedMilestone(game: IGame, player: IPlayer, milestone: IMilestone, payment?: Payment): void {
  const paid = paidMarkdown(payment);
  if (paid === undefined) {
    game.log('${0} claimed ${1} milestone', (b) => b.player(player).milestone(milestone));
  } else {
    game.log('${0} claimed ${1} milestone [ ${2} ]', (b) => b.player(player).milestone(milestone).markdown(paid));
  }
}
