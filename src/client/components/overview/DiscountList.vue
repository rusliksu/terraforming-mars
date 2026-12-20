<template>
  <div class="card-discount-list">
    <div class="discount-list-title" v-i18n>Card discounts</div>
    <table>
      <tr v-if="amount">
        <td><div class="megacredits">-{{ amount }}</div></td>
        <td colspan="2" v-i18n>All cards</td>
      </tr>
      <tr v-for="tag in tags" :key="tag.name">
        <td><div class="megacredits">-{{ tag.discount }}</div></td>
        <td colspan="2" class="discount-list-tag"><span :class="['tag-count', 'tag-' + tag.name]"></span>{{ $t(tag.name.charAt(0).toUpperCase() + tag.name.slice(1)) }}</td>
      </tr>
      <tr v-for="(discount, idx) in discounts" :key="idx">
        <td class="discount-list-amount"><div class="megacredits">-{{ discount.amount }}</div></td>
        <td class="discount-list-applies-to">{{ $t(discount.appliesTo) }}</td>
        <td class="discount-list-source">{{ $t(discount.source) }}</td>
      </tr>
    </table>
  </div>
</template>

<script setup lang="ts">
import {DiscountSource} from '@/client/components/overview/discounts';
import type {TagDetail} from '@/client/components/overview/playerTagDetails';

defineProps<{
  amount?: number;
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
.discount-list-tag .tag-count {
  display: inline-block;
  vertical-align: middle;
  width: 20px;
  height: 20px;
  background-size: cover;
  margin-right: 6px;
}
</style>
