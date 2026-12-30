import {Ledger} from '@/client/components/PaymentLedger';
import {CardName} from '@/common/cards/CardName';
import {Payment} from '@/common/inputs/Payment';
import {SpendableResource} from '@/common/inputs/Spendable';
import {CardModel} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {Units} from '@/common/Units';

type StockChange = {source: string, amount: number, rebate?: boolean};
type ProjectBalanceChange = StockChange & {unit: Resource, stock: number};
export type ProjectStock = Units & {tableau?: ReadonlyArray<CardModel>};

export type PaymentBalance = {
  unit: SpendableResource;
  before: number;
  paid: number;
  changes: Array<StockChange>;
  gained: number;
  lost: number;
  remaining: number;
  approximate?: boolean;
  note?: string;
};

/** Group repeated payouts from a single source the same way in the price and the balance. */
export function rebatesByResource(card: CardModel): Map<Resource, Map<string, number>> {
  const rebates = new Map<Resource, Map<string, number>>();
  for (const {source, resources} of card.playCost?.rebates ?? []) {
    for (const {resource, amount} of resources) {
      const sources = rebates.get(resource) ?? new Map<string, number>();
      sources.set(source, (sources.get(source) ?? 0) + amount);
      rebates.set(resource, sources);
    }
  }
  return rebates;
}

/** Collects stock changes and rebates for the selected project, including non-payment resources. */
function projectBalanceChanges(card: CardModel, stock: Units): Array<ProjectBalanceChange> {
  const changes: Array<ProjectBalanceChange> = [];
  function add(unit: Resource, amount: number, source: string, rebate = false) {
    changes.push({unit, amount, source, stock: stock[unit], rebate});
  }
  // The ledger has already set these units aside. Show the full stock and the card's cost separately.
  for (const unit of ALL_RESOURCES) {
    const reserved = card.reserveUnits?.[unit];
    if (reserved) {
      add(unit, -reserved, card.name);
    }
  }
  for (const {resource, amount, source} of card.stockChanges ?? []) {
    add(resource, amount, source);
  }
  for (const [resource, sources] of rebatesByResource(card)) {
    for (const [source, amount] of sources) {
      add(resource, amount, source, true);
    }
  }
  return changes;
}

// The server spends Seebeck's own heat first. Stormcraft can choose a split later,
// so show its budget in heat equivalents and flag possible rounding on odd payments.
function heatPayment(stock: ProjectStock | undefined, payment: Payment, ledger: Ledger) {
  if (!stock || !payment.heat || payment.heat > ledger.heat.available) {
    return undefined;
  }
  const shared = stock.tableau?.some((card) => card.name === CardName.SISTEMAS_SEEBECK);
  const floaters = stock.tableau?.find((card) => card.name === CardName.STORMCRAFT_INCORPORATED)?.resources ?? 0;
  const deferred = shared ? Math.max(0, payment.heat - stock.heat) : payment.heat;
  if (floaters && deferred) {
    const energy = shared ? stock.energy - payment.energy : 0;
    return {
      before: stock.heat + energy + 2 * floaters,
      energyUsed: 0,
      approximate: deferred % 2 === 1 && 2 * floaters > deferred,
      note: 'Heat includes 2 per Stormcraft Incorporated floater. The final split is chosen later.',
    };
  }
  if (shared) {
    return {before: stock.heat, energyUsed: deferred, note: deferred ? 'Sistemas Seebeck pays the remaining heat cost with energy.' : undefined};
  }
  return undefined;
}

/** Payment units come first in control order. Other changes belong only in the project breakdown. */
export function paymentBalances(units: ReadonlyArray<SpendableResource>, ledger: Ledger, payment: Payment,
  card?: CardModel, stock?: ProjectStock): Array<PaymentBalance> {
  const changes = card && stock ? projectBalanceChanges(card, stock) : [];
  const heat = heatPayment(stock, payment, ledger);
  const resources = new Set(units);
  if (heat?.energyUsed) {
    resources.add('energy');
  }
  for (const {unit} of changes) {
    resources.add(unit);
  }
  return Array.from(resources, (unit) => {
    let paid = payment[unit] ?? 0;
    const available = ledger[unit].available;
    // Future gains must never hide an attempt to spend unavailable resources.
    const effects = paid > available ? [] : changes.filter((change) => change.unit === unit);
    let before = effects[0]?.stock ?? available;
    if (unit === 'heat' && heat) {
      before = heat.before;
      paid -= heat.energyUsed;
    } else if (unit === 'energy' && stock && heat?.energyUsed) {
      before = stock.energy;
      paid += heat.energyUsed;
    }
    let gained = 0;
    let lost = 0;
    for (const {amount} of effects) {
      gained += Math.max(0, amount);
      lost += Math.max(0, -amount);
    }
    return {
      unit, before, paid, changes: effects, gained, lost, remaining: before - paid + gained - lost,
      approximate: unit === 'heat' && heat?.approximate,
      note: unit === (heat?.energyUsed ? 'energy' : 'heat') ? heat?.note : undefined,
    };
  });
}
