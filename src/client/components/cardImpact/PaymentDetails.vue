<template>
  <div class="payment-details">
    <div v-if="groups.length" class="payment-sources">
      <div v-for="group in groups" :key="group.title" :class="group.className">
        <strong>{{ $t(group.title) }}</strong>
        <div v-for="[source, amounts] in group.rows" :key="source" class="payment-detail-source">
          <span>{{ $t(source) }}</span>
          <span class="payment-source-amounts">
            <span v-for="{unit, amount} in amounts" :key="unit" :class="(group.price ? -amount : amount) > 0 ? 'payment-credit' : 'payment-debit'">
              {{ signed(amount) }}<i class="resource-icon" :class="iconClass(unit)" role="img" :aria-label="$t(descriptions[unit])"></i>
            </span>
          </span>
        </div>
        <small v-if="group.clamped">{{ $t('The price cannot fall below 0 M€.') }}</small>
      </div>
    </div>
    <table v-if="rows.length" class="payment-stock">
      <thead>
        <tr>
          <th scope="col" :aria-label="$t('Resources')"></th>
          <th scope="col">{{ $t('Stock before') }}</th>
          <th scope="col">{{ $t('Costs') }}</th>
          <th v-if="hasChanges" scope="col">{{ $t('Effects') }}</th>
          <th scope="col">{{ $t('Stock after') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="balance in rows" :key="balance.unit" :data-test="'balance-' + balance.unit">
          <th scope="row">
            <i class="resource-icon" :class="iconClass(balance.unit)" role="img" :aria-label="$t(descriptions[balance.unit])"></i>
          </th>
          <td>{{ balance.before }}</td>
          <td :class="{'payment-debit': balance.paid}">{{ balance.paid ? signed(-balance.paid) : '—' }}</td>
          <td v-if="hasChanges">
            <span v-if="balance.gained" class="payment-credit">{{ signed(balance.gained) }}</span>
            <span v-if="balance.lost" class="payment-debit">{{ signed(-balance.lost) }}</span>
            <template v-if="!balance.gained && !balance.lost">—</template>
          </td>
          <td><b :class="{'payment-debit': balance.remaining < 0}">{{ balance.approximate ? '≈' : '' }}{{ balance.remaining }}</b></td>
        </tr>
      </tbody>
    </table>
    <PaymentBoardChanges v-if="card?.boardChanges?.length" :changes="card.boardChanges" :balances="balances" :descriptions="descriptions" />
    <PaymentChoices v-if="choices.length" :choices="choices" :descriptions="descriptions" />
    <small v-if="card?.name === CardName.REDISTRIBUTION_OF_WEALTH" class="payment-later">{{ $t('The prelude is drawn at random. Its effects are not included.') }}</small>
    <small v-if="card?.name === CardName.GAMBLING_PROBLEM" class="payment-later">{{ $t('Cards revealed at random determine the tags.') }}</small>
    <small v-if="card?.boardChanges?.some(({kind}) => kind === 'underground')" class="payment-later">{{ $t('The excavation reward depends on the token.') }}</small>
    <small v-for="note in notes" :key="note" class="payment-later">{{ $t(note) }}</small>
    <small v-if="card?.additionalProjectCosts?.redsCost" class="payment-later">{{ $t('The Reds fee is paid separately.') }}</small>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import PaymentBoardChanges from '@/client/components/cardImpact/PaymentBoardChanges.vue';
import PaymentChoices from '@/client/components/cardImpact/PaymentChoices.vue';
import {PaymentBalance} from '@/client/components/PaymentBalance';
import {paymentIconClass as iconClass} from '@/client/components/paymentIcon';
import {SpendableResource} from '@/common/inputs/Spendable';
import {CardName} from '@/common/cards/CardName';
import {CardModel} from '@/common/models/CardModel';
import {sum} from '@/common/utils/utils';

const props = defineProps<{
  card?: CardModel;
  balances: ReadonlyArray<PaymentBalance>;
  descriptions: Record<SpendableResource, string>;
}>();

const signed = (amount: number) => (amount < 0 ? '−' : '+') + Math.abs(amount);
const choices = computed(() => (props.card?.stockChoices ?? []).filter(({maxPayment}) => {
  if (!maxPayment) {
    return true;
  }
  const paid = props.balances.find((balance) => balance.unit === maxPayment.resource)?.paid ?? 0;
  return paid <= maxPayment.amount;
}));
const hasChanges = computed(() => props.balances.some((balance) => balance.changes.length));
const clamped = computed(() => {
  const cost = props.card?.playCost;
  return cost && cost.base + sum(cost.changes.map(({amount}) => amount)) < 0;
});

const rows = computed(() => [...props.balances].sort((a, b) => Number(b.unit === 'megacredits') - Number(a.unit === 'megacredits')));
const notes = computed(() => props.balances.flatMap((balance) => balance.note ? [balance.note] : []));

type Amount = {unit: SpendableResource, amount: number};
type Sources = Map<string, Array<Amount>>;

// Show the printed price adjustments separately. They have already reduced or raised the amount due.
const groups = computed(() => {
  const discounts: Sources = new Map();
  const increases: Sources = new Map();
  const rebates: Sources = new Map();
  const effects: Sources = new Map();
  function add(group: Sources, source: string, unit: SpendableResource, amount: number) {
    const amounts = group.get(source) ?? [];
    const current = amounts.find((value) => value.unit === unit);
    if (current) {
      current.amount += amount;
    } else {
      amounts.push({unit, amount});
    }
    group.set(source, amounts);
  }
  for (const {source, amount} of props.card?.playCost?.changes ?? []) {
    add(amount < 0 ? discounts : increases, source, 'megacredits', amount);
  }
  for (const {unit, changes} of rows.value) {
    for (const {source, amount, rebate} of changes) {
      add(rebate ? rebates : effects, source, unit, amount);
    }
  }
  return [
    {title: 'Discount sources', className: 'payment-discounts', rows: discounts, price: true, clamped: clamped.value},
    {title: 'Price increases', className: 'payment-increases', rows: increases, price: true},
    {title: 'Rebates after play', className: 'payment-rebates', rows: rebates},
    {title: 'Immediate effects', className: 'payment-effects', rows: effects},
  ].filter((group) => group.rows.size);
});
</script>

<style scoped lang="less">
.payment-details, .payment-sources {
  display: grid;
  gap: 7px;
}

.payment-details {
  margin-top: 4px;
  align-items: start;
  font: 14px / 1.3 Arial, sans-serif;
  font-variant-numeric: tabular-nums;
  text-shadow: none;
  white-space: normal;
  color: #eef2fa;

  .resource-icon {
    display: inline-block;
    width: 18px;
    height: 18px;
    background-size: contain;
    background-repeat: no-repeat;
    vertical-align: middle;
  }
}

.payment-sources strong {
  display: block;
  color: #ffc56c;
  font-size: 13px;
}

.payment-detail-source, .payment-source-amounts, .payment-source-amounts > span {
  display: flex;
  align-items: center;
  gap: 8px;
}

.payment-detail-source {
  padding-block: 1px;
  justify-content: space-between;
  overflow-wrap: anywhere;
}

.payment-source-amounts {
  flex: none;
  max-width: 55%;
  flex-wrap: wrap;
  justify-content: flex-end;
  font-weight: bold;
  > span {gap: 3px; white-space: nowrap;}
}

.payment-credit {color: #9ce9bd;}
.payment-debit {color: #ffb19b;}

.payment-details .payment-stock {
  width: 100%;
  border-collapse: collapse;
  border-top: 1px solid #434c5f;
  font-size: 15px;
  color: #dae0ec;

  th, td {
    padding: 2px 0;
    text-align: center;
    border: 0;
    white-space: nowrap;
  }
  th {font-size: 12px; font-weight: normal; color: #cbd1dd;}
  th:first-child {text-align: left; width: 22px;}
  tr > :last-child {text-align: right; color: #fff;}
  td span + span {margin-left: 5px;}
  td b {font-size: 16px;}
}

@container (min-width: 590px) {
  .payment-details:has(.payment-sources):has(.payment-stock) {
    grid-template-columns: minmax(0, 1fr) minmax(260px, 1fr);
    column-gap: 22px;
    .payment-stock {border-top: 0;}
  }
}

.payment-later {grid-column: 1 / -1; color: #cbd1dd;}
</style>
