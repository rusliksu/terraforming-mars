import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {vi} from 'vitest';
import {globalConfig} from '../getLocalVue';
import {getCardOrThrow} from '@/client/cards/ClientCardManifest';
import CardContent from '@/client/components/card/CardContent.vue';
import {CardName} from '@/common/cards/CardName';

describe('CardContent', () => {
  it('mounts without errors', () => {
    const wrapper = shallowMount(CardContent, {
      ...globalConfig,
      props: {
        metadata: {
          cardNumber: '001',
          renderData: undefined,
          description: undefined,
        },
        requirements: [],
        isCorporation: false,
        bottomPadding: '',
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('fits a wide icon row and resets it when space or the card changes', async () => {
    const observed = new Map<Element, () => void>();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private resize: () => void) {}
      observe(element: Element) {
        observed.set(element, this.resize);
      }
      disconnect() {
        observed.clear();
      }
    });
    try {
      const wrapper = mount(CardContent, {
        ...globalConfig,
        props: {metadata: getCardOrThrow(CardName.PHARMACY_UNION).metadata, isCorporation: true},
      });
      const row = wrapper.get<HTMLElement>('.card-rows > .card-row').element;
      const box = row.parentElement!;
      let available = 200;
      Object.defineProperty(row, 'offsetWidth', {value: 250});
      Object.defineProperty(box, 'clientWidth', {get: () => available});
      observed.get(row)!();
      expect(row.style.transform).eq('scale(0.8)');
      expect(observed.has(wrapper.get('.card-effect-box-row').element)).is.true;

      available = 260;
      observed.get(box)!();
      expect(row.style.transform).eq('');

      available = 200;
      observed.get(box)!();
      expect(row.style.transform).eq('scale(0.8)');
      await wrapper.setProps({metadata: getCardOrThrow(CardName.HELION).metadata});
      expect(row.style.transform).eq('');
      expect(observed.has(row)).is.false;
      wrapper.unmount();
      expect(observed.size).eq(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
