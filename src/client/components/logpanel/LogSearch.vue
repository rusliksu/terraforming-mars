<template>
  <div class="log-search log-filter-bar" role="search">
    <input class="form-input" type="search" v-model="query" :aria-label="$t('Search game log')" :placeholder="$t('Search game log')"
      @keydown.enter.stop.prevent="move($event.shiftKey ? -1 : 1)" @keydown.esc.stop.prevent="query = ''">
    <template v-if="term">
      <span role="status" aria-live="polite">{{ matches.length ? position + 1 : 0 }} / {{ matches.length }}</span>
      <button type="button" class="btn" :aria-label="$t('Previous match')" :title="$t('Previous match')" :disabled="matches.length < 2" @click="move(-1)">↑</button>
      <button type="button" class="btn" :aria-label="$t('Next match')" :title="$t('Next match')" :disabled="matches.length < 2" @click="move(1)">↓</button>
      <button type="button" class="btn" :aria-label="$t('Clear search')" :title="$t('Clear search')" @click="query = ''">×</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {translateText} from '@/client/directives/i18n';
import {logSearchText, normalizeLogSearch} from '@/client/components/logpanel/logSearchText';
import {LogMessage} from '@/common/logs/LogMessage';
import {PublicPlayerModel} from '@/common/models/PlayerModel';

const props = defineProps<{messages: ReadonlyArray<LogMessage>, players: ReadonlyArray<PublicPlayerModel>}>();
const query = defineModel<string>({required: true});
const emit = defineEmits<{select: [message: LogMessage | undefined]}>();
const term = computed(() => normalizeLogSearch(query.value));
const position = ref(0);

// Parse only during a search and reuse both languages between keystrokes.
const index = computed(() => props.messages.map((message) => ({
  message,
  text: normalizeLogSearch(logSearchText(message, props.players, translateText) + '\n' +
    logSearchText(message, props.players, (text) => text)),
})));
const matches = computed(() => term.value ? index.value.filter((row) => row.text.includes(term.value)) : []);

watch(term, () => {
  position.value = 0;
});
watch(matches, (rows) => {
  if (position.value >= rows.length) {
    position.value = 0;
  }
  emit('select', rows[position.value]?.message);
}, {immediate: true});

function move(step: number) {
  const count = matches.value.length;
  if (count > 0) {
    position.value = (position.value + step + count) % count;
    emit('select', matches.value[position.value].message);
  }
}
</script>
