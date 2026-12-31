<template>
  <div class="card-requirement">
    <div class="card-item-container" :class="nextTo">
      <template v-if="requirement.max">max&nbsp;</template>
      <template v-if="type === RequirementType.GENERATION">Gen&nbsp;</template>
      <span v-if="!isRepeated">{{ amount }}</span>{{ suffix }}
      <template v-if="type === RequirementType.REMOVED_PLANTS">
        <div class="card-special card-minus"></div>
        <div class="card-resource card-resource-plant red-outline"></div>
      </template>
      <template v-if="type === RequirementType.GREENERY_LAST_ACTION">
        <div class="card-tile greenery-tile tile-size--req"></div>
        <div class="card-special card-asterix">*</div>
      </template>
      <template v-if="type === RequirementType.PRODUCTION">
        <div class="card-production-box card-production-box--req">
          <div class="card-production-box-row">
            <div class="card-production-box-row-item">
              <div class="card-item-container">
                <div v-for="num in repeats" :class="productionClass" :key="num"></div>
              </div>
            </div>
          </div>
        </div>
      </template>
      <CardParty v-else-if="type === RequirementType.PARTY" :party="party" size="req" />
      <template v-else>
        <template v-for="(num, index) in repeats" :key="num">
          <div v-if="index > 0 && requirement.adjacent" class="card-special card-slash">/</div>
          <div :class="componentClasses"></div>
        </template>
      </template>
    </div>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import {CardRequirementDescriptor, requirementType} from '@/common/cards/CardRequirementDescriptor';
import {RequirementType} from '@/common/cards/RequirementType';
import {range} from '@/common/utils/utils';
import CardParty from '@/client/components/card/CardParty.vue';
import {PartyName} from '@/common/turmoil/PartyName';
import {Resource} from '@/common/Resource';
import {OCEAN_REQUIREMENT_MULTIPLIER} from '@/client/components/card/cardRequirementContext';

