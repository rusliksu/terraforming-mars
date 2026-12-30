import {Ledger} from '@/client/components/PaymentLedger';
import {Payment} from '@/common/inputs/Payment';
import {SpendableResource} from '@/common/inputs/Spendable';
import {CardModel} from '@/common/models/CardModel';
import {Resource} from '@/common/Resource';
import {Units} from '@/common/Units';

type StockChange = {source: string, amount: number};
export type ProjectBalanceChange = StockChange & {unit: Resource, stock: number};

export type PaymentBalance = {
  unit: SpendableResource;
  available: number;
  paid: number;
  changes: Array<StockChange>;
  remaining: number;
};

export type BalanceRow = {unit: SpendableResource, items: ReadonlyArray<PaymentBalance>};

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
export function projectBalanceChanges(card: CardModel, stock: Units): Array<ProjectBalanceChange> {
  const changes: Array<ProjectBalanceChange> = [];
  function add(unit: Resource, amount: number, source: string) {
    const available = Math.max(0, stock[unit] - (card.reserveUnits?.[unit] ?? 0));
    changes.push({unit, amount, source, stock: available});
  }
  for (const {resource, amount, source} of card.stockChanges ?? []) {
    add(resource, amount, source);
  }
  for (const [resource, sources] of rebatesByResource(card)) {
    for (const [source, amount] of sources) {
      add(resource, amount, source);
    }
  }
  return changes;
}

/** Aligns each payment with its balance and groups additional resources together. */
export function paymentBalanceRows(units: ReadonlyArray<SpendableResource>, ledger: Ledger, payment: Payment,
  changes: ReadonlyArray<ProjectBalanceChange> = []): Array<BalanceRow> {
  const balances: Array<PaymentBalance> = units.map((unit) => {
    const available = ledger[unit].available;
    const paid = payment[unit];
    return {unit, available, paid, changes: [], remaining: available - paid};
  });
  for (const {unit, stock, source, amount} of changes) {
    let balance = balances.find((row) => row.unit === unit);
    if (!balance) {
      balance = {unit, available: stock, paid: 0, changes: [], remaining: stock};
      balances.push(balance);
    }
    if (balance.paid <= balance.available) {
      balance.changes.push({source, amount});
      balance.remaining += amount;
    }
  }
  const separate = units.length === 1 && units[0] === 'megacredits' ? 0 : units.length;
  const rows = balances.slice(0, separate).map((balance) => ({unit: balance.unit, items: [balance]}));
  if (balances.length > separate) {
    rows.push({unit: balances[separate].unit, items: balances.slice(separate)});
  }
  return rows;
}
