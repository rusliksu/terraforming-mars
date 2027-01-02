<template>
  <li
    v-if="message !== undefined && message.data !== undefined && message.message !== undefined"
    @click.prevent="$emit('click')"
    :class="classes">
    <span v-if="icon !== ''" :title="when" v-html="icon"></span>
    <template v-for="(data, idx) in entries" :key="idx">
      <span class="log-plain-text" v-if="typeof(data) === 'string'" v-html="inlineMarkdown(data)"></span>
      <span v-else>
        <span v-if="data.type === undefined || data.value === undefined"></span>
        <span v-else-if="data.type === LogMessageDataType.PLAYER" class="log-player" :class="'player-bg-color-' + data.value"> {{ getPlayerName(data.value) }} </span>
        <span v-else-if="data.type === LogMessageDataType.CARD" v-html="cardToHtml(data)"></span>
        <span v-else-if="data.type === LogMessageDataType.PARTY" class="log-party">
          <span class="log-party-logo" :class="'log-party-logo--' + partyLogoSlug(data.value)"></span><span class="log-party-name" :class="'log-party-name--' + partySlug(data.value)" v-i18n>{{ data.value }}</span>
        </span>
        <span v-else-if="data.type === LogMessageDataType.GLOBAL_EVENT" class="log-card background-color-global-event" v-i18n>
          {{ data.value }}
        </span>
        <span v-else-if="data.type === LogMessageDataType.TILE_TYPE" v-i18n>
          {{ tileTypeToString[data.value] }}
        </span>
        <span v-else-if="data.type === LogMessageDataType.COLONY" class="log-card background-color-colony" v-i18n>
          {{ data.value }}
        </span>
        <span v-else-if="data.type === LogMessageDataType.UNDERGROUND_TOKEN" class="log-excavation-token" v-i18n>
          {{ undergroundResourceTokenDescription[data.value] }}
        </span>
        <span v-else-if="data.type === LogMessageDataType.SPACE" class="log-space-id" @click.prevent="$emit('spaceClicked', data.value)">
          <svg width="20" height="14" viewBox="0 0 28 38">
            <circle cx="14" cy="19" r="16" stroke="black" stroke-width="1" transform="translate(0, 2)" :fill="data.value.startsWith('m') ? 'gray' : '#b7410e'" />
          </svg>
          {{ spaceName(data.value) }}
        </span>
        <span v-else-if="data.type === LogMessageDataType.CARDS" v-html="cardsToHtml(data)"></span>

        <span v-else-if="data.type === LogMessageDataType.RESOURCE" v-html="inlineMarkdown(`:r:${data.value}:`)"></span>
        <span v-else-if="data.type === LogMessageDataType.PRODUCTION" v-html="inlineMarkdown(`:p:${data.value}:`)"></span>
        <span v-else-if="data.type === LogMessageDataType.CARD_RESOURCE" v-html="inlineMarkdown(`:cr:${cardResourceName(data.value)}:`)"></span>
        <span v-else-if="data.type === LogMessageDataType.RAW_STRING">{{ data.value }}</span>
        <span v-else-if="data.type === LogMessageDataType.MARKDOWN" :class="{nowrap: !data.value.includes(' ')}" v-html="renderIcons(data.value)"></span>
        <span v-else-if="data.type === 'tag'" class="markdown-tag" :class="'tag-' + data.value" role="img" :aria-label="data.label" :title="data.label"></span>
        <span v-else-if="data.type === LogMessageDataType.STRING" v-html="inlineMarkdown($t(data.value))"></span>
        <span v-else v-i18n>{{ data.value }}</span>
      </span>
    </template>
    <span v-if="message.aiInsight !== undefined" class="ai-log-rate-bar" data-test="ai-log-rate-bar" @click.stop>
      <button v-for="choice in AI_RATING_CHOICES" :key="choice.rating" type="button"
        class="ai-log-rate-bar__button" :title="choice.label" :data-test="'ai-rate-' + choice.rating"
        @click.stop="$emit('aiRate', choice.rating)">{{ AI_FEEDBACK_EMOJI[choice.rating] }}</button>
    </span>
  </li>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import {Color} from '@/common/Color';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {ALL_TAGS, Tag} from '@/common/cards/Tag';