export default defineComponent({
  name: 'CardRequirementComponent',
  inject: {
    oceanRequirementMultiplier: {from: OCEAN_REQUIREMENT_MULTIPLIER, default: 1},
  },
  props: {
    requirement: {
      type: Object as () => CardRequirementDescriptor,
      required: true,
    },
    leftMargin: {
      type: Boolean,
      required: false,
      default: true,
    },
  },
  components: {
    CardParty,
  },
  computed: {
    type(): RequirementType {
      return requirementType(this.requirement);
    },
    scaledOceans(): number | undefined {
      if (this.type === RequirementType.OCEANS && this.requirement.oceans !== undefined && this.oceanRequirementMultiplier !== 1) {
        return this.requirement.oceans * Number(this.oceanRequirementMultiplier);
      }
      return undefined;
    },
    count(): number {
      return this.requirement.count ?? 0;
    },
    amount(): string | number {
      if (this.scaledOceans !== undefined) {
        return this.scaledOceans;
      }
      switch (this.type) {
      case RequirementType.TEMPERATURE:
      case RequirementType.OXYGEN:
      case RequirementType.VENUS:
      case RequirementType.HABITAT_RATE:
      case RequirementType.MINING_RATE:
      case RequirementType.LOGISTIC_RATE:
      case RequirementType.GENERATION:
        return this.count;
      }
      if (this.requirement.max) {
        return this.count;
      }
      if (this.count === 0) {
        return '';
      }
      if (this.count !== 1) {
        return this.count;
      }
      return '';
    },
    suffix(): string {
      switch (this.type) {
      case RequirementType.OXYGEN:
      case RequirementType.VENUS:
        return '%';
      case RequirementType.TEMPERATURE:
        return '°C';
      }
      return '';
    },
    isAny(): string {
      return this.requirement.all ? 'red-outline' : '';
    },
    componentClasses(): Array<string> {
      const classes = this.componentClassArray;
      if (this.requirement.all) {
        classes.push('red-outline');
      }
      return classes;
    },
    componentClassArray(): Array<string> {
      switch (this.type) {
      case RequirementType.OXYGEN:
        return ['card-global-requirement', 'card-oxygen--req'];
      case RequirementType.TEMPERATURE:
        return ['card-global-requirement', 'card-temperature--req'];
      case RequirementType.OCEANS:
        return ['card-global-requirement', 'card-ocean--req'];
      case RequirementType.VENUS:
        return ['card-global-requirement', 'card-venus--req'];
      case RequirementType.TR:
        return ['card-tile', 'card-tr', 'card-tr--req'];
      case RequirementType.RESOURCE_TYPES:
        return ['card-resource', 'card-resource-wild'];
      case RequirementType.GREENERIES:
        return ['card-tile', 'greenery-tile', 'tile-size--req'];
      case RequirementType.CITIES:
        return ['card-tile', 'city-tile', 'tile-size--req'];
      case RequirementType.COLONIES:
        return ['card-resource-colony', 'card-resource-colony--req'];
      case RequirementType.FLOATERS:
        return ['card-resource-tag--S', 'card-icon-resource--floater'];
      case RequirementType.CHAIRMAN:
        return ['card-chairman--req'];
      case RequirementType.PARTY_LEADERS:
        return ['card-party-leader--req'];
      case RequirementType.TAG:
        return ['card-resource-tag--S', 'tag-' + this.requirement.tag];
      case RequirementType.HABITAT_RATE:
        return ['card-habitat-rate', 'tile-size--req-square'];
      case RequirementType.MINING_RATE:
        return ['card-mining-rate', 'tile-size--req-square'];
      case RequirementType.LOGISTIC_RATE:
        return ['card-logistic-rate', 'tile-size--req-square'];
      case RequirementType.HABITAT_TILES:
        return ['card-tile-lunar-habitat', 'tile-size--req'];
      case RequirementType.MINING_TILES:
        return ['card-tile-lunar-mine', 'tile-size--req'];
      case RequirementType.ROAD_TILES:
        return ['card-tile-lunar-road', 'tile-size--req'];
      case RequirementType.UNDERGROUND_TOKENS:
        return ['card-underground-resources'];
      case RequirementType.CORRUPTION:
        return ['card-resource', 'card-resource-corruption'];
      case RequirementType.DELTA_PROJECT_LEVEL:
        return ['delta-project', 'tile-size--req-square'];
      case RequirementType.PRODUCTION:
      case RequirementType.REMOVED_PLANTS:
      case RequirementType.GREENERY_LAST_ACTION:
        break;
      }
      return [];
    },
    party(): PartyName {
      if (this.type === RequirementType.PARTY && this.requirement.party) {
        return this.requirement.party;
      } else {
        // Doesn't matter what this value is, as it is ignored.
        return PartyName.GREENS;
      }
    },
    productionClass(): string {
      if (this.type === RequirementType.PRODUCTION) {
        // The plants resource icon class is singular ("card-resource-plant"), unlike every
        // other resource which matches the Resource enum value directly.
        const resource = this.requirement.production === Resource.PLANTS ? 'plant' : this.requirement.production;
        return `card-resource card-resource-${resource}`;
      } else {
        // Doesn't matter what this value is, as it is ignored.
        return '';
      }
    },
    RequirementType() {
      return RequirementType;
    },
    isRepeated(): boolean {
      if (this.scaledOceans !== undefined) {
        return false;
      }
      switch (this.type) {
      case RequirementType.OXYGEN:
      case RequirementType.TEMPERATURE:
      case RequirementType.VENUS:
      case RequirementType.PARTY:
      case RequirementType.REMOVED_PLANTS:
      case RequirementType.UNDERGROUND_TOKENS:
      case RequirementType.GREENERY_LAST_ACTION:
      case RequirementType.GENERATION:
      case RequirementType.DELTA_PROJECT_LEVEL:
        return false;
      }
      return this.count > 0 && this.count < 4;
    },
    repeats(): Array<number> {
      if (!this.isRepeated || this.requirement.count === undefined) {
        return [1];
      }
      return range(this.requirement.count);
    },
    nextTo(): string {
      if (this.requirement.nextTo) {
        return 'nextto-leftside';
      }
      if (this.leftMargin) {
        return 'nextto-rightside';
      }
      return '';
    },
  },
});
</script>
