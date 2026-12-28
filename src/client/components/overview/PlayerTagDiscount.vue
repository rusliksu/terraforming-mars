<template>
  <div class="megacredits-container">
    <div class="megacredits" :class="{'megacredits--wide': amount >= 10}">
      <template v-if="amount > 0">
        -{{ amount }}<sup v-if="hasHint" class="discount-mark" aria-hidden="true">*</sup>
      </template>
      <template v-else>+</template>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';

export default defineComponent({
  name: 'PlayerTagDiscount',
  props: {
    hasHint: Boolean,
    amount: {
      type: Number,
      required: true,
    },
  },
});
</script>
