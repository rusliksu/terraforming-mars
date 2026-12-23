import {IPlayer} from '../IPlayer';
import {NEUTRAL_COLONY_OWNER, PlayerId} from '../../common/Types';
import {IColony} from '../colonies/IColony';
import {DeferredAction} from './DeferredAction';
import {DeferredActionsQueue} from './DeferredActionsQueue';
import {Priority} from './Priority';
import {MultiSet} from 'mnemonist';

export class GiveColonyBonus extends DeferredAction {
  private waitingFor = new MultiSet<PlayerId>();
  private playersWithBonuses = new Set<PlayerId>();
  private started = false;

  constructor(
    player: IPlayer,
    public colony: IColony,
    public selfish: boolean = false, // Used for CoordinatedRaid.
  ) {
    super(player, Priority.DEFAULT);
  }

  public execute() {
    // A deferred action may be retried by a queue callback while an owner's
    // input is still pending. Rebuilding the owner multiset here would issue
    // the same colony bonus more than once.
    if (this.started) {
      return undefined;
    }
    this.started = true;

    for (const playerId of this.colony.colonies) {
      // A sold colony slot (Colony Sale) belongs to no one - it gets no bonus.
      if (playerId === NEUTRAL_COLONY_OWNER) {
        continue;
      }
      if (!this.selfish) {
        // Normal behavior; colony owners get their bonuses.
        this.waitingFor.add(playerId);
        this.playersWithBonuses.add(playerId);
      } else {
        // Selfish behavior, `player` gets all the colony bonuses.
        this.waitingFor.add(this.player.id);
        this.playersWithBonuses.add(this.player.id);
      }
    }

    if (this.playersWithBonuses.size === 0) {
      this.cb(undefined);
      return undefined;
    }

    for (const playerId of this.waitingFor.keys()) {
      const bonusPlayer = this.player.game.getPlayerById(playerId);
      this.giveColonyBonus(bonusPlayer);
    }

    return undefined;
  }

  private giveColonyBonus(player: IPlayer): void {
    if ((this.waitingFor.get(player.id) ?? 0) > 0) {
      this.waitingFor.remove(player.id);
      // A purchase can require a second input before this owner's next bonus.
      const queue = new DeferredActionsQueue();
      const input = this.colony.giveColonyBonus(player, true, queue);
      const finish = () => queue.runAll(() => this.giveColonyBonus(player));
      if (input !== undefined) {
        player.setWaitingFor(input, finish);
      } else {
        finish();
      }
    } else {
      this.playersWithBonuses.delete(player.id);
      this.doneGettingBonus();
    }
  }

  private doneGettingBonus(): void {
    if (this.playersWithBonuses.size === 0) {
      this.cb(undefined);
    }
  }
}