import {LogMessage} from '@/common/logs/LogMessage';
import {Message} from '@/common/logs/Message';
import {LogMessageType} from '@/common/logs/LogMessageType';
import {LogMessageData, LogMessageDataAttrs} from '@/common/logs/LogMessageData';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {ViewModel} from '@/common/models/PlayerModel';
import {tileTypeToString} from '@/common/TileType';
import {Log} from '@/common/logs/Log';
import {getCard} from '@/client/cards/ClientCardManifest';
import {displayCardTags} from '@/client/cards/CardModelMetadata';
import {undergroundResourceTokenDescription} from '@/common/underworld/UndergroundResourceToken';
import {SpaceId} from '@/common/Types';
import {spacesById} from '@/client/utils/spacesById';
import {getPreferences} from '@/client/utils/PreferencesManager';
import {gameLocaleToIntlLocale} from '@/client/utils/LocaleUtils';
import {range} from '@/common/utils/utils';
import {renderIcons, renderMarkdown} from '@/client/markdown/markdown';
import {CardResource} from '@/common/CardResource';
import {Resource} from '@/common/Resource';
import {getPlayerName} from '@/client/utils/modelUtils';
import {AI_FEEDBACK_EMOJI} from '@/common/ai/AiFeedback';
import {AI_RATING_CHOICES} from '@/client/components/logpanel/aiAnalysis/aiRatingChoices';

// Keep stored log entries intact, including old games with plain-text counts.
function withLogIcons({message, data}: Message): Message {
  if (data.some((datum) => datum.type === LogMessageDataType.STRING && datum.value === 'M€')) {
    return {
      message,
      data: data.map((datum) => datum.type === LogMessageDataType.STRING && datum.value === 'M€' ?
        {type: LogMessageDataType.RESOURCE, value: Resource.MEGACREDITS} : datum),
    };
  }
  if (message === '${0} spent 1 ${1} to gain 7 M€' && data[1]?.type === LogMessageDataType.STRING) {
    const spent = data[1].value;
    if (spent === 'plant' || spent === 'steel') {
      return {
        message: '${0} −1${1} → +7:r:mc:',
        data: [data[0], {type: LogMessageDataType.RESOURCE, value: spent === 'plant' ? Resource.PLANTS : Resource.STEEL}],
      };
    }
  }
  if (message === '${0} gained ${1} VP') {
    return {
      message: '${0} gained ${1}${2}',
      data: [...data, {type: LogMessageDataType.MARKDOWN, value: ':i:vp:'}],
    };
  }
  if (message === '${0} ${1} ${2} card(s)' || message === '${0} ${1} ${2} card(s) for ${3}:r:mc:') {
    return {message: message.replace(' card(s)', ':i:card:'), data};
  }
  if (message === '${0} removed ${1}${2} from ${3} to ${4}' && data[4]?.type === LogMessageDataType.STRING) {
    const gain = /^gain ([0-9]+) titanium$/.exec(data[4].value);
    if (gain) {
      return {
        message: '${0} removed ${1}${2} from ${3} to gain ${4}:r:titanium:',
        data: [...data.slice(0, 4), {type: LogMessageDataType.RAW_STRING, value: gain[1]}],
      };
    }
  }
  return {message, data};
}

const cardTypeToCss: Record<CardType, string | undefined> = {
  event: 'background-color-events',
  corporation: 'background-color-corporation',
  active: 'background-color-active',
  automated: 'background-color-automated',
  prelude: 'background-color-prelude',
  ceo: 'background-color-ceo',
  standard_project: 'background-color-standard-project',
  standard_action: 'background-color-standard-project',
  proxy: undefined,
};

