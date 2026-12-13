import {CustomCardDefinition} from '../common/cards/CustomCardDefinition';
import {ICard} from './cards/ICard';
import {IProjectCard} from './cards/IProjectCard';
import {CardManifest, ModuleManifest} from './cards/ModuleManifest';
import {CardName} from '../common/cards/CardName';
import {ICorporationCard} from './cards/corporation/ICorporationCard';
import {IPreludeCard} from './cards/prelude/IPreludeCard';
import {ICeoCard} from './cards/ceos/ICeoCard';
import {ALL_MODULE_MANIFESTS} from './cards/AllManifests';
import {resolveCardName} from '../common/cards/CardRenames';
import {DataDrivenCard} from './cards/DataDrivenCard';
import {getCustomCardDefinition} from './cards/CustomCardRegistry';
import {getAssembledCardDefinition} from './assembler/AssembledCardRegistry';
import {newAssembledCard} from './assembler/AssembledCard';

function _createCard<T extends ICard>(cardName: CardName, cardManifestNames: Array<keyof ModuleManifest>): T | undefined {
  const standardizedCardName = resolveCardName(cardName);

  for (const moduleManifest of ALL_MODULE_MANIFESTS) {
    for (const manifestName of cardManifestNames) {
      const cardManifest = <CardManifest<T>> moduleManifest[manifestName];
      const factory = cardManifest[standardizedCardName];
      if (factory !== undefined) {
        return new factory.Factory();
      }
    }
  }

  // Custom cards (Card Maker submissions) are always project-card-shaped -- not a compiled
  // manifest entry, so they're never found by the scan above. This one fallback covers both
  // initial deck-building (includedCards-style force-adds) AND reconstructing a player's hand
  // when a saved game reloads (persisted as CardName strings) -- the load-bearing case, since
  // that happens on every move.
  if (cardManifestNames.includes('projectCards')) {
    const def = getCustomCardDefinition(standardizedCardName);
    if (def !== undefined) {
      return <T> <unknown> new DataDrivenCard(def);
    }
    // Assembler: cards generated during a game, registered by that game (see AssembledCardRegistry).
    const assembled = getAssembledCardDefinition(standardizedCardName);
    if (assembled !== undefined) {
      return <T> <unknown> newAssembledCard(assembled);
    }
  }
  return undefined;
}

export function newCard(cardName: CardName): ICard {
  const card = _createCard(cardName, ['corporationCards', 'projectCards', 'preludeCards', 'ceoCards']);
  if (card === undefined) {
    throw new Error(`Card [${cardName}] not found`);
  }
  return card;
}

export function newCorporationCard(cardName: CardName): ICorporationCard | undefined {
  return _createCard(cardName, ['corporationCards']);
}

// Function to return a card object by its name
// NOTE(kberg): This replaces a larger function which searched for both Prelude cards amidst project cards
// TODO(kberg+dl): Find the use cases where this is used to find Prelude+CEO cards and filter them out to
//              another function, perhaps?
export function newProjectCard(cardName: CardName): IProjectCard | undefined {
  return _createCard(cardName, ['projectCards', 'preludeCards', 'ceoCards']);
}

export function newPrelude(cardName: CardName): IPreludeCard | undefined {
  return _createCard(cardName, ['preludeCards']);
}

export function newCeo(cardName: CardName): ICeoCard | undefined {
  return _createCard(cardName, ['ceoCards']);
}

function cfj<T extends ICard>(cards: ReadonlyArray<CardName>, resolver: (c: CardName) => T | undefined): Array<T> {
  if (cards === undefined) {
    console.warn('parameter of array of cards is undefined when calling cardsFromJSON');
    return [];
  }
  const result: Array<T> = [];
  cards.forEach((element: CardName) => {
    const card = resolver(element);
    if (card !== undefined) {
      result.push(card);
    } else {
      console.warn(`card ${element} not found while loading game.`);
    }
  });
  return result;
}

export function cardsFromJSON(cards: ReadonlyArray<CardName>): Array<IProjectCard> {
  return cfj(cards, newProjectCard);
}

export function corporationCardsFromJSON(cards: ReadonlyArray<CardName>): Array<ICorporationCard> {
  return cfj(cards, newCorporationCard);
}

export function ceosFromJSON(cards: ReadonlyArray<CardName>): Array<ICeoCard> {
  return cfj(cards, newCeo);
}

export function preludesFromJSON(cards: ReadonlyArray<CardName>): Array<IPreludeCard> {
  return cfj(cards, newPrelude);
}


export function newCustomCard(definition: CustomCardDefinition): DataDrivenCard {
  return new DataDrivenCard(definition);
}
