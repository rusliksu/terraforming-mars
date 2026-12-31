import {mount} from '@vue/test-utils';
import {h} from 'vue';
import {expect} from 'chai';
import EpicBoardLauncher from '@/client/components/epic/EpicBoardLauncher.vue';
import {EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {fakeGameModel} from './testHelpers';
import {globalConfig} from './getLocalVue';

describe('EpicBoardLauncher', () => {
  it('only mounts the table while the overview is open', async () => {
    const game = fakeGameModel({generation: 3, gameOptions: {globalParameters: EPIC_OVAL_PARAMETERS}});
    const wrapper = mount(EpicBoardLauncher, {
      props: {game},
      global: {
        ...globalConfig.global,
        stubs: {
          EpicTable: (props: {game: typeof game}) => h('div', {'data-test': 'epic-table-stub'}, String(props.game.generation)),
        },
      },
    });
    const dialog = document.querySelector<HTMLDialogElement>('[data-test="epic-table-dialog"]')!;
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };

    expect(dialog.open).to.be.false;
    expect(dialog.querySelector('[data-test="epic-table-stub"]')).to.be.null;

    await wrapper.get('[data-test="epic-table-open"]').trigger('click');
    expect(dialog.open).to.be.true;
    expect(dialog.querySelector('.epic-table-rule')?.textContent).to.include('×2');
    expect(dialog.querySelector('[data-test="epic-table-stub"]')?.textContent).to.equal('3');

    dialog.querySelector<HTMLButtonElement>('[data-test="epic-table-close"]')!.click();
    dialog.dispatchEvent(new window.Event('close'));
    await wrapper.vm.$nextTick();
    expect(dialog.open).to.be.false;
    expect(dialog.querySelector('[data-test="epic-table-stub"]')).to.be.null;
    wrapper.unmount();
  });
});
