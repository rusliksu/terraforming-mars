import {Resource} from '@/common/Resource';
import {CHAIRMAN_REWARDS, ChairmanReward, ChairmanRewardKind} from '@/common/turmoil/ChairmanReward';
import type {PlayerId} from '@/common/Types';
import type {IPlayer} from '@/server/IPlayer';
import {InputError} from '@/server/inputs/InputError';
import {OrOptions} from '@/server/inputs/OrOptions';
import {SelectOption} from '@/server/inputs/SelectOption';

export type ChairmanClaims = Partial<Record<ChairmanRewardKind, {owner: PlayerId, level: 1 | 2}>>;

/** The first cube reserves the outer space of that pair for the same player. */
export class ChairmanRewards {
  constructor(public claims: ChairmanClaims = {}) {}

  public count(player: IPlayer): number {
    return Object.values(this.claims).reduce((sum, claim) => sum + (claim.owner === player.id ? claim.level : 0), 0);
  }

  public points(player: IPlayer): number {
    const claim = this.claims.points;
    if (claim?.owner !== player.id) {
      return 0;
    }
    const points = CHAIRMAN_REWARDS.find((reward) => reward.kind === 'points');
    return points?.tiers.slice(0, claim.level).reduce((sum, tier) => sum + tier.amount, 0) ?? 0;
  }

  private nextTier(player: IPlayer, kind: ChairmanRewardKind) {
    const claim = this.claims[kind];
    if (claim === undefined) {
      return 0;
    }
    return claim.owner === player.id && claim.level === 1 ? 1 : undefined;
  }

  public choose(player: IPlayer) {
    const choices = new OrOptions().setTitle('Choose a chairman reward instead of 1 TR');
    for (const reward of CHAIRMAN_REWARDS) {
      const index = this.nextTier(player, reward.kind);
      if (index === undefined) {
        continue;
      }
      const tier = reward.tiers[index];
      choices.options.push(new SelectOption(tier.title).andThen(() => {
        if (this.nextTier(player, reward.kind) !== index) {
          throw new InputError('This chairman reward is no longer available.');
        }
        this.claims = {...this.claims, [reward.kind]: {owner: player.id, level: index === 0 ? 1 : 2}};
        player.game.log('${0} claimed a chairman reward: ${1}', (b) => b.player(player).string(tier.title));
        this.grant(player, reward, tier.amount);
        return undefined;
      }));
    }
    if (choices.options.length === 0) {
      player.game.log('No chairman reward is available for ${0}', (b) => b.player(player));
    }
    return choices.reduce();
  }

  private grant(player: IPlayer, reward: ChairmanReward, amount: number): void {
    switch (reward.kind) {
    case 'production':
      player.production.add(Resource.MEGACREDITS, amount, {log: true});
      break;
    case 'cards':
      player.drawCard(amount);
      break;
    case 'influence':
      player.game.turmoil?.addInfluenceBonus(player, amount);
      break;
    case 'points':
      // Count the occupied spaces only at game end.
      break;
    case 'tr':
      player.increaseTerraformRating(amount, {log: true});
      break;
    case 'cash':
      player.stock.add(Resource.MEGACREDITS, amount, {log: true});
      break;
    }
  }
}
