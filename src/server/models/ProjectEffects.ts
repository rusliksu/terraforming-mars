import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {ProjectBoardChange, ProjectChoice, ProjectOutcome, ProjectStockChange} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {Countable} from '@/server/behavior/Countable';
import {Counter} from '@/server/behavior/Counter';
import type {SuitableInfrastructure} from '@/server/cards/prelude2/SuitableInfrastructure';
import {IProjectCard} from '@/server/cards/IProjectCard';
import {CardAction, IPlayer} from '@/server/IPlayer';

export type OutcomeAmount = ProjectOutcome['amounts'][number];
export type PaymentBasis = ProjectStockChange['afterPayment'];

export function isStock(resource: OutcomeAmount['resource']): resource is Resource {
  return ALL_RESOURCES.some((unit) => unit === resource);
}

/** Accumulates a private preview. No card is played and no deferred action is queued. */
export class ProjectEffects {
  public readonly board: Array<ProjectBoardChange> = [];
  public readonly changes: Array<ProjectStockChange> = [];
  public readonly choices: Array<ProjectChoice> = [];
  public bonusGreenery = false;
  public bonusCity = false;
  private readonly counter: Counter;

  constructor(
    public readonly player: IPlayer,
    public readonly card: IProjectCard,
    public readonly action: CardAction = 'add',
  ) {
    this.counter = new Counter(player, card);
  }

  public count(value?: Countable): number {
    if (value === undefined || typeof value === 'number') {
      return value ?? 0;
    }
    if (value.nextToThis || value.resourcesHere || (value.moon && !this.player.game.moonData)) {
      return 0;
    }
    return this.counter.count(value);
  }

  public owns(name: CardName): boolean {
    return this.player.tableau.has(name);
  }

  // Match Player.playCard's dispatch after the tableau has been updated.
  public triggered(name: CardName): boolean {
    if (this.action === 'double-down' || this.card.type === CardType.PROXY || this.card.tags.includes(Tag.CLONE)) {
      return false;
    }
    if (name === this.card.name && this.action !== 'nothing') {
      return this.action === 'add';
    }
    return this.owns(name);
  }

  public inPlay(name: CardName): boolean {
    return this.player.game.players.some((owner) => owner.tableau.has(name));
  }

  public add(resource: Resource, amount: number, source: string = this.card.name, afterPayment?: PaymentBasis) {
    if (amount === 0) {
      return;
    }
    const existing = this.changes.find((item) => item.source === source && item.resource === resource &&
      !item.afterPayment && !afterPayment && Math.sign(item.amount) === Math.sign(amount));
    if (existing) {
      existing.amount += amount;
    } else {
      const change: ProjectStockChange = {source, resource, amount};
      if (afterPayment) {
        change.afterPayment = afterPayment;
      }
      if (resource === 'megacredits' && amount > 0 && source !== this.card.name && source !== 'Placement bonus' && source !== 'Ocean adjacency' && !source.endsWith(' track')) {
        change.rebate = true;
      }
      this.changes.push(change);
    }
  }

  public reward(source: CardName, resource: Resource, amount: number) {
    if (amount && this.owns(source)) {
      this.add(resource, amount, source);
    }
  }

  public record(change: ProjectBoardChange) {
    if (!change.amount) {
      return;
    }
    const existing = this.board.find((item) => item.kind === change.kind && item.tag === change.tag && item.resource === change.resource &&
      item.source === change.source && !item.afterPayment && !change.afterPayment);
    if (!existing) {
      this.board.push(change);
    } else {
      existing.amount += change.amount;
      if (existing.amount === 0) {
        this.board.splice(this.board.indexOf(existing), 1);
      }
    }
  }

  // SelectPaymentDeferred can offer an alternate currency even when the project itself cannot use it.
  public separatePayment(source: string, cost: number) {
    if (!cost) {
      return;
    }
    const {player} = this;
    if ((player.canUseHeatAsMegaCredits && player.availableHeat()) || (player.canUseEnergyAsMegaCredits && player.availableEnergy()) ||
        (player.canUseTitaniumAsMegacredits && player.titanium)) {
      this.possible(source, [{resource: 'payment', amount: cost, source}]);
    } else {
      this.add('megacredits', -cost, source);
    }
  }

  public production(resource: Resource, amount: number, afterPayment?: PaymentBasis) {
    if (amount === 0) {
      return;
    }
    this.record({kind: 'production', resource, before: this.player.production[resource], amount, afterPayment});
    if (amount < 0) {
      return;
    }
    if (resource === 'heat' && this.owns(CardName.THIOLAVA_VENTS)) {
      this.tokens(CardResource.MICROBE, amount, CardName.THIOLAVA_VENTS);
    }
    if (this.owns(CardName.MANUTECH)) {
      this.add(resource, amount, CardName.MANUTECH, afterPayment);
    }
    if (this.inPlay(CardName.MANUWHACK)) {
      this.add(resource, 1, CardName.MANUWHACK);
    }
    if (amount >= 2) {
      this.reward(CardName.DEVELOPMENT_MANAGER, 'megacredits', 2);
    }
    const infrastructure = this.player.tableau.get(CardName.SUITABLE_INFRASTRUCTURE) as SuitableInfrastructure | undefined;
    if (infrastructure && !this.changes.some((change) => change.source === infrastructure.name)) {
      this.add('megacredits', infrastructure.previewProductionReward(this.player), infrastructure.name);
    }
  }

