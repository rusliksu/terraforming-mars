import {expect} from 'chai';
import {
  ITEM_NAV_CLASS,
  confirmHotkeyNavigation,
  moveHotkeyNavigation,
  resetHotkeyNavigation,
} from '@/client/hotkeys/hotkeyItems';

const originalRects = HTMLElement.prototype.getClientRects;

function groupWithItems(count: number): HTMLElement {
  const group = document.createElement('div');
  group.setAttribute('data-hotkey-group', '');
  for (let i = 0; i < count; i++) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    label.appendChild(input);
    group.appendChild(label);
  }
  document.body.appendChild(group);
  return group;
}

describe('hotkeyItems', () => {
  beforeEach(() => {
    HTMLElement.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
  });

  afterEach(() => {
    resetHotkeyNavigation();
    document.body.innerHTML = '';
    HTMLElement.prototype.getClientRects = originalRects;
  });

  it('moves a visible cursor with the arrows and activates it with Enter', () => {
    const group = groupWithItems(5);
    const labels = Array.from(group.querySelectorAll('label'));
    let clicks = 0;
    labels[1].addEventListener('click', () => clicks++);
    expect(moveHotkeyNavigation(1)).is.true;
    expect(labels[0].classList.contains(ITEM_NAV_CLASS)).is.true;
    expect(moveHotkeyNavigation(1)).is.true;
    expect(labels[0].classList.contains(ITEM_NAV_CLASS)).is.false;
    expect(labels[1].classList.contains(ITEM_NAV_CLASS)).is.true;
    expect(confirmHotkeyNavigation()).is.true;
    expect(clicks).to.be.greaterThan(0);
    expect(labels[1].classList.contains(ITEM_NAV_CLASS)).is.false;
  });
});
