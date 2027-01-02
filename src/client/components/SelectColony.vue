<template>
  <div data-hotkey-group class="wf-component wf-component--select-card colony-picker" v-bind="$attrs">
    <div v-if="showtitle === true" class="nofloat wf-component-title">{{ $t(playerinput.title) }}</div>
    <label v-for="colony in (playerinput.coloniesModel || [])" class="cardbox" :key="colony.name">
      <input type="radio" v-model="selectedColony" :value="colony.name" :aria-label="$t(colony.name)">
      <Colony :colony="colony" :fadeMarker="playerinput.buttonLabel === 'Build'" />
    </label>
    <div v-if="showsave === true" class="nofloat colony-confirm">
      <span v-if="selectedColony" class="colony-destination" role="status">{{ $t(selectedColony) }}</span>
      <AppButton hotkey="confirm" @click="saveData()" :title="playerinput.buttonLabel" :disabled="!canSave()" />
    </div>
  </div>
  <Teleport v-if="selectedColony && !showsave" :to="colonyFooter ?? undefined" :disabled="!colonyFooter">
    <span class="colony-destination" role="status">{{ $t(selectedColony) }}</span>
  </Teleport>
</template>
<script lang="ts">
import type {SaveAttempt} from '@/client/components/saveAttempt';

import {defineComponent, inject} from 'vue';
import {COLONY_FOOTER} from './actionStep';
import Colony from '@/client/components/colonies/Colony.vue';
import AppButton from '@/client/components/common/AppButton.vue';
import {SelectColonyModel} from '@/common/models/PlayerInputModel';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {SelectColonyResponse} from '@/common/inputs/InputResponse';
import {ColonyName} from '@/common/colonies/ColonyName';

type DataModel = {
  selectedColony: ColonyName | undefined,
};

export default defineComponent({
  name: 'SelectColony',
  inheritAttrs: false,
  setup() {
    return {colonyFooter: inject(COLONY_FOOTER, undefined)};
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectColonyModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectColonyResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
    },
    showtitle: {
      type: Boolean,
    },
  },
  data(): DataModel {
    return {
      selectedColony: undefined,
    };
  },
  components: {
    Colony,
    AppButton,
  },
  methods: {
    canSave() {
      return this.selectedColony !== undefined;
    },
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectColonyResponse) => void) {
      const reply = respond ?? this.onsave;
      if (this.selectedColony !== undefined) {
        reply({type: 'colony', colonyName: this.selectedColony});
      }
    },
  },
});
</script>
