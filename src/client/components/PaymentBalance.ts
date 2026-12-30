import {Ledger} from '@/client/components/PaymentLedger';
import {Payment} from '@/common/inputs/Payment';
import {SpendableResource} from '@/common/inputs/Spendable';
import {CardModel} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {Units} from '@/common/Units';

type Gain = {source: string, amount: number};
export type ProjectGain = Gain & {unit: Resource, stock: number};

export type PaymentBalance = {
  unit: SpendableResource;
  available: number;
  paid: number;
  gains: Array<Gain>;
  remaining: number;
};

export type BalanceRow = {unit: SpendableResource, items: ReadonlyArray<PaymentBalance>};

/** Collects immediate gains and rebates for the selected project, including non-payment resources. */
export function projectGains(card: CardModel, stock: Units): Array<ProjectGain> {
  const gains: Array<ProjectGain> = [];
  function add(unit: Resource, amount: number, source: string) {
    const available = Math.max(0, stock[unit] - (card.reserveUnits?.[unit] ?? 0));
    gains.push({unit, amount, source, stock: available});
  }
  for (const unit of ALL_RESOURCES) {
    const amount = card.stockGains?.[unit];
    if (amount) {
      add(unit, amount, card.name);
    }
  }
  for (const {source, resources} of card.playCost?.rebates ?? []) {
    for (const {resource, amount} of resources) {
      add(resource, amount, source);
    }
  }
  return gains;
}

/** Aligns each payment with its balance and groups additional resources together. */
export function paymentBalanceRows(units: ReadonlyArray<SpendableResource>, ledger: Ledger, payment: Payment,
  gains: ReadonlyArray<ProjectGain> = []): Array<BalanceRow> {
  const balances: Array<PaymentBalance> = units.map((unit) => {
    const available = ledger[unit].available;
    const paid = payment[unit];
    return {unit, available, paid, gains: [], remaining: available - paid};
  });
  for (const {unit, stock, source, amount} of gains) {
    let balance = balances.find((row) => row.unit === unit);
    if (!balance) {
      balance = {unit, available: stock, paid: 0, gains: [], remaining: stock};
      balances.push(balance);
    }
    if (balance.paid <= balance.available) {
      balance.gains.push({source, amount});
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
