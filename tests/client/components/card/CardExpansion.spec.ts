import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {parse} from 'postcss';
import {globalConfig} from '../getLocalVue';
import CardExpansion from '@/client/components/card/CardExpansion.vue';
import {EXPANSIONS} from '@/common/cards/GameModule';

describe('CardExpansion', () => {
  async function cardStyles() {
    const less: {render: (text: string, options: {filename: string}) => Promise<{css: string}>} = createRequire(resolve('package.json'))('less');
    const {css} = await less.render('@import (reference) "mixins.less"; @import "cards.less";', {filename: resolve('src/styles/common.less')});
    return parse(css);
  }

  it('leaves the base game unmarked', () => {
    const wrapper = shallowMount(CardExpansion, {
      ...globalConfig,
      props: {
        expansion: 'base',
        isCorporation: false,
        isResourceCard: false,
        compatibility: [],
      },
    });
    expect(wrapper.get('.project-icon').classes()).to.deep.eq(['project-icon']);
  });

  it('uses the printed expansion first and lists other requirements once', () => {
    const wrapper = shallowMount(CardExpansion, {
      ...globalConfig,
      props: {
        expansion: 'solaris',
        isCorporation: false,
        isResourceCard: true,
        compatibility: ['turmoil', 'solaris', 'moreParties'],
      },
    });
    expect(wrapper.classes()).to.include('resource-card-icon-expansion-container');
    expect(wrapper.findAll('.project-icon').map((icon) => icon.classes()[1])).to.deep.eq([
      'solaris-icon', 'turmoil-icon', 'moreParties-icon',
    ]);
  });

  it('renders a visible badge style for every expansion in the game', async () => {
    const styles = await cardStyles();
    const badges = new Set<string>();
    styles.walkRules((rule) => {
      rule.walkDecls('content', (decl) => {
        if (decl.value !== 'none' && decl.value !== 'normal') {
          rule.selectors.forEach((selector) => badges.add(selector));
        }
      });
    });

    const wrapper = shallowMount(CardExpansion, {
      ...globalConfig,
      props: {
        expansion: 'base',
        isCorporation: false,
        isResourceCard: false,
        compatibility: [...EXPANSIONS],
      },
    });
    const icons = wrapper.findAll('.project-icon').slice(1);
    expect(icons).to.have.length(EXPANSIONS.length);
    const missing = EXPANSIONS.filter((_, i) => !icons[i].classes().some((name) => badges.has('.' + name + ':after')));
    expect(missing).to.deep.eq([]);
  });

  it('uses the Galactic spiral for Solaris on cards and in setup, and keeps High Orbit distinct from Infrastructure', async () => {
    const styles = await cardStyles();
    const artwork = new Map<string, string>();
    styles.walkRules((rule) => {
      rule.walkDecls(/^(content|background-image)$/, (decl) => {
        if (decl.value !== 'none' && decl.value !== '""') {
          rule.selectors.forEach((selector) => artwork.set(selector.split(':')[0], decl.value));
        }
      });
    });

    for (const module of ['solaris', 'highOrbit']) {
      const badge = artwork.get('.' + module + '-icon');
      expect(badge, module).to.be.a('string');
      expect(badge, module).to.eq(artwork.get('.expansion-icon-' + module));
    }
    expect(artwork.get('.tag-galactic')).to.include('/tags/galactic.svg');
    expect(artwork.get('.solaris-icon')).to.eq(artwork.get('.tag-galactic'));
    expect(artwork.get('.tag-infrastructure')).to.include('/tags/infrastructure.svg');
    expect(artwork.get('.highOrbit-icon')).not.to.eq(artwork.get('.tag-infrastructure'));
  });
});
