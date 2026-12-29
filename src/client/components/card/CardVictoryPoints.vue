<template>
  <div v-if="victoryPoints !== undefined && typeof victoryPoints !== 'number'" :class="classes">
    <template v-if="victoryPoints.targetOneOrMore">
      <!-- This is the Search for Life special case. -->
      <div class="card-points-item-first">
        <CardRenderItemComponent v-if="victoryPoints.item !== undefined" :item="victoryPoints.item" data-test="item" />
        *:3
      </div>
    </template>
    <template v-else-if="victoryPoints.vermin">
      10
      <CardRenderItemComponent :item="animal" />
      : -1/
      <CardRenderItemComponent :item="city" />
      *
    </template>
    <template v-else>
      <div>{{ points }}</div>
      <CardRenderItemComponent v-if="victoryPoints.item !== undefined" :item="victoryPoints.item" data-test="item" />
    </template>
    <div v-if="victoryPoints.asterisk === true">*</div>
    <span v-if="current !== undefined" class="card-points-total" :class="{'card-points-loss': current < 0}"
      :title="$t('Current card score')">{{ current }} {{ $t('VP') }}</span>
  </div>
  <div v-else :class="numberClasses">{{ totalNumber }}</div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import CardRenderItemComponent from '@/client/components/card/CardRenderItemComponent.vue';
import {CardRenderDynamicVictoryPoints} from '@/common/cards/render/CardRenderDynamicVictoryPoints';
import {CardRenderItemType} from '@/common/cards/render/CardRenderItemType';
import {CardResource} from '@/common/CardResource';
import {ICardRenderItem} from '@/common/cards/render/Types';
import {Size} from '@/common/cards/render/Size';

export default defineComponent({
  name: 'CardVictoryPoints',
  props: {
    current: Number,
    victoryPoints: {
      type: [Number, Object as () => CardRenderDynamicVictoryPoints],
      default: undefined,
    },
  },
  components: {
    CardRenderItemComponent,
  },
  computed: {
    classes(): string {
      if (this.victoryPoints === undefined || typeof this.victoryPoints === 'number') {
        return '';
      }
      const classes: string[] = ['card-points'];
      if (this.victoryPoints.vermin) {
        classes.push('card-points-normal');
        classes.push('card-points-vermin');
        classes.push('red-outline');
      } else if (this.victoryPoints.anyPlayer) {
        classes.push('card-points-big');
        classes.push('red-outline');
      } else {
        classes.push('card-points-normal');
      }
      return classes.join(' ');
    },
    points(): string {
      if (this.victoryPoints === undefined || typeof this.victoryPoints === 'number') {
        return '';
      }
      const vps = this.victoryPoints;
      if (vps.item === undefined && vps.points === 0 && vps.target === 0) {
        return '?';
      }
      if (vps.item === undefined) {
        return `${vps.points}`;
      }
      if (vps.target === vps.points || vps.target === 1) {
        return `${vps.points}/`;
      }
      if (vps.asFraction) {
        if (vps.target ===3 && vps.points === 1) {
          return '⅓';
        }
      }
      return `${vps.points}/${vps.target}`;
    },
    totalNumber(): number {
      return typeof this.victoryPoints === 'number' ? this.victoryPoints : 0;
    },
    numberClasses(): string {
      return 'card-points card-points-big';
    },
    animal(): ICardRenderItem {
      return {is: 'item', type: CardRenderItemType.RESOURCE, resource: CardResource.ANIMAL, size: Size.SMALL, amount: 1};
    },
    city(): ICardRenderItem {
      return {is: 'item', type: CardRenderItemType.CITY, size: Size.SMALL, amount: 1};
    },
  },
});

</script>

<style scoped lang="less">
.card-points-total {
  position: absolute;
  top: 50%;
  right: calc(100% + 7px);
  transform: translateY(-50%);
  padding: 1px 6px;
  border: 1px solid #edc866;
  border-radius: 6px;
  background: #30230e;
  color: #ffe192;
  box-shadow: 0 1px 3px #0009;
  font: bold 14px / 16px Ubuntu, sans-serif;
  font-variant-numeric: tabular-nums;
  text-shadow: none;
  white-space: nowrap;
}

// On resource cards the expansion icons sit between the two counters.
.card-resources-counter + .card-points .card-points-total {
  top: -2px;
  transform: none;
}

.card-resources-counter + .card-points-vermin .card-points-total {
  top: -4px;
  padding-block: 0;
  font-size: 13px;
  line-height: 14px;
}

.card-points-loss {
  border-color: #fa9b7e;
  background: #461e19;
  color: #ffcab9;
}
</style>

