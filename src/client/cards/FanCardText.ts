import {CardMetadata} from '@/common/cards/CardMetadata';
import {ClientCard} from '@/common/cards/ClientCard';
import {CardRenderItemType} from '@/common/cards/render/CardRenderItemType';
import {Size} from '@/common/cards/render/Size';
import {
  ICardRenderRoot, isICardRenderCorpBoxAction, isICardRenderCorpBoxEffect, isICardRenderCorpBoxEffectAction,
  isICardRenderEffect, isICardRenderItem, isICardRenderRoot, ItemType,
} from '@/common/cards/render/Types';
import {fanCardCaptions} from './FanCardCaptions';

/** Keeps the full rules in the manifest for search and provides them on the card's help button. */
export function compactFanCard(card: ClientCard): CardMetadata | undefined {
  const face = fanCardCaptions[card.module]?.[card.name];
  const metadata = card.metadata;
  if (face === undefined || !isICardRenderRoot(metadata.renderData)) {
    return undefined;
  }

  const {action, effect, points, details, completeDescription} = face;
  const rules = new Set<string>();
  const description = metadata.description;
  const fullDescription = typeof description === 'string' ? description : description?.text;
  if (fullDescription) {
    rules.add(fullDescription);
  }

  function remember(text: string) {
    const rule = text.trim();
    if (fullDescription && (completeDescription || fullDescription.includes(rule))) {
      return;
    }
    if (rule) {
      rules.add(rule);
    }
  }

  // Abilities occur both inside effect boxes and as standalone captions under alternative actions.
  function caption(text: string): string {
    if (text.startsWith('Action: ')) {
      remember(text);
      return action ?? text;
    }
    if (text.startsWith('Effect: ')) {
      remember(text);
      return effect ?? text;
    }
    return text;
  }

  function shorten(item: ItemType): ItemType {
    if (typeof item === 'string') {
      remember(item);
      return details ? undefined : item;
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
      // CardRenderer.vpText and plainText are separate from the icon labels in a row.
      const scoring = item.isUppercase && item.size === Size.TINY && /\bVPs?\b/i.test(item.text) && metadata.victoryPoints !== undefined;
      if (!item.isBold || ((item.size === Size.TINY || item.size === Size.SMALL) && item.text.includes(' '))) {
        remember(item.text);
      }
      if ((scoring && points) || (!item.isBold && details)) {
        return undefined;
      }
      const text = caption(item.text);
      if (text === item.text) {
        return item;
      }
      const label = {...item, text};
      return text === '' ? undefined : label;
    }
    return item;
  }

  const rows = metadata.renderData.rows.map((row) => row.map(shorten).filter((item) => item !== undefined));
  const renderData: ICardRenderRoot = {is: 'root', rows: rows.filter((row) => row.length > 0)};
  if (metadata.helpText) {
    rules.add(metadata.helpText);
  }
  return {...metadata, description: face.description ?? description, renderData, helpText: Array.from(rules).join('\n\n')};
}
