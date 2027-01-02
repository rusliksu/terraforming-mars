<template>
  <div data-hotkey-group class="wf-component wf-component--select-party">
    <div v-if="showtitle === true" class="nofloat wf-component-title">{{ $t(playerinput.title) }}</div>
    <strong v-if="playerinput.lastDelegate" v-i18n>Last available delegate. Opposition delegates do not return automatically at the end of a generation.</strong>
    <template v-for="row in partyRows" :key="row.label">
      <div v-if="turmoil?.opposition" class="wf-component-title">{{ $t(row.label) }}</div>
      <div class="wf-component--list-party" :class="{'epic-party-options': turmoil?.opposition}">
        <label v-for="party in row.parties" :key="party.name">
          <input type="radio" v-model="selectedParty" :value="party.name" v-if="partyAvailableToSelect(party.name)">
          <Party :party="party" :isDominant="isDominant(party.name)" :isAvailable="partyAvailableToSelect(party.name)" />
          <small v-if="party.name === turmoil?.emerging">{{ $t('Emerging party') }}<template v-if="turmoil?.emergingInfluence !== false"> · +1</template></small>
        </label>
      </div>
    </template>
    <div v-if="showsave === true" class="nofloat">
      <AppButton hotkey="confirm" @click="saveData()" :title="playerinput.buttonLabel" :disabled="selectedParty === undefined" />
    </div>
  </div>
</template>
<script lang="ts">
import type {SaveAttempt} from '@/client/components/saveAttempt';

import {defineComponent} from 'vue';
import AppButton from '@/client/components/common/AppButton.vue';
import {SelectPartyModel} from '@/common/models/PlayerInputModel';
import Party from '@/client/components/Party.vue';
import {PartyName} from '@/common/turmoil/PartyName';
import {SelectPartyResponse} from '@/common/inputs/InputResponse';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {TurmoilModel} from '@/common/models/TurmoilModel';

export default defineComponent({
  name: 'SelectParty',
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectPartyModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectPartyResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
    },
    showtitle: {
      type: Boolean,
    },
  },
  data() {
    return {
      selectedParty: undefined as PartyName | undefined,
    };
  },
  components: {
    AppButton,
    Party,
  },
  methods: {
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectPartyResponse) => void) {
      const reply = respond ?? this.onsave;
      if (this.selectedParty === undefined) {
        return;
      }
      reply({type: 'party', partyName: this.selectedParty});
    },
    isDominant(partyName: PartyName): boolean {
      return partyName === this.turmoil?.dominant;
    },
    partyAvailableToSelect(partyName: PartyName): boolean {
      if (this.playerinput.parties === undefined) {
        return false;
      } else {
        return this.playerinput.parties.includes(partyName);
      }
    },
  },
  computed: {
    partyRows() {
      if (!this.turmoil) {
        return [];
      }
      const rows = [{label: 'Active coalition', parties: this.turmoil.parties}];
      if (this.turmoil.opposition) {
        rows.push({label: 'Opposition · up to 3 delegates', parties: this.turmoil.opposition});
      }
      return rows;
    },
    turmoil(): TurmoilModel | undefined {
      return this.playerView.game.turmoil;
    },
  },
});
</script>

<style scoped>
.wf-component--list-party.epic-party-options {
  flex-wrap: wrap;
}

.epic-party-options small {
  display: block;
  text-align: center;
  color: #f5c46e;
}
</style>
