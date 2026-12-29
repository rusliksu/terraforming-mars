import {expect} from 'chai';
import {fitText} from '@/client/utils/textFit';

describe('fitText', () => {
  it('fits a wrapped Assembler name independently of an identical single-line title', () => {
    const style = document.createElement('style');
    style.textContent = '.test-assembled-title { font-size: 15px; }';
    const card = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'test-assembled-title';
    title.textContent = 'Разрушенная биржа облаков';
    Object.defineProperties(title, {
      clientWidth: {value: 240},
      clientHeight: {value: 27},
      scrollHeight: {get: () => card.classList.contains('card-assembled-localized') && title.style.fontSize !== '13px' ? 30 : 27},
    });
    document.head.appendChild(style);
    card.appendChild(title);
    document.body.appendChild(card);
    try {
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('15px');
      card.classList.add('card-assembled-localized');
      fitText(title, 'card-title');
      expect(title.style.fontSize).eq('13px');
    } finally {
      card.remove();
      style.remove();
    }
  });

  it('does not cache the default size of a card mounted in a hidden tab', () => {
    const style = document.createElement('style');
    style.textContent = '.hidden-title { font-size: 16px; }';
    const title = document.createElement('div');
    title.className = 'hidden-title';
    title.textContent = 'A title first rendered off screen';
    let width = 0;
    Object.defineProperties(title, {
      clientWidth: {get: () => width},
      scrollWidth: {get: () => width === 0 || title.style.fontSize === '10px' ? width : 258},
    });
    document.head.appendChild(style);
    document.body.appendChild(title);
    try {
      fitText(title, 'card-title');
      width = 240;
      fitText(title, 'card-title');
      expect(title.style.fontSize).eq('10px');
    } finally {
      title.remove();
      style.remove();
    }
  });

  it('refits when the Cyrillic subset fails even if the browser reports the font available', () => {
    const cyrillic = {family: 'Ubuntu', status: 'loaded'};
    const faces = [cyrillic, {family: 'Ubuntu', status: 'loaded'}];
    const fonts = Object.getOwnPropertyDescriptor(document, 'fonts');
    Object.defineProperty(document, 'fonts', {configurable: true, value: Object.assign(faces, {check: () => true})});
    const style = document.createElement('style');
    style.textContent = '.test-card-title { font-size: 11px; }';
    const title = document.createElement('div');
    title.className = 'test-card-title';
    title.textContent = 'Карточка с длинным названием';
    Object.defineProperties(title, {
      clientWidth: {value: 240},
      scrollWidth: {get: () => cyrillic.status === 'loaded' || title.style.fontSize === '10px' ? 240 : 258},
    });
    document.head.appendChild(style);
    document.body.appendChild(title);
    try {
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('11px');
      cyrillic.status = 'error';
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('10px');
      cyrillic.status = 'loaded';
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('11px');
    } finally {
      title.remove();
      style.remove();
      if (fonts === undefined) {
        Reflect.deleteProperty(document, 'fonts');
      } else {
        Object.defineProperty(document, 'fonts', fonts);
      }
    }
  });
});
