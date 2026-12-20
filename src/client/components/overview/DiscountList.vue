<template>
  <div class="card-discount-list">
    <div v-if="amount || tags?.length || discounts.length" class="discount-list-title" v-i18n>Card discounts</div>
    <table v-if="amount || tags?.length || discounts.length">
      <tr v-if="amount">
        <td><div class="megacredits">-{{ amount }}</div></td>
        <td colspan="2" v-i18n>All cards</td>
      </tr>
      <tr v-for="tag in tags" :key="tag.name">
        <td><div class="megacredits">-{{ tag.discount }}</div></td>
        <td colspan="2"><span class="discount-list-tag"><span :class="['discount-icon', 'tag-' + tag.name]"></span>{{ $t(tag.name.charAt(0).toUpperCase() + tag.name.slice(1)) }}</span></td>
      </tr>
      <tr v-for="(discount, idx) in discounts" :key="idx">
        <td class="discount-list-amount"><div class="megacredits">-{{ discount.amount }}</div></td>
        <td class="discount-list-applies-to">{{ $t(discount.appliesTo) }}</td>
        <td class="discount-list-source">{{ $t(discount.source) }}</td>
      </tr>
    </table>
    <template v-if="rebates?.length">
      <div class="discount-list-title rebate-title" v-i18n>Rebates after play (M€)</div>
      <table>
        <tr v-for="(rebate, idx) in rebates" :key="idx">
          <td><span class="rebate-amount">+{{ rebate.amount }}</span></td>
          <td>
            <span v-if="rebate.tag" class="discount-list-tag">
              <span :class="['discount-icon', 'tag-' + rebate.tag]"></span>
              {{ $t(rebate.tag === 'none' ? 'No tags' : rebate.tag.charAt(0).toUpperCase() + rebate.tag.slice(1)) }}
            </span>
            <span v-else-if="rebate.condition">{{ $t(rebate.condition) }}</span>
          </td>
          <td class="discount-list-source">{{ $t(rebate.source) }}</td>
        </tr>
      </table>
    </template>
  </div>
</template>

<script setup lang="ts">
import {DiscountSource, Rebate} from '@/client/components/overview/discounts';
import type {TagDetail} from '@/client/components/overview/playerTagDetails';

defineProps<{
  amount?: number;
  rebates?: ReadonlyArray<Rebate>;
  tags?: ReadonlyArray<TagDetail>;
  discounts: ReadonlyArray<DiscountSource>;
}>();
</script>

<style scoped lang="less">
.card-discount-list {
  background: #222;
  color: white;
  border-radius: 6px;
  padding: 8px;
  border: 1px solid #656565;
  font-size: 14px;
  line-height: 1.3;
  max-width: 380px;
  white-space: normal;
  overflow-wrap: anywhere;
  box-shadow: 0 2px 6px black;
  table {
    width: 100%;
    border-collapse: collapse;
  }
  tr + tr {
    border-top: 1px solid #414141;
  }
  td {
    padding: 5px 6px;
    &:first-child {
      width: 22px;
      white-space: nowrap;
    }
  }
}
.discount-list-title {
  padding: 2px 6px 6px;
  color: #ffda84;
  font-weight: bold;
}
.megacredits {
  background-image: url(/assets/resources/megacredit.png);
  background-size: 20px 20px;
  width: 20px;
  height: 20px;
  color: black;
  font-size: 13px;
  font-family: Prototype, sans-serif;
  line-height: 20px;
  text-align: center;
}
.discount-list-source {
  color: #ccc;
  font-size: 13px;
  text-align: right;
}
.discount-list-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  vertical-align: middle;
}
.discount-icon {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 110%;
  box-shadow: 0 1px 2px #000;
}
.rebate-title, .rebate-amount {
  color: #a7efba;
  font-weight: bold;
}
table + .rebate-title {
  border-top: 1px solid #656565;
  padding-top: 8px;
  margin-top: 4px;
}
</style>
