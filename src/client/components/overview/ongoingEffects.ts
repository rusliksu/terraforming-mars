import {CardName} from '@/common/cards/CardName';
import {isICardRenderCorpBoxAction, isICardRenderCorpBoxEffect, isICardRenderCorpBoxEffectAction,
  isICardRenderEffect, isICardRenderItem, isICardRenderRoot, isICardRenderSymbol, ItemType} from '@/common/cards/render/Types';

export type EffectLine = {items: Array<ItemType>; shield?: boolean};

function isPictogram(item: ItemType) {
  if (!item || typeof item === 'string') {
    return false;
  }
  return !isICardRenderItem(item) || item.type !== 'text' || (item.text?.length ?? 0) <= 12;
}

// Reuse the printed condition, separator and reward. Leave the long caption on the full card.
export function ongoingEffects(name: CardName, node: ItemType): Array<EffectLine> {
  if (!isICardRenderRoot(node) && !isICardRenderCorpBoxAction(node) &&
      !isICardRenderCorpBoxEffect(node) && !isICardRenderCorpBoxEffectAction(node)) {
    return [];
  }
  const lines: Array<EffectLine> = [];
  if (name === CardName.PROTECTED_HABITATS || name === CardName.PROTECTED_HABITATS_BETTER_MARS ||
      name === CardName.PRIVATE_SECURITY || name === CardName.MARTIAN_RANGERS || name === CardName.LUNAR_SECURITY_STATIONS) {
    return [{items: node.rows[1], shield: true}];
  }
  if (name === CardName.OCEAN_SANCTUARY) {
    return [{items: node.rows[0]}];
  }
  if (name === CardName.OLYMPUS_CONFERENCE || name === CardName.SPACE_OFFICE || name === CardName.FULL_ACCESS_COOPERATION) {
    return [{items: node.rows.flat()}];
  }
  for (const [index, row] of node.rows.entries()) {
    if (row.some((item) => isICardRenderSymbol(item) && item.type === ':')) {
      lines.push({items: row.filter(isPictogram)});
      continue;
    }
    for (const item of row) {
      if (isICardRenderEffect(item)) {
        const [cause, separator, result] = item.rows;
        if (!isICardRenderSymbol(separator[0]) || separator[0].type !== ':') {
          continue;
        }
        // Viral Enhancers prints the choice of tags above the effect box.
        const condition = !cause.length && name === CardName.VIRAL_ENHANCERS ? node.rows[index - 1] : cause;
        const reward = result.filter(isPictogram);
        if (reward.length) {
          lines.push({items: condition?.length ? [...condition, ...separator, ...reward] : reward});
        }
      } else if (isICardRenderCorpBoxAction(item) || isICardRenderCorpBoxEffect(item) || isICardRenderCorpBoxEffectAction(item)) {
        lines.push(...ongoingEffects(name, item));
      }
    }
  }
  return lines;
}
