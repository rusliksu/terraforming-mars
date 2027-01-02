<template>
  <div class="hotkey-list">
    <div v-for="(column, columnIndex) in columns" :key="columnIndex" class="hotkey-list__column">
      <section v-for="group in column" :key="group.title" class="hotkey-list__group">
        <h3 :class="['hotkey-list__title', 'hotkey-list__title--' + group.color]"><i class="hotkey-list__swatch" aria-hidden="true"></i><span v-i18n>{{ group.title }}</span></h3>
        <HotkeyRow v-for="row in group.rows" :key="row.id" :row="row" :editing="editing" :capturing="capturing === row.id"
          :duplicate="duplicates.has(row.id)" :highlighted="highlighted.has(row.id)"
          @capture="$emit('capture', row.id)" @hover="$emit('hover', $event ? row.id : undefined)" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {HOTKEY_ACTIONS, HotkeyAction, HotkeyGroup} from '@/client/hotkeys/hotkeyActions';
import HotkeyRow from '@/client/components/hotkeys/HotkeyRow.vue';

withDefaults(defineProps<{
  editing?: boolean;
  capturing?: string;
  duplicates?: Set<string>;
  highlighted?: ReadonlySet<string>;
}>(), {
  editing: false,
  capturing: undefined,
  duplicates: () => new Set<string>(),
  highlighted: () => new Set<string>(),
});

defineEmits<{
  (event: 'capture', id: string): void;
  (event: 'hover', id: string | undefined): void;
}>();

// Extension shortcut metadata is not part of this client build.
const extensionRows = computed<Array<HotkeyAction>>(() => []);

function rowsOf(group: HotkeyGroup): Array<HotkeyAction> {
  return HOTKEY_ACTIONS.filter((action) => action.group === group);
}

type ListGroup = {title: string, color: string, rows: Array<HotkeyAction>};

const columns = computed<Array<Array<ListGroup>>>(() => [
  [
    {title: 'General shortcuts', color: 'general', rows: [...rowsOf('general'), ...extensionRows.value]},
  ],
  [
    {title: 'Selection', color: 'selection', rows: rowsOf('selection')},
  ],
]);
</script>
