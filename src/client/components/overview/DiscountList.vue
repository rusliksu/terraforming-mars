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
        <td colspan="2"><span class="discount-list-tag"><span :class="['discount-icon', 'tag-' + tag.name]"></span>{{ $t(tagName(tag.name)) }}</span></td>
      </tr>
      <tr v-for="(discount, idx) in discounts" :key="idx">
        <td class="discount-list-amount"><div class="megacredits">-{{ discount.amount }}</div></td>
        <td class="discount-list-applies-to">{{ $t(discount.appliesTo) }}</td>
        <td class="discount-list-source">{{ $t(discount.source) }}</td>
      </tr>
    </table>
    <template v-if="rebates?.length">
      <div class="discount-list-title rebate-title" v-i18n>Rebates after play</div>
      <table>
        <tr v-for="(rebate, idx) in rebates" :key="idx" class="rebate-row">
          <td class="rebate-resources">
            <span v-for="(entry, resourceIdx) in rebate.resources" :key="resourceIdx"
              class="rebate-resource" :class="'rebate-resource--' + entry.resource"
              :data-test="'rebate-resource-' + entry.resource"
              :title="$t(resourceName(entry.resource))">
              <span class="rebate-amount">+{{ entry.amount }}</span>
              <span class="rebate-resource-icon" :class="'rebate-resource-icon--' + entry.resource"></span>
            </span>
          </td>
          <td>
            <span v-if="rebate.tag" class="discount-list-tag">
              <span :class="['discount-icon', 'tag-' + rebate.tag]"></span>
              {{ $t(tagName(rebate.tag)) }}
            </span>
            <span v-else-if="rebate.conditionTags?.length" class="rebate-condition-tags">
              <span v-for="tag in rebate.conditionTags" :key="tag" class="discount-list-tag">
                <span :class="['discount-icon', 'tag-' + tag]"></span>
                {{ $t(tagName(tag)) }}
              </span>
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
import {SpecialTags} from '@/client/cards/SpecialTags';
import {Resource} from '@/common/Resource';

defineProps<{
  amount?: number;
  rebates?: ReadonlyArray<Rebate>;
  tags?: ReadonlyArray<TagDetail>;
  discounts: ReadonlyArray<DiscountSource>;
}>();

function tagName(tag: string): string {
  return tag === SpecialTags.NONE ? 'No tags' : tag.charAt(0).toUpperCase() + tag.slice(1);
}

function resourceName(resource: Resource): string {
  return resource === Resource.MEGACREDITS ? 'MegaCredits (M€)' : resource.charAt(0).toUpperCase() + resource.slice(1);
}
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
      min-width: 22px;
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
.rebate-condition-tags {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}
.rebate-resource {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-right: 6px;
  &:last-child {
    margin-right: 0;
  }
}
.rebate-resource-icon {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  background-position: center;
  background-repeat: no-repeat;
  background-size: contain;
  filter: drop-shadow(0 1px 1px black);
}
.rebate-resource-icon--megacredits {
  background-image: url(/assets/resources/megacredit.png);
}
.rebate-resource-icon--steel {
  background-image: url(/assets/resources/steel.png);
}
.rebate-resource-icon--titanium {
  background-image: url(/assets/resources/titanium.png);
}
.rebate-resource-icon--plants {
  background-image: url(/assets/resources/plant.png);
}
.rebate-resource-icon--energy {
  background-image: url(/assets/resources/power.png);
}
.rebate-resource-icon--heat {
  background-image: url(/assets/resources/heat.png);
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
