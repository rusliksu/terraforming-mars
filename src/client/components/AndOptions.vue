<template>
  <div data-hotkey-group class="wf-options" v-bind="$attrs">
    <div v-if="showtitle" class="wf-title">{{ $t(playerinput.title) }}</div>
    <PlayerInputFactory v-for="(option, idx) in playerinput.options" :key="idx" ref="childInputs"
      :playerView="playerView" :playerinput="option"
      :onsave="playerFactorySaved(idx)" :showsave="false" :showtitle="true" />
    <div v-if="showsave" class="wf-action">
      <AppButton :title="playerinput.buttonLabel" type="submit" size="normal" hotkey="confirm" @click="saveData()" :disabled="!canSave()" />
    </div>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import {afterSave, useSaveSession, withSaveAttempt} from '@/client/components/saveAttempt';
import type {InputCollector, MaybePromise, SaveAttempt, SaveOutcome} from '@/client/components/saveAttempt';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {AndOptionsModel} from '@/common/models/PlayerInputModel';
import AppButton from '@/client/components/common/AppButton.vue';
import {AndOptionsResponse, InputResponse} from '@/common/inputs/InputResponse';

export default defineComponent({
  name: 'AndOptions',
  inheritAttrs: false,
  setup() {
    return {saveSession: useSaveSession()};
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => AndOptionsModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: AndOptionsResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
    },
    showtitle: {
      type: Boolean,
    },
  },
  components: {
    AppButton,
  },
  methods: {
    playerFactorySaved(_idx: number) {
      // A child may update independently; only collectResponse commits an aggregate.
      return (_out: InputResponse) => {};
    },
    canSave(): boolean {
      const refs = this.$refs.childInputs as Array<{canSave?: () => boolean}> | undefined;
      if (!refs) {
        return true;
      }
      for (const child of refs) {
        if (child.canSave instanceof Function) {
          if (child.canSave() === false) {
            return false;
          }
        }
      }
      return true;
    },
    saveData(attempt?: SaveAttempt, respond?: (response: AndOptionsResponse) => void): MaybePromise<SaveOutcome> {
      const reply = respond ?? this.onsave;
      return withSaveAttempt(this.saveSession, attempt, (current) => {
        if (this.canSave() === false) {
          alert('Not all options selected');
          return 'invalid';
        }
        const refs = this.$refs.childInputs as Array<InputCollector> | undefined;
        if ((refs?.length ?? 0) !== this.playerinput.options.length) {
          return 'invalid';
        }
        const responses: Array<InputResponse> = [];
        const collect = (index: number): MaybePromise<SaveOutcome> => {
          if (!current.isCurrent()) {
            return 'cancelled';
          }
          if (index === this.playerinput.options.length) {
            reply({type: 'and', responses});
            return 'saved';
          }
          const child = refs?.[index];
          if (child === undefined) {
            return 'invalid';
          }
          return afterSave(child.collectResponse(current), (collected) => {
            if (collected.outcome !== 'saved') {
              return collected.outcome;
            }
            responses.push(collected.response);
            return collect(index + 1);
          });
        };
        return collect(0);
      });
    },
  },
});

</script>

