import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {parse} from 'postcss';
import {globalConfig} from '../getLocalVue';
import CardExpansion from '@/client/components/card/CardExpansion.vue';
import {EXPANSIONS} from '@/common/cards/GameModule';

describe('CardExpansion', () => {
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
    const less: {render: (text: string, options: {filename: string}) => Promise<{css: string}>} = createRequire(resolve('package.json'))('less');
    const {css} = await less.render('@import (reference) "mixins.less"; @import "cards.less";', {filename: resolve('src/styles/common.less')});
    const badges = new Set<string>();
    parse(css).walkRules((rule) => {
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
});