export default defineComponent({
  name: 'LogMessageComponent',
  emits: ['click', 'spaceClicked', 'aiRate'],
  props: {
    message: {
      type: Object as () => LogMessage,
      required: true,
    },
    viewModel: {
      type: Object as () => ViewModel,
      required: true,
    },
  },
  methods: {
    inlineMarkdown(text: string): string {
      return renderMarkdown(text, {inline: true, translate: false});
    },
    renderIcons(text: string): string {
      return renderIcons(text);
    },
    // Matches the card-resource-* CSS classes, e.g. Syndicate Fleet -> syndicate-fleet.
    cardResourceName(resource: CardResource): string {
      return resource.toLowerCase().replaceAll(' ', '-');
    },
    spaceName(id: SpaceId): string {
      const game = this.viewModel.game;
      const spaces = id.startsWith('m') ? game.moon?.spaces : game.spaces;
      if (spaces === undefined) {
        return 'n/a';
      }
      return spacesById(spaces).get(id)?.a9 ?? 'n/a';
    },
    cardToHtml(data: LogMessageData & {type: LogMessageDataType.CARD, value: CardName}) {
      return this.innerCardToHtml(data.value, data.attrs);
    },
    cardsToHtml(data: LogMessageData & {type: LogMessageDataType.CARDS, value: ReadonlyArray<CardName>}) {
      if (data.attrs?.ellipsis) {
        return '<span class="log-card background-color-standard-project">...</span>';
      }
      const cardHtmls = data.value.map((cardName) => this.innerCardToHtml(cardName, data.attrs));
      const htmlsAsIndexes = range(cardHtmls.length).map(String);
      // These parts will be either type 'element', or type 'literal'.
      // The 'element' parts represent the indexes of the cards (which will be filled in later)
      // The 'literal' parts represent the text that combines everything together.
      //
      // So for English, if the cards are Algae , Birds, and Celestic, it returns
      // ["Algae, ", "Birds, ", "and ", "Celestic"] with types ["element", "element", "literal", "element"]
      //
      // The tests show what this produces.
      const parts = this.formatter.formatToParts(htmlsAsIndexes);
      return parts
        .map((part) => part.type === 'element' ? cardHtmls[Number(part.value)] : part.value)
        .join('');
    },
    innerCardToHtml(cardName: CardName, attrs?: LogMessageDataAttrs) {
      const card = getCard(cardName);
      if (card === undefined) {
        return '';
      }

      const suffixFreeCardName = card.name.split(':')[0];
      // High Orbit (fan): Infrastructure-tagged "Silver" cards get a distinct silver badge
      // regardless of CardType, matching CardTitle.vue's override for the full card face.
      // Planetary Outpost is visually a Silver card too despite carrying no Infrastructure tag
      // -- see PlanetaryOutpost.ts.
      const isSilver = card.tags.includes(Tag.INFRASTRUCTURE) || card.name === CardName.PLANETARY_OUTPOST;
      const className = isSilver ? 'background-color-infrastructure' : cardTypeToCss[card.type];

      if (className === undefined) {
        return suffixFreeCardName;
      }
      const tags = attrs?.tags === false ? [] : displayCardTags({name: cardName}, card);
      const tagHTML = tags.length === 0 ?
        '' :
        '&nbsp;' + tags.map((tag) => `<div class="log-tag tag-${tag}"></div>`).join(' ');

      let costHTML = '';
      if (attrs?.cost === true) {
        costHTML = `<span>&nbsp;<div class="log-resource-megacredits">${card.cost}</div></span>`;
      }
      return '<span class="log-card '+ className + '">' + this.$t(suffixFreeCardName) + tagHTML + costHTML +'</span>';
    },
    getPlayerName(color: Color) {
      return getPlayerName(this.viewModel, color) ?? color;
    },
    partySlug(party: string): string {
      return party.toLowerCase().split(' ').join('_');
    },
    partyLogoSlug(party: string): string {
      return party.toLowerCase().split(' ').join('-');
    },
  },
  computed: {
    AI_RATING_CHOICES: () => AI_RATING_CHOICES,
    AI_FEEDBACK_EMOJI: () => AI_FEEDBACK_EMOJI,
    entries() {
      if (this.message === undefined) {
        return [];
      }
      const {message, data} = withLogIcons(this.message);
      const translated = this.$t(message);
      const tagData = data[2];
      if (message === '${0} gained 1:p:mc: from ${1} for the ${2} tag' && tagData?.type === LogMessageDataType.STRING) {
        const tag = ALL_TAGS.find((value) => value === tagData.value);
        if (tag !== undefined) {
          // Keep the original translation key and the tag's position in translated sentences.
          const text = translated === message ? '${0} gained 1:p:mc: from ${1} for ${2}' : translated;
          const icon = {type: 'tag' as const, value: tag, label: this.$t(tag)};
          return Log.parse({message: text, data}).map((entry) => entry === tagData ? icon : entry);
        }
      }
      return Log.parse({message: translated, data});
    },
    when() {
      return new Date(this.message.timestamp).toLocaleString();
    },
    // Only a private line needs a marker; a clock on every public line repeated the line it began.
    icon() {
      return this.message.playerId === undefined ? '' : '&#x1f4ac;';
    },
    LogMessageType(): typeof LogMessageType {
      return LogMessageType;
    },
    LogMessageDataType(): typeof LogMessageDataType {
      return LogMessageDataType;
    },
    undergroundResourceTokenDescription(): typeof undergroundResourceTokenDescription {
      return undergroundResourceTokenDescription;
    },
    tileTypeToString(): typeof tileTypeToString {
      return tileTypeToString;
    },
    formatter(): Intl.ListFormat {
      return new Intl.ListFormat(gameLocaleToIntlLocale(getPreferences().lang), {type: 'conjunction', style: 'long'});
    },
    classes(): Record<string, boolean> {
      return {
        'log-message--canceled': this.message.canceled === true,
        'log-message--irreversible-undo': this.message.type === LogMessageType.IRREVERSIBLE_UNDO,
        'log-message--bot-takeover': this.message.type === LogMessageType.BOT_TAKEOVER,
      };
    },
  },
});
</script>

<style lang="less" scoped>
.markdown-tag {
  // The science tag is offset for full-size cards.
  background-position: center;
}

.ai-log-rate-bar {
  display: none;
  margin-left: 6px;
  vertical-align: middle;

  &__button {
    padding: 0 1px;
    border: none;
    background: transparent;
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
  }
}

li:hover > .ai-log-rate-bar,
li:focus-within > .ai-log-rate-bar {
  display: inline-flex;
  gap: 2px;
}
</style>
