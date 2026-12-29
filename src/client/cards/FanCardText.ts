import {CardMetadata} from '@/common/cards/CardMetadata';
import {ClientCard} from '@/common/cards/ClientCard';
import {CardRenderItemType} from '@/common/cards/render/CardRenderItemType';
import {Size} from '@/common/cards/render/Size';
import {
  ICardRenderRoot, isICardRenderCorpBoxAction, isICardRenderCorpBoxEffect, isICardRenderCorpBoxEffectAction,
  isICardRenderEffect, isICardRenderItem, isICardRenderRoot, ItemType,
} from '@/common/cards/render/Types';
import {fanCardCaptions} from './FanCardCaptions';

/** The card face explains the icons. Keep the original text for search and the optional rules dialog. */
export function compactFanCard(card: ClientCard): CardMetadata | undefined {
  const face = fanCardCaptions[card.module]?.[card.name];
  const metadata = card.metadata;
  if (face === undefined || !isICardRenderRoot(metadata.renderData)) {
    return undefined;
  }

  const {action, effect, points, notes, completeDescription} = face;
  const rules = new Set<string>();
  const description = metadata.description;
  const fullDescription = typeof description === 'string' ? description : description?.text;
  if (fullDescription) {
    rules.add(fullDescription);
  }

  function caption(text: string, scoring = false): string {
    const rule = text.trim();
    if (rule && !(fullDescription && (completeDescription || fullDescription.includes(rule)))) {
      rules.add(rule);
    }

    // Some cards have several different effects or use standalone text below an icon row.
    const note = notes?.[text];
    if (note) {
      return note;
    }
    if (text.startsWith('Action: ')) {
      return action || text;
    }
    if (text.startsWith('Effect: ')) {
      return effect || text;
    }
    return (scoring && points) || text;
  }

  function shorten(item: ItemType): ItemType {
    if (typeof item === 'string') {
      return caption(item);
    }
    if (isICardRenderCorpBoxEffect(item) || isICardRenderCorpBoxAction(item) || isICardRenderCorpBoxEffectAction(item)) {
      const box = {...item, rows: item.rows.map((row) => row.map(shorten))};
      return box;
    }
    if (isICardRenderEffect(item)) {
      const [cause, delimiter, result] = item.rows;
      const text = result.at(-1);
      if (typeof text === 'string') {
        const ability = {...item, rows: [cause, delimiter, [...result.slice(0, -1), caption(text)]]};
        return ability;
      }
    }
    if (isICardRenderItem(item) && item.type === CardRenderItemType.TEXT && item.text) {
      const scoring = item.isUppercase && item.size === Size.TINY && /\bVPs?\b/i.test(item.text);
      if (!item.isBold || ((item.size === Size.TINY || item.size === Size.SMALL) && item.text.includes(' '))) {
        const text = caption(item.text, scoring);
        if (text !== item.text) {
          const label = {...item, text};
          return label;
        }
      }
    }
    return item;
  }

  // A few cards repeat the yellow requirement bar as a separate line of text.
  const rows = metadata.renderData.rows.map((row) => row.map(shorten)).filter((row) => {
    const [item] = row;
    return !face.repeatedRequirement || row.length !== 1 || !isICardRenderItem(item) ||
      item.type !== CardRenderItemType.TEXT || item.text !== face.repeatedRequirement;
  });
  const renderData: ICardRenderRoot = {is: 'root', rows};
  if (metadata.helpText) {
    rules.add(metadata.helpText);
  }
  return {...metadata, description: face.description ?? description, renderData, helpText: Array.from(rules).join('\n\n')};
}