  /** The same reactions apply to both automatic additions and individual resource choices. */
  public tokenRewards(type: CardResource, count: number): Array<ProjectStockChange> {
    const gains: Array<ProjectStockChange> = [];
    const gain = (source: CardName, amount: number) => {
      if (this.owns(source) || (this.card.name === source && this.action === 'add')) {
        gains.push({source, resource: 'megacredits', amount});
      }
    };
    if (type === CardResource.MICROBE) {
      gain(CardName.TOPSOIL_CONTRACT, count);
      gain(CardName.TOPSOIL_CONTRACT_REBALANCED, count);
      gain(CardName.SYNTHETIC_BIOLOGY, count);
    }
    if (type === CardResource.ANIMAL) {
      gain(CardName.MEAT_INDUSTRY, count * 2);
      gain(CardName.MEAT_INDUSTRY_BETTER_MARS, count);
      gain(CardName.MEAT_INDUSTRY_REBALANCED, count);
      gain(CardName.LIVESTOCK_LOBBY, count);
      if (this.inPlay(CardName.LIVESTOCK_LOBBY)) {
        gains.push({source: CardName.LIVESTOCK_LOBBY, resource: 'plants', amount: count});
      }
    }
    return gains;
  }

  public tokens(type: CardResource, count: number, target?: CardName) {
    if (!count) {
      return;
    }
    const before = target === undefined ? undefined : this.player.tableau.get(target)?.resourceCount;
    // Bioreactors directly increments the target without firing the resource hooks a second time.
    const extra = count > 0 && type === CardResource.MICROBE && this.triggered(CardName.BIOREACTORS_RA);
    this.record({kind: 'token', resource: type, amount: count + Number(extra), before, source: target});
    if (count < 0) {
      return;
    }
    if (type === CardResource.ANIMAL && target && target !== CardName.CRITTERWORLD && this.owns(CardName.CRITTERWORLD)) {
      this.tokens(type, count, CardName.CRITTERWORLD);
    }
    for (const {source, resource, amount} of this.tokenRewards(type, count)) {
      this.add(resource, amount, source);
    }
  }

  public tokenOption(resource: CardResource, amount: number, target?: CardName): ProjectOutcome {
    const extra = resource === CardResource.MICROBE && this.triggered(CardName.BIOREACTORS_RA);
    const amounts: Array<OutcomeAmount> = [{resource, amount: amount + Number(extra)}, ...this.tokenRewards(resource, amount)];
    if (resource === CardResource.ANIMAL && target && target !== CardName.CRITTERWORLD && this.owns(CardName.CRITTERWORLD)) {
      amounts.push({resource, amount, source: CardName.CRITTERWORLD}, ...this.tokenRewards(resource, amount));
    }
    return {amounts};
  }

  public choose(source: string, outcomes: Array<ProjectOutcome>, count = 1) {
    if (!outcomes.length || count < 1) {
      return;
    }
    // Costs and rewards shared by every branch belong in the balance exactly once.
    const options = outcomes.map((outcome) => ({...outcome, amounts: [...outcome.amounts]}));
    // Each branch already includes its own triggered effects. Do not trigger them again here.
    for (const item of outcomes[0].amounts) {
      if (item.upTo) {
        continue;
      }
      const indexes = options.map((option) => option.amounts.findIndex((other) =>
        other.source === item.source && other.resource === item.resource && other.amount === item.amount &&
        other.production === item.production && !other.upTo));
      if (indexes.some((index) => index < 0)) {
        continue;
      }
      const {resource} = item;
      const amount = item.amount * count;
      if (isStock(resource)) {
        if (item.production) {
          this.record({kind: 'production', resource, before: this.player.production[resource], amount});
        } else {
          this.add(resource, amount, item.source ?? source);
        }
      } else if (resource === 'payment') {
        this.possible(item.source ?? source, [{resource, amount}]);
      } else if (resource === 'cards') {
        this.record({kind: 'hand', before: this.player.cardsInHand.length, amount});
      } else if (resource === 'tr') {
        this.record({kind: 'tr', before: this.player.terraformRating, amount});
      } else if (Object.values(CardResource).some((type) => type === resource)) {
        this.record({kind: 'token', resource: resource as CardResource, amount, source: item.source});
      } else {
        continue;
      }
      options.forEach((option, i) => option.amounts.splice(indexes[i], 1));
    }
    if (options.length === 1) {
      if (options[0].description) {
        this.choices.push({source, outcomes: options, conditional: true});
      } else {
        this.possible(source, options[0].amounts.filter((item) => item.upTo));
      }
    } else if (options.some((option) => option.amounts.length || option.description)) {
      this.choices.push(count === 1 ? {source, outcomes: options} : {source, outcomes: options, count});
    }
  }

  public optional(source: CardName, resource: Resource, cost: number, outcome: ProjectOutcome) {
    // The trigger checks stock after the project is paid for and before later rebates arrive.
    const immediate = this.changes.filter((change) => change.source === this.card.name && change.resource === resource && !change.afterPayment)
      .reduce((total, change) => total + change.amount, 0);
    const amount = this.player.stock[resource] - (this.card.reserveUnits?.[resource] ?? 0) + immediate - cost;
    if (amount >= 0) {
      this.choices.push({source, outcomes: [outcome, {amounts: []}], maxPayment: {resource, amount}});
    }
  }

  public possible(source: string, amounts: Array<OutcomeAmount>) {
    if (amounts.length) {
      this.choices.push({source, outcomes: [{amounts}], conditional: true});
    }
  }
}
