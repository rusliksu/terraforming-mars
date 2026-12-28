<template>
  <!-- The board column clips fixed previews and creates a stacking context below the header. -->
  <Teleport to="body" v-if="modal || floating">
    <div class="wrybit-ui wrybit-overlay-root" v-if="show">
      <div ref="panel" class="card-panel" :class="{'card-panel--floating': floating, 'card-panel--modal': modal}"
        v-bind="$attrs" :role="modal ? 'dialog' : undefined" :aria-modal="modal ? 'true' : undefined">
        <AppButton v-if="modal" size="big" type="close" :disableOnServerBusy="false" @click="hideMe" align="right" />
        <LogCardsContent :message="message" :players="players" />
      </div>
    </div>
  </Teleport>
  <div v-else-if="show" ref="panel" class="card-panel" v-bind="$attrs">
    <AppButton size="big" type="close" :disableOnServerBusy="false" @click="hideMe" align="right" />
    <LogCardsContent :message="message" :players="players" />
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import LogCardsContent from './LogCardsContent.vue';
import {LogMessage} from '@/common/logs/LogMessage';
import {CardName} from '@/common/cards/CardName';
import {ColonyName} from '@/common/colonies/ColonyName';
import {ColonyModel, simpleColonyModel} from '@/common/models/ColonyModel';
import {PublicPlayerModel} from '@/common/models/PlayerModel';
import AppButton from '@/client/components/common/AppButton.vue';
import {GlobalEventName} from '@/common/turmoil/globalEvents/GlobalEventName';
import {CardModel} from '@/common/models/CardModel';
import {logCardModel} from '@/client/components/logpanel/logCardModel';
import {logMessageCards, logMessageColonies, logMessageGlobalEvents} from '@/client/wrybit/visuals/logpanel/logMessageContent';

export default defineComponent({
  name: 'LogPanel',
  emits: ['hide'],
  // Forward the inspector's position to the panel in every presentation.
  inheritAttrs: false,
  props: {
    message: {
      type: Object as () => LogMessage,
      required: true,
    },
    players: {
      type: Array as () => Array<PublicPlayerModel>,
      required: true,
    },
    // As a floating hover preview next to the log instead of a block below it
    floating: {
      type: Boolean,
      default: false,
    },
    // As a scrollable modal over the right column (rows with many cards, needsModalPreview)
    modal: {
      type: Boolean,
      default: false,
    },
  },
  components: {
    AppButton,
    LogCardsContent,
  },
  computed: {
    show(): boolean {
      return this.cards.length + this.globalEvents.length + this.colonies.length > 0;
    },
    cards(): ReadonlyArray<CardName> {
      return logMessageCards(this.message);
    },
    globalEvents(): Array<GlobalEventName> {
      return logMessageGlobalEvents(this.message);
    },
    colonies(): Array<ColonyName> {
      return logMessageColonies(this.message);
    },
  },
  // Escape closes the modal
  mounted() {
    window.addEventListener('keydown', this.closeOnEscape);
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.closeOnEscape);
  },
  methods: {
    closeOnEscape(event: KeyboardEvent) {
      if (this.modal && event.key === 'Escape') {
        this.hideMe();
      }
    },
    hideMe() {
      this.$emit('hide');
    },
    getColony(name: ColonyName): ColonyModel {
      return simpleColonyModel(name);
    },
    cardModel(name: CardName): CardModel {
      return logCardModel(name, this.players);
    },
  },
});

</script>
