import {expect} from 'chai';
import {fitText} from '@/client/utils/textFit';

describe('fitText', () => {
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

  it('keeps card title sizes separate when Ubuntu fails and then loads again', () => {
    let loaded = true;
    const fonts = Object.getOwnPropertyDescriptor(document, 'fonts');
    Object.defineProperty(document, 'fonts', {configurable: true, value: {check: () => loaded}});
    const style = document.createElement('style');
    style.textContent = '.test-card-title { font-size: 11px; }';
    const title = document.createElement('div');
    title.className = 'test-card-title';
    title.textContent = 'A wide translated title';
    Object.defineProperties(title, {
      clientWidth: {value: 240},
      scrollWidth: {get: () => loaded || title.style.fontSize === '10px' ? 240 : 258},
    });
    document.head.appendChild(style);
    document.body.appendChild(title);
    try {
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('11px');
      loaded = false;
      fitText(title, 'card-title');
      expect(getComputedStyle(title).fontSize).eq('10px');
      loaded = true;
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
