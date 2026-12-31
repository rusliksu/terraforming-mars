import {translateText as t} from '@/client/directives/i18n';
import type {ParameterBonus} from '@/common/GlobalParameterConfig';

/** Describes the Mars reward for reaching a marked level. */
export function parameterBonusDescription(bonus: ParameterBonus): string | undefined {
  switch (bonus.kind) {
  case 'ocean': return t('Place one ocean tile');
  case 'temperature': return t('Raise temperature one step');
  case 'heatProduction': return `${t('Heat production bonus')} +${bonus.amount}`;
  default: return undefined;
  }
}
