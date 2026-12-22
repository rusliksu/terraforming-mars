import {MilestoneName} from '../../common/ma/MilestoneName';
import {BoardName} from '../../common/boards/BoardName';
import {IPlayer} from '../IPlayer';
import {IGame} from '../IGame';
import {ConglomeratesExpansion} from '../conglomerates/ConglomeratesExpansion';
import {IMarsBot} from '@/server/automa/IMarsBot';

export interface IMilestone {
  name: MilestoneName;
  description: string;
  canClaim(player: IPlayer): boolean;
  getScore(player: IPlayer): number;
  /** Threshold that applies in this game, when it is dynamic. */
  thresholdFor?(game: IGame): number | undefined;
  /** How MarsBot meets the criteria. */
  automaDescription?: string;
  /** The automa description for this milestone, when played on certain maps. */
  automaMapDescriptions?: Partial<Record<BoardName, string>>;
  /**
   * Whether MarsBot meets the criteria.
   *
   * Only for milestones where the automa rules differ from `canClaim` for MarsBot's player.
   */
  marsBotCanClaim?(marsBot: IMarsBot): boolean;
  /**
   * Counts the steps `player` is from meeting this milestone, 0 when they meet it.
   *
   * Left out when the steps can't be counted.
   */
  stepsToMeet?(player: IPlayer): number;
}

export abstract class BaseMilestone implements IMilestone {
  public readonly name: MilestoneName;
  public readonly description: string;
  public readonly threshold: number;

  constructor(name: MilestoneName, description: string, threshold: number) {
    this.name = name;
    this.description = description;
    this.threshold = threshold;
  }

  public thresholdFor(_game: IGame): number {
    return this.threshold;
  }

  public abstract getScore(player: IPlayer): number;
  public canClaim(player: IPlayer): boolean {
    return ConglomeratesExpansion.meetsTeamThreshold(player, this.threshold, (p) => this.getScore(p));
  }
  public stepsToMeet(player: IPlayer): number {
    return Math.max(0, this.threshold - this.getScore(player));
  }
}
