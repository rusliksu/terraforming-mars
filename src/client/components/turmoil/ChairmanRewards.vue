<template>
  <section class="chairman-rewards" :aria-label="$t('Chairman rewards')">
    <strong>{{ $t('Chairman rewards') }}</strong>
    <p>{{ $t('Only the owner of the first cube in a row can take its second reward.') }}</p>
    <div class="chairman-rewards__grid">
      <b>{{ $t('First reward') }}</b>
      <b>{{ $t('Second reward') }}</b>
      <template v-for="row in rows" :key="row.kind">
        <div v-for="(tier, index) in row.tiers" :key="tier.title" class="chairman-rewards__slot"
          :class="{'is-claimed': row.claim && row.claim.level > index}" :data-reward="row.kind">
          <span class="chairman-rewards__cube">
            <template v-if="row.claim && row.claim.level > index">
              <span class="chairman-rewards__marker"
                :class="['board-cube--' + row.claim.color, {'board-cube--persona': isReservedPlayerColor(row.claim.color)}]"></span>
            </template>
            <span v-else-if="index === 1" aria-hidden="true">→</span>
          </span>
          <span>{{ $t(tier.title) }}</span>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {isReservedPlayerColor} from '@/common/Color';
import {CHAIRMAN_REWARDS} from '@/common/turmoil/ChairmanReward';
import type {TurmoilModel} from '@/common/models/TurmoilModel';

const props = defineProps<{claims: NonNullable<TurmoilModel['chairmanClaims']>}>();
const rows = computed(() => CHAIRMAN_REWARDS.map((reward) => ({...reward, claim: props.claims[reward.kind]})));
</script>

<style scoped>
.chairman-rewards {
  flex: none;
  grid-column: 1 / -1;
  box-sizing: border-box;
  width: 100%;
  margin: 4px 0;
  padding: 12px;
  color: #eef5fc;
  background: #182734;
  border: 1px solid #435866;
  border-radius: 8px;
  font: 13px / 1.35 system-ui, sans-serif;
  text-align: left;
}

.chairman-rewards strong {
  color: #ffc684;
  font-size: 15px;
}

.chairman-rewards p {
  margin: 4px 0 10px;
  color: #c1d3e2;
}

.chairman-rewards__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 8px;
}

.chairman-rewards__slot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border: 1px solid #405667;
  border-radius: 5px;
  background: #21394b;
}

.chairman-rewards__slot.is-claimed {
  background: #111f2a;
  color: #bdcdd9;
}

.chairman-rewards__cube {
  display: grid;
  flex: 0 0 18px;
  height: 18px;
  place-items: center;
  grid-template: 18px / 18px;
  color: #ffcb92;
}

.chairman-rewards__marker {
  position: relative;
  width: 21px;
  height: 21px;
  transform: scale(0.8);
}

.chairman-rewards__cube:empty {
  box-sizing: border-box;
  border: 1px dashed #829aa8;
  border-radius: 3px;
}
</style>
