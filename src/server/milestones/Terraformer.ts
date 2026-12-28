import {IMilestone} from './IMilestone';
import {IPlayer} from '../IPlayer';
import {ConglomeratesExpansion} from '../conglomerates/ConglomeratesExpansion';

export class Terraformer implements IMilestone {
  public readonly name = 'Terraformer';
  private terraformRating: number = 35;
  private terraformRatingTurmoil: number = 26;
  public readonly description;
  public readonly automaDescription = 'TR ≥ 35 (26 with Turmoil)';
  constructor() {
    this.description = 'Have a terraform rating of 35 (or 26 with Turmoil.)';
  }
  public getScore(player: IPlayer): number {
    return player.terraformRating;
  }
  private target(player: IPlayer): number {
    return player.game.turmoil ? this.terraformRatingTurmoil : this.terraformRating;
  }
  public canClaim(player: IPlayer): boolean {
    const target = this.target(player);
    return ConglomeratesExpansion.meetsTeamThreshold(player, target, (p) => this.getScore(p));
  }
  public stepsToMeet(player: IPlayer): number {
    return Math.max(0, this.target(player) - this.getScore(player));
  }
}
