import {expect} from 'chai';
import {actionForKeys, duplicateBindings, exportHotkeys, importHotkeys, keysOf, resetBindings, setBinding} from '@/client/hotkeys/hotkeyStore';

describe('hotkeyStore', () => {
  afterEach(() => {
    resetBindings();
  });

  it('finds the action of a key', () => {
    expect(actionForKeys(['KeyI'])).to.equal('rate-ai');
    expect(actionForKeys(['Backquote'])).to.equal('setup-menu');
    expect(actionForKeys(['Mod', 'Enter'])).to.equal('create-game');
  });

  it('keeps fixed keys fixed', () => {
    setBinding('confirm', ['KeyX']);
    expect(keysOf('confirm')).to.deep.equal(['Enter']);
  });

  it('reports keys assigned twice', () => {
    expect(duplicateBindings().size).to.equal(0);
    setBinding('rate-ai', ['Slash']);
    expect(Array.from(duplicateBindings()).sort()).to.deep.equal(['log-search', 'rate-ai']);
  });

  it('binds single keys by position and combinations by character', () => {
    expect(keysOf('log-search')).to.deep.equal(['Slash']);
    expect(keysOf('setup-menu')).to.deep.equal(['Backquote']);
    expect(keysOf('undo')).to.deep.equal(['Mod', 'Z']);
  });

  it('exports and imports the bindings', () => {
    setBinding('rate-ai', ['Semicolon']);
    const text = exportHotkeys();
    resetBindings();
    expect(importHotkeys(text)).to.be.greaterThan(0);
    expect(keysOf('rate-ai')).to.deep.equal(['Semicolon']);
    expect(() => importHotkeys('{}')).to.throw();
  });
});
