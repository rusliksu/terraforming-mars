import {displayCardTags} from '@/client/cards/CardModelMetadata';
import {getCard} from '@/client/cards/ClientCardManifest';
import {getSpaceName} from '@/common/boards/spaces';
import {CardName} from '@/common/cards/CardName';
import {ALL_TAGS} from '@/common/cards/Tag';
import {Log} from '@/common/logs/Log';
import {LogMessage} from '@/common/logs/LogMessage';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {PublicPlayerModel} from '@/common/models/PlayerModel';
import {tileTypeToString} from '@/common/TileType';
import {undergroundResourceTokenDescription} from '@/common/underworld/UndergroundResourceToken';

/** Match common Russian inflections and punctuation variants in card names. */
export function normalizeLogSearch(text: string): string {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/['’]/g, '').replace(/[\s‐‑–—-]+/g, ' ')
    .replace(/венер[ыуе](?![а-я])/g, 'венера').replace(/животн(ого|ых|ые)(?![а-я])/g, 'животное')
    .replace(/(?:метка|тег) (?=[а-я])/g, 'tag ').trim();
}

/** Formats searchable log text without indexing metadata or truncated card lists. */
export function logSearchText(message: LogMessage, players: ReadonlyArray<PublicPlayerModel>, translate: (text: string) => string): string {
  const keywords = new Set<string>();
  const tagText = (tag: string) => {
    const name = translate(tag);
    keywords.add('tag ' + name);
    keywords.add(name + ' tag');
    return name;
  };
  const icons = (text: string) => text.replace(/:(g|i|tag):([\w-]+):/g, (_, kind, name) => {
    if (kind === 'tag') {
      return tagText(name);
    }
    if (name === 'venus') {
      keywords.add(translate('Venus scale'));
    }
    return translate(name === 'temp' ? 'temperature' : name);
  });
  const text = Log.parse({message: translate(message.message), data: message.data}).map((part) => {
    if (typeof part === 'string') {
      return icons(part);
    }
    if (part === undefined) {
      return '';
    }
    const cardText = (name: CardName): string => {
      const card = getCard(name);
      if (card === undefined) {
        return '';
      }
      if (part.attrs?.tags !== false) {
        displayCardTags({name}, card).forEach(tagText);
      }
      const title = translate(card.name.split(':')[0]);
      return part.attrs?.cost ? `${title} ${card.cost}` : title;
    };
    switch (part.type) {
    case LogMessageDataType.PLAYER:
      return players.find((player) => player.color === part.value)?.name ?? part.value;
    case LogMessageDataType.CARD:
      return cardText(part.value);
    case LogMessageDataType.CARDS:
      return part.attrs?.ellipsis ? '...' : part.value.map(cardText).join(', ');
    case LogMessageDataType.MARKDOWN:
      return icons(part.value);
    case LogMessageDataType.STRING:
      return ALL_TAGS.some((tag) => tag === part.value) ? tagText(part.value) : icons(translate(part.value));
    case LogMessageDataType.RAW_STRING:
      return part.value;
    case LogMessageDataType.TILE_TYPE:
      return translate(tileTypeToString[part.value]);
    case LogMessageDataType.UNDERGROUND_TOKEN:
      return translate(undergroundResourceTokenDescription[part.value]);
    case LogMessageDataType.SPACE:
      return getSpaceName(part.value);
    default:
      return translate(String(part.value));
    }
  }).join('');
  return [text, ...keywords].join(' ').toLowerCase().replace(/\s+/g, ' ');
}
