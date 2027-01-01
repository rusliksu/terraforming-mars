import {CardName} from '../../common/cards/CardName';
import {GameModule} from '../../common/cards/GameModule';
import {GlobalEventName} from '../../common/turmoil/globalEvents/GlobalEventName';
import {ICorporationCard} from './corporation/ICorporationCard';
import {CardFactorySpec} from './CardFactorySpec';
import {IProjectCard} from './IProjectCard';
import {ICard} from './ICard';
import {IStandardProjectCard} from './IStandardProjectCard';
import {IStandardActionCard} from './IStandardActionCard';
import {IPreludeCard} from './prelude/IPreludeCard';
import {ICeoCard} from './ceos/ICeoCard';
import {IGlobalEvent} from '../turmoil/globalEvents/IGlobalEvent';
import {objectKeys} from '@/common/utils/utils';

export type CardManifest<T extends ICard> = Partial<Record<CardName, CardFactorySpec<T>>>;
export type GlobalEventManifest = Partial<Record<GlobalEventName, CardFactorySpec<IGlobalEvent>>>;

export const CardManifest = {
  keys<T extends ICard>(manifest: CardManifest<T>): Array<CardName> {
    return objectKeys(manifest);
  },
  values<T extends ICard>(manifest: CardManifest<T>): Array<CardFactorySpec<T>> {
    return Object.values(manifest) as Array<CardFactorySpec<T>>;
  },
  entries<T extends ICard>(manifest: CardManifest<T>): Array<[CardName, CardFactorySpec<T>]> {
    return CardManifest.keys(manifest).map((key) => {
      const value = manifest[key];
      if (value === undefined) {
        throw new Error(`Manifest has key ${key} but no entry.`);
      }
      return [key, value];
    });
  },
} as const;

export const GlobalEventManifest = {
  keys(manifest: GlobalEventManifest): Array<GlobalEventName> {
    return objectKeys(manifest);
  },
  values(manifest: GlobalEventManifest): Array<CardFactorySpec<IGlobalEvent>> {
    return Object.values(manifest) as Array<CardFactorySpec<IGlobalEvent>>;
  },
  entries(manifest: GlobalEventManifest): Array<[GlobalEventName, CardFactorySpec<IGlobalEvent>]> {
    return GlobalEventManifest.keys(manifest).map((key) => {
      const value = manifest[key];
      if (value === undefined) {
        throw new Error(`Manifest has key ${key} but no entry.`);
      }
      return [key, value];
    });
  },
} as const;

/**
 * A module's cards, events and explicit card replacements.
 *
 * To change an existing card, register a separate variant and list the original in
 * `cardsToRemove` or `conditionalCardsToRemove`. Append the module's suffix to the
 * original name (`:bm` for Better Mars) and give the variant a card number in the module's own
 * prefix block (`BM` for Better Mars): official numbers and the `X` range that promo and the
 * other modules already fill are both taken.
 * List every affected card by its original name in the module description.
 */
export class ModuleManifest {
  module: GameModule;
  projectCards : CardManifest<IProjectCard>;
  cardsToRemove: ReadonlySet<CardName>;
  /**
   * Like `cardsToRemove`, but for a base card whose replacement is itself only
   * available in certain configurations (e.g. a BetterMars tag-swap that also needs the
   * Moon expansion, on top of BetterMars itself). The base card (map key) is only
   * actually removed once its replacement (map value) makes it through the replacement's
   * own compatibility check for this game - so a replacement that didn't pass
   * compatibility leaves the original base card in the pool instead of leaving neither.
   */
  conditionalCardsToRemove: ReadonlyMap<CardName, CardName>;
  corporationCards : CardManifest<ICorporationCard>;
  preludeCards : CardManifest<IPreludeCard>;
  ceoCards: CardManifest<ICeoCard>;
  standardProjects : CardManifest<IStandardProjectCard>;
  standardActions : CardManifest<IStandardActionCard>;
  globalEvents: GlobalEventManifest;
  constructor(arg: {
    module: GameModule,
    projectCards?: CardManifest<IProjectCard>,
    cardsToRemove?: Array<CardName>,
    conditionalCardsToRemove?: ReadonlyMap<CardName, CardName>,
    corporationCards?: CardManifest<ICorporationCard>,
    ceoCards?: CardManifest<ICeoCard>,
    preludeCards?: CardManifest<IPreludeCard>,
    standardProjects?: CardManifest<IStandardProjectCard>,
    standardActions?: CardManifest<IStandardActionCard>,
    globalEvents?: GlobalEventManifest,
  }) {
    this.module = arg.module;
    this.projectCards = arg.projectCards || {};
    this.cardsToRemove = new Set(arg.cardsToRemove || []);
    this.conditionalCardsToRemove = arg.conditionalCardsToRemove ?? new Map();
    this.corporationCards = arg.corporationCards || {};
    this.preludeCards = arg.preludeCards || {};
    this.ceoCards = arg.ceoCards || {};
    this.standardProjects = arg.standardProjects || {};
    this.standardActions = arg.standardActions || {};
    this.globalEvents = arg.globalEvents || {};
  }
}
