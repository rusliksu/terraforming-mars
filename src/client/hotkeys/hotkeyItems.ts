// Selectable items (cards, option tiles, players, colonies …) of the active group are labels with an enabled
// radio button or check box, in reading order. The arrow keys move a visible cursor between them and Enter/Space
// activates the highlighted item.
const GROUP_SELECTOR = '[data-hotkey-group]';
const ITEM_SELECTOR = 'label';
export const ITEM_NAV_CLASS = 'hotkey-item-nav';

export function isVisible(element: Element): boolean {
  return element instanceof HTMLElement && element.getClientRects().length > 0 &&
    window.getComputedStyle(element).visibility !== 'hidden';
}

function containsCandidate(element: Element, candidates: ReadonlyArray<Element>): boolean {
  return candidates.some((other) => other !== element && element.contains(other));
}

export function activeHotkeyGroup(scope: Document | Element = document): Element | undefined {
  const groups = Array.from(scope.querySelectorAll(GROUP_SELECTOR)).filter(isVisible);
  const marked = groups.find((group) => group.getAttribute('data-hotkey-group-active') === 'true');
  if (marked !== undefined) {
    return marked;
  }
  // Without a marked group: the innermost one (a nested input's own group wins over the box around it)
  return groups.find((group) => !containsCandidate(group, groups)) ?? groups[0];
}

function selectableInput(label: Element): HTMLInputElement | undefined {
  const input = label.querySelector('input[type="radio"], input[type="checkbox"]');
  if (!(input instanceof HTMLInputElement) || input.disabled) {
    return undefined;
  }
  // Inputs of a nested label belong to that label
  return input.closest('label') === label ? input : undefined;
}

export function hotkeyItems(group: Element | undefined): Array<HTMLElement> {
  if (group === undefined) {
    return [];
  }
  return Array.from(group.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
    .filter((label) => selectableInput(label) !== undefined && isVisible(label));
}

let navigationGroup: Element | undefined;
let navigationIndex = -1;

export function resetHotkeyNavigation(): void {
  for (const item of Array.from(document.querySelectorAll(`.${ITEM_NAV_CLASS}`))) {
    item.classList.remove(ITEM_NAV_CLASS);
  }
  navigationGroup = undefined;
  navigationIndex = -1;
}

/** Move the visible focus between selectable items. Returns false when there is nothing to navigate. */
export function moveHotkeyNavigation(direction: 1 | -1): boolean {
  const group = activeHotkeyGroup();
  const items = hotkeyItems(group);
  if (group === undefined || items.length < 2) {
    resetHotkeyNavigation();
    return false;
  }
  if (navigationGroup !== group) {
    resetHotkeyNavigation();
    navigationGroup = group;
    const selected = items.findIndex((item) => item.querySelector('input:checked') !== null);
    navigationIndex = selected;
  }
  if (navigationIndex < 0 || navigationIndex >= items.length) {
    navigationIndex = direction > 0 ? -1 : 0;
  }
  navigationIndex = (navigationIndex + direction + items.length) % items.length;
  for (const item of Array.from(document.querySelectorAll(`.${ITEM_NAV_CLASS}`))) {
    item.classList.remove(ITEM_NAV_CLASS);
  }
  const item = items[navigationIndex];
  item.classList.add(ITEM_NAV_CLASS);
  if (typeof item.scrollIntoView === 'function') {
    item.scrollIntoView({block: 'center', inline: 'center', behavior: 'smooth'});
  }
  return true;
}

/** Confirm the highlighted item (toggle a checkbox, choose a radio), then leave navigation mode. */
export function confirmHotkeyNavigation(): boolean {
  const group = activeHotkeyGroup();
  const items = hotkeyItems(group);
  if (navigationGroup === undefined || navigationGroup !== group || navigationIndex < 0 || navigationIndex >= items.length) {
    resetHotkeyNavigation();
    return false;
  }
  items[navigationIndex].click();
  resetHotkeyNavigation();
  return true;
}
