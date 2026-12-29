<template>
  <button v-if="showRules" ref="rulesButton" class="card-help-icon card-rules-button" type="button" aria-haspopup="dialog"
    :aria-label="$t('Rules') + ' — ' + $t(name)" @click.stop="open" @keydown.enter.stop @keydown.space.stop>?</button>
  <div v-else class="card-help-icon" v-show="hovering" @click.stop="open"><a>?</a></div>
  <Teleport to="body">
    <PopupPanel v-if="showPopup" @close="close" :role="showRules ? 'dialog' : undefined" :aria-label="showRules ? $t(name) : undefined">
      <template #header>
        <h2 ref="heading" :tabindex="showRules ? -1 : undefined">{{ $t(name) }}</h2>
      </template>
      <div class="card-help-text" v-html="renderedHelpText"></div>
    </PopupPanel>
  </Teleport>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import {CardName} from '@/common/cards/CardName';
import PopupPanel from '@/client/components/common/PopupPanel.vue';
import {renderMarkdown} from '@/client/markdown/markdown';
import {CARD_HELP_TEXT} from '@/client/cards/CardHelpText';

export default defineComponent({
  name: 'CardHelp',
  components: {
    PopupPanel,
  },
  props: {
    name: {
      type: String as () => CardName,
      required: true,
    },
    helpText: {
      type: String,
      required: false,
      default: undefined,
    },
    hovering: {
      type: Boolean,
      required: false,
      default: false,
    },
    showRules: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      showPopup: false,
    };
  },
  computed: {
    renderedHelpText(): string {
      return renderMarkdown(this.helpText ?? CARD_HELP_TEXT[this.name] ?? '');
    },
  },
  methods: {
    open() {
      this.showPopup = true;
      if (this.showRules) {
        this.$nextTick(() => (this.$refs.heading as HTMLElement | undefined)?.focus());
      }
    },
    close() {
      this.showPopup = false;
      (this.$refs.rulesButton as HTMLButtonElement | undefined)?.focus({preventScroll: true});
    },
  },
});

</script>
