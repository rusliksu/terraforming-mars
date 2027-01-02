<template>
  <section class="epic-opposition" :aria-label="$t('Opposition')">
    <header>
      <strong>{{ $t('Opposition · up to 3 delegates') }}</strong>
      <span>{{ $t('The emerging party enters only if it beats the weakest government party.') }}</span>
    </header>
    <div class="epic-opposition__parties">
      <div v-for="party in parties" :key="party.name" class="epic-opposition__party"
        :class="{'epic-opposition__party--emerging': turmoil.emerging === party.name}" :data-party="party.name">
        <b>{{ $t(party.name) }}</b>
        <div class="epic-opposition__seats">
          <span v-for="n in OPPOSITION_CAPACITY" :key="n" :class="{'epic-opposition__leader': n === 1}"
            :title="n === 1 ? $t('Party leader') : $t('Delegate')">
            <span v-if="party.seats[n-1]" class="epic-delegate" :class="delegateColorClass(party.seats[n-1])"></span>
          </span>
        </div>
        <small v-if="turmoil.emerging === party.name">{{ $t('Emerging party') }}<template v-if="turmoil.emergingInfluence !== false"> · +1 {{ $t('Influence') }}</template></small>
      </div>
    </div>
    <div v-if="turmoil.governmentRewards?.length" class="epic-opposition__rewards">
      <strong>{{ $t('Rewards for entering the government') }}</strong>
      <span v-for="reward in turmoil.governmentRewards" :key="reward.title" :class="{'is-claimed': reward.claimedBy !== undefined}">
        <span v-if="reward.claimedBy !== undefined" class="epic-delegate" :class="delegateColorClass(reward.claimedBy)"></span>
        {{ $t(reward.title) }}
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import type {PartyModel, TurmoilModel} from '@/common/models/TurmoilModel';
import type {Color} from '@/common/Color';
import {OPPOSITION_CAPACITY} from '@/common/turmoil/Types';
import {playerColorClass} from '@/common/utils/utils';

function delegateColorClass(color: Color | undefined): string {
  return color === undefined ? '' : playerColorClass(color, 'bg');
}

function seatedDelegates(party: PartyModel): Array<Color> {
  const delegates = party.delegates.flatMap((delegate) => Array.from({length: delegate.number}, () => delegate.color));
  const leader = party.partyLeader === undefined ? -1 : delegates.indexOf(party.partyLeader);
  if (leader >= 0) {
    delegates.splice(leader, 1);
  }
  return delegates;
}

const props = defineProps<{turmoil: TurmoilModel}>();
const parties = computed(() => props.turmoil.opposition?.map((party) => ({
  name: party.name, seats: [party.partyLeader, ...seatedDelegates(party)],
})));
</script>

<style scoped>
.epic-opposition {
  flex: none;
  grid-column: 1 / -1;
  box-sizing: border-box;
  width: 100%;
  margin: 4px 0;
  padding: 10px 12px;
  color: #e7eef5;
  background: #182734;
  border: 1px solid #435866;
  border-radius: 8px;
  font: 13px / 1.3 system-ui, sans-serif;
  text-align: left;
}

.epic-opposition header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  margin-bottom: 8px;
}

.epic-opposition header span {
  color: #c1cfdb;
}

.epic-opposition__parties {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(126px, 100%), 1fr));
  gap: 6px;
}

.epic-opposition__party {
  padding: 6px;
  text-align: center;
  background: #233948;
  border: 1px solid #506370;
  border-radius: 6px;
  overflow-wrap: anywhere;
}

.epic-opposition__party--emerging {
  background: #44351f;
  border-color: #efbd69;
}

.epic-opposition__seats {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin: 5px 0 2px;
}

.epic-opposition__seats span {
  display: grid;
  place-items: center;
  width: 22px;
  height: 23px;
  border-radius: 4px;
  border: 1px solid #6c8495;
  background: #101f2a;
}

.epic-opposition__seats .epic-opposition__leader {
  border-radius: 50%;
  border-color: #efbd69;
}

.epic-opposition small {
  color: #ffd890;
  font-size: 11px;
}

.epic-opposition__rewards {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 12px;
  margin-top: 9px;
  font-size: 12px;
}

.epic-opposition__rewards span {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  color: #addbcf;
}

.epic-delegate {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 35%);
  vertical-align: middle;
}

.epic-opposition__rewards .is-claimed {
  text-decoration: line-through;
  color: #b6c1cc;
}
</style>
