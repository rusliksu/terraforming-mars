import {mount} from '@vue/test-utils';
import {globalConfig} from './getLocalVue';
import {expect} from 'chai';
import OrOptions from '@/client/components/OrOptions.vue';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import {InputResponse} from '@/common/inputs/InputResponse';
import PlayerInputFactory from '@/client/components/PlayerInputFactory.vue';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {PlayerInputModel, SelectCardModel} from '@/common/models/PlayerInputModel';
import {asComplete} from './utils/models';
import {fakePlayerViewModel, fakePublicPlayerModel} from './testHelpers';
import {CardName} from '@/common/cards/CardName';
import {Payment} from '@/common/inputs/Payment';

describe('OrOptions', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('saves the options ignoring hidden', async () => {
    let savedData: InputResponse | undefined;
    PreferencesManager.INSTANCE.set('learner_mode', false);
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        player: {
          id: 'foo',
        },
        players: [],
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [asComplete<SelectCardModel>({
            type: 'card',
            title: 'hide this',
            showOnlyInLearnerMode: true,
          }), {
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, {
            title: 'select b',
            type: 'option',
            buttonLabel: '',
          }],
        },
        onsave: function(data: InputResponse) {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    const buttons = component.findAllComponents({name: 'AppButton'});
    await buttons[0].trigger('click');
    expect(savedData).to.deep.eq({type: 'or', index: 1, response: {type: 'option'}});
  });
  it('playerFactorySaved returns correct original index when options are filtered', async () => {
    let savedData: InputResponse | undefined;
    PreferencesManager.INSTANCE.set('learner_mode', false);
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        player: {
          id: 'foo',
        },
        players: [],
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [asComplete<SelectCardModel>({
            type: 'card',
            title: 'hide this',
            showOnlyInLearnerMode: true,
          }), {
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, {
            type: 'option',
            title: 'select b',
            buttonLabel: '',
          }],
        },
        onsave: function(data: InputResponse) {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    // First option (card) is filtered out. Two displayed: select a (orig 1), select b (orig 2).
    const inputs = component.findAll('input');
    expect(inputs.length).to.eq(2);
    // Select the second displayed option (select b, original index 2)
    await inputs[1].setValue(true);
    const buttons = component.findAllComponents({name: 'AppButton'});
    await buttons[0].trigger('click');
    expect(savedData).to.deep.eq({type: 'or', index: 2, response: {type: 'option'}});
  });

  it('updates displayed options when learner mode changes', async () => {
    PreferencesManager.INSTANCE.set('learner_mode', false);
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [asComplete<SelectCardModel>({
            type: 'card',
            title: 'hide this',
            showOnlyInLearnerMode: true,
          }), {
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(component.findAll('input').length).to.eq(1);

    PreferencesManager.INSTANCE.set('learner_mode', true);
    await component.vm.$nextTick();
    expect(component.findAll('input').length).to.eq(2);
  });

  it('falls back to the first displayed option when the selected one is hidden', async () => {
    let savedData: InputResponse | undefined;
    PreferencesManager.INSTANCE.set('learner_mode', true);
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [{
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, asComplete<SelectCardModel>({
            type: 'card',
            title: 'hide this',
            showOnlyInLearnerMode: true,
            min: 1,
            max: 1,
          })],
        },
        onsave: function(data: InputResponse) {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    await component.findAll('input')[1].setValue(true);

    PreferencesManager.INSTANCE.set('learner_mode', false);
    await component.vm.$nextTick();
    const factories = component.findAllComponents({name: 'PlayerInputFactory'});
    expect(factories.length).to.eq(1);
    expect(factories[0].props('playerinput').title).to.eq('select a');

    const buttons = component.findAllComponents({name: 'AppButton'});
    await buttons[0].trigger('click');
    expect(savedData).to.deep.eq({type: 'or', index: 0, response: {type: 'option'}});
  });

  it('selecting different radio options shows correct sub-form', async () => {
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        player: {
          id: 'foo',
        },
        players: [],
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [{
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, {
            type: 'option',
            title: 'select b',
            buttonLabel: '',
          }],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    // First option is selected by default
    let factories = component.findAllComponents({name: 'PlayerInputFactory'});
    expect(factories.length).to.eq(1);
    expect(factories[0].props('playerinput').title).to.eq('select a');

    // Click second radio
    const inputs = component.findAll('input');
    await inputs[1].setValue(true);

    factories = component.findAllComponents({name: 'PlayerInputFactory'});
    expect(factories.length).to.eq(1);
    expect(factories[0].props('playerinput').title).to.eq('select b');
  });

  it('saving with non-first selected option returns correct index', async () => {
    let savedData: InputResponse | undefined;
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        player: {
          id: 'foo',
        },
        players: [],
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [{
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, {
            type: 'option',
            title: 'select b',
            buttonLabel: '',
          }, {
            type: 'option',
            title: 'select c',
            buttonLabel: '',
          }],
        },
        onsave: function(data: InputResponse) {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    // Select third option
    const inputs = component.findAll('input');
    await inputs[2].setValue(true);
    const buttons = component.findAllComponents({name: 'AppButton'});
    await buttons[0].trigger('click');
    expect(savedData).to.deep.eq({type: 'or', index: 2, response: {type: 'option'}});
  });

  it('clicks 2nd option', async () => {
    let savedData: InputResponse | undefined;
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        components: {
          'PlayerInputFactory': PlayerInputFactory,
        },
      },
      props: {
        player: {
          id: 'foo',
        },
        players: [],
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'foo',
          buttonLabel: '',
          options: [{
            type: 'option',
            title: 'select a',
            buttonLabel: '',
          }, {
            type: 'option',
            title: 'select b',
            buttonLabel: '',
          }],
        },
        onsave: function(data: InputResponse) {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    const inputs = component.findAll('input');
    await inputs[1].setValue(true);

    const buttons = component.findAllComponents({name: 'AppButton'});
    await buttons[0].trigger('click');
    expect(savedData).to.deep.eq({type: 'or', index: 1, response: {type: 'option'}});
  });

  it('keeps the turn step with the single Classic confirm button for project payment and Pass', async () => {
    const replies: Array<InputResponse> = [];
    const component = mount(OrOptions, {
      global: {...globalConfig.global, components: {PlayerInputFactory}},
      props: {
        playerView: fakePlayerViewModel({thisPlayer: fakePublicPlayerModel({megacredits: 20})}),
        playerinput: {
          type: 'or', title: 'Take your first action', buttonLabel: 'Take action',
          options: [
            asComplete<PlayerInputModel>({
              type: 'projectCard', title: 'Play a card', buttonLabel: 'Play card',
              cards: [{name: CardName.BIRDS, calculatedCost: 10}], paymentOptions: {},
            }),
            {type: 'option', title: 'Pass', buttonLabel: 'Pass'},
          ],
        },
        onsave: (response: InputResponse) => replies.push(response),
        showsave: true,
      },
    });
    await component.vm.$nextTick();
    const confirm = '[data-hotkey="confirm"]';
    expect(component.findAll(confirm)).has.length(1);
    expect(component.findAll('.action-step-chips')).has.length(1);
    expect(component.get('.payments-save .action-step-chip--now').text()).eq('1st action');
    expect(component.get('.payments-save .action-step-chip--next').text()).eq('2nd action');
    await component.get('.project-payment ' + confirm).trigger('click');
    expect(replies).deep.eq([{type: 'or', index: 0, response: {
      type: 'projectCard', card: CardName.BIRDS, payment: Payment.of({megacredits: 10}),
    }}]);
    await component.findAll('.form-radio input')[1].setValue(true);
    expect(component.find('.project-payment').exists()).is.false;
    expect(component.findAll(confirm)).has.length(1);
    await component.setProps({playerinput: {...component.props('playerinput'), title: {message: 'Take your next action', data: []}}});
    expect(component.findAll('.action-step-chips')).has.length(1);
    expect(component.get('.wf-action .action-step-chip--done').text()).eq('✓ 1st action');
    expect(component.get('.wf-action .action-step-chip--now').text()).eq('2nd action');
    await component.get(confirm).trigger('click');
    expect(replies[1]).deep.eq({type: 'or', index: 1, response: {type: 'option'}});
    await component.setProps({playerinput: {...component.props('playerinput'), title: 'Select milestone payment'}});
    expect(component.find('.action-step-chips').exists()).is.false;
  });

  it('leaves the save button to a multi-select but keeps single-card choices in the parent', () => {
    const vm = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {type: 'or', title: '', buttonLabel: '', options: [{type: 'option', title: 'a', buttonLabel: ''}]},
        onsave: () => {},
      },
    }).vm;
    expect(vm.showChildSaveButton(asComplete<PlayerInputModel>({type: 'card', min: 0, max: 5}))).to.be.true;
    expect(vm.showChildSaveButton(asComplete<PlayerInputModel>({type: 'card', min: 1, max: 1}))).to.be.false;
    expect(vm.showChildSaveButton(asComplete<PlayerInputModel>({type: 'option'}))).to.be.false;
  });

  it('visually separates the bot takeover action from ordinary actions', () => {
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'Take your action',
          buttonLabel: 'Take action',
          options: [
            {type: 'option', title: 'Pass', buttonLabel: 'Pass'},
            {type: 'option', title: 'Surrender and start bot', buttonLabel: 'Surrender', annotation: 'surrender-action'},
          ],
        },
        onsave: () => {},
        showsave: true,
      },
    });

    const takeoverOption = component.find('[data-input-annotation="surrender-action"]');
    expect(takeoverOption.exists()).is.true;
    expect(takeoverOption.classes()).contains('wf-option');
  });

  it('shows one turn step and the card count when a multi-select owns the button', () => {
    const component = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'Take your next action',
          buttonLabel: '',
          options: [{
            type: 'card',
            title: 'Sell Patents',
            buttonLabel: 'Sell',
            cards: [],
            min: 0,
            max: 5,
            showOnlyInLearnerMode: false,
            selectBlueCardAction: false,
            showOwner: false,
            showSelectAll: false,
          }],
        },
        onsave: () => {},
        showsave: true,
      },
    });
    expect(component.findComponent({name: 'AppButton'}).text()).to.eq('Sell 0');
    expect(component.findAll('.action-step-chips')).has.length(1);
    expect(component.get('.wf-option .action-step-chip--now').text()).eq('2nd action');
  });

  it('allows quick greenery placement from the main action prompt', async () => {
    let savedData: InputResponse | undefined;
    const board = document.createElement('div');
    board.id = 'main_board';
    const space = document.createElement('div');
    space.className = 'board-space-selectable';
    space.setAttribute('data_space_id', '01');
    board.appendChild(space);
    document.body.appendChild(board);

    const component = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'Take your first action',
          buttonLabel: 'Take action',
          options: [{
            type: 'option',
            title: 'Do something else',
            buttonLabel: 'Save',
          }, {
            type: 'space',
            title: {message: 'Convert ${0} plants into greenery', data: []},
            buttonLabel: 'Save',
            spaces: ['01', '02'],
          }],
        },
        onsave: (data: InputResponse) => {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    await component.vm.$nextTick();

    expect(space.classList.contains('board-space--available')).is.true;
    space.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));

    expect(savedData).deep.eq({
      type: 'or',
      index: 1,
      response: {type: 'space', spaceId: '01'},
    });
  });

  it('keeps selectable spaces highlighted when convert plants is selected manually', async () => {
    const board = document.createElement('div');
    board.id = 'main_board';
    const space = document.createElement('div');
    space.className = 'board-space-selectable';
    space.setAttribute('data_space_id', '01');
    board.appendChild(space);
    document.body.appendChild(board);

    const component = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'Take your first action',
          buttonLabel: 'Take action',
          options: [{
            type: 'option',
            title: 'Do something else',
            buttonLabel: 'Save',
          }, {
            type: 'space',
            title: {message: 'Convert ${0} plants into greenery', data: []},
            buttonLabel: 'Save',
            spaces: ['01'],
          }],
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    await component.vm.$nextTick();

    const inputs = component.findAll('input');
    await inputs[1].setValue(true);
    await component.vm.$nextTick();

    expect(space.classList.contains('board-space--available')).is.true;
  });

  it('does not allow quick greenery placement outside the main action prompt', async () => {
    let savedData: InputResponse | undefined;
    const board = document.createElement('div');
    board.id = 'main_board';
    const space = document.createElement('div');
    space.className = 'board-space-selectable';
    space.setAttribute('data_space_id', '01');
    board.appendChild(space);
    document.body.appendChild(board);

    const component = mount(OrOptions, {
      ...globalConfig,
      global: {...globalConfig.global, components: {'PlayerInputFactory': PlayerInputFactory}},
      props: {
        playerView: asComplete<PlayerViewModel>({}),
        playerinput: {
          type: 'or',
          title: 'Select milestone payment',
          buttonLabel: 'Pay',
          options: [{
            type: 'option',
            title: 'Pay 8 M€',
            buttonLabel: 'Pay',
          }, {
            type: 'space',
            title: {message: 'Convert ${0} plants into greenery', data: []},
            buttonLabel: 'Save',
            spaces: ['01'],
          }],
        },
        onsave: (data: InputResponse) => {
          savedData = data;
        },
        showsave: true,
        showtitle: true,
      },
    });
    await component.vm.$nextTick();

    expect(space.classList.contains('board-space--available')).is.false;
    space.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));

    expect(savedData).is.undefined;
  });
});
