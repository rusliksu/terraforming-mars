<template>
  <span class="message-text">
    <template v-for="(part, index) in parts" :key="index">
      <span v-if="part.playerColor !== undefined" class="log-player message-player"
        :class="'player-bg-color-' + part.playerColor" data-test="message-player">{{ part.text }}</span>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {Log} from '@/common/logs/Log';
import {LogMessageData} from '@/common/logs/LogMessageData';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {Message} from '@/common/logs/Message';
import {Color} from '@/common/Color';
import {TileType, tileTypeToString} from '@/common/TileType';
import {ViewModel} from '@/common/models/PlayerModel';
import {translateText} from '@/client/directives/i18n';
import {getPlayerName} from '@/client/utils/modelUtils';

type MessagePart = {
  text: string;
  playerColor?: Color;
};

const props = defineProps<{
  message: string | Message | undefined;
  playerView?: ViewModel;
}>();

function datumText(datum: LogMessageData): string {
  switch (datum.type) {
  case LogMessageDataType.TILE_TYPE:
    return tileTypeToString[datum.value as TileType] ?? String(datum.value);
  case LogMessageDataType.MARKDOWN:
    return datum.value;
  default:
    return translateText(String(datum.value));
  }
}

const parts = computed<Array<MessagePart>>(() => {
  const message = props.message;
  if (message === undefined) {
    return [];
  }
  if (typeof message === 'string') {
    return [{text: translateText(message)}];
  }
  const translated: Message = {message: translateText(message.message), data: message.data};
  const result: Array<MessagePart> = [];
  for (const item of Log.parse(translated)) {
    if (typeof item === 'string') {
      if (item !== '') {
        result.push({text: item});
      }
      continue;
    }
    if (item === undefined) {
      continue;
    }
    if (item.type === LogMessageDataType.PLAYER) {
      const color = item.value as Color;
      result.push({
        text: props.playerView === undefined ? color : getPlayerName(props.playerView, color) ?? color,
        playerColor: color,
      });
    } else {
      result.push({text: datumText(item)});
    }
  }
  return result;
});
</script>

<style scoped lang="less">
.message-player {
  padding: 0 0.3em;
  border-radius: 4px;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}
</style>
