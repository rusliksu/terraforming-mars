import {IPlayer} from '../IPlayer';
import {SelectParty} from '../inputs/SelectParty';
import {InputError} from '@/server/inputs/InputError';
import {DeferredAction} from './DeferredAction';
import {Priority} from './Priority';
import {SelectPaymentDeferred} from './SelectPaymentDeferred';
import {Delegate, Turmoil} from '../turmoil/Turmoil';
import {toName} from '../../common/utils/utils';

export type Options = {
  /** The number of delegates to replace. Default is 1. */
  count?: number,
  /** If defined, this action is used to replace another player's delegates */
  replace?: Delegate | undefined,
  /** Cost for sending this delegate. Default is no cost. */
  cost?: number,
  freeStandardAction?: boolean,
}
export class SendDelegateToArea extends DeferredAction {
  private turmoil: Turmoil;

  constructor(
    player: IPlayer,
    public title: string = 'Select where to send a delegate',
    public options: Options = {},
  ) {
    super(player, Priority.DEFAULT);
    this.turmoil = Turmoil.getTurmoil(player.game);
  }

  private getAvailableParties(count: number) {
    let parties = this.turmoil.availableParties(count);
    if (this.options.replace) {
      parties = this.turmoil.parties.filter((party) => {
        if (party.delegates.size < 2) {
          return false;
        }

        for (const delegate of party.delegates) {
          if (delegate !== this.options.replace) {
            continue;
          }
          if (delegate !== party.partyLeader) {
            return true;
          }
          return party.delegates.get(this.options.replace) > 1;
        }
        return false;
      });
    }

    return parties.map(toName);
  }

  public execute() {
    // Never sends, logs or counts more delegates than the reserve holds
    const numDelegateToSend = Math.min(this.options.count ?? 1, this.turmoil.delegateReserve.get(this.player));
    const availableParties = this.getAvailableParties(numDelegateToSend);
    if (numDelegateToSend === 0 || availableParties.length === 0) {
      return undefined;
    }

    const lastDelegate = this.turmoil.parliament && this.turmoil.delegateReserve.get(this.player) === numDelegateToSend &&
      this.turmoil.parliament.opposition.some((party) => availableParties.includes(party.name));
    const sendDelegate = new SelectParty(this.title, 'Send delegate', availableParties, lastDelegate)
      .andThen((partyName) => {
        if (this.turmoil.parliament && (!this.getAvailableParties(numDelegateToSend).includes(partyName) ||
            this.turmoil.delegateReserve.get(this.player) < numDelegateToSend)) {
          throw new InputError('Invalid party selected');
        }
        if (this.options.cost) {
          this.player.game.defer(new SelectPaymentDeferred(this.player, this.options.cost, {title: 'Select how to pay for send delegate action'}));
        }

        for (let i = 0; i < numDelegateToSend; i++) {
          if (this.options.replace) {
            this.turmoil.replaceDelegateFromParty(this.options.replace, this.player, partyName, this.player.game);
          } else {
            this.turmoil.sendDelegateToParty(this.player, partyName, this.player.game);
          }
        }

        if (this.options?.freeStandardAction === true) {
          this.turmoil.usedFreeDelegateAction.add(this.player);
        }
        this.player.totalDelegatesPlaced += numDelegateToSend;
        this.player.game.log('${0} sent ${1} delegate(s) in ${2} area', (b) => b.player(this.player).number(numDelegateToSend).partyName(partyName));
        return undefined;
      });

    return sendDelegate;
  }
}
