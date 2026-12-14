import {expect} from 'chai';
import {boardMaxHeight} from '@/client/wrybit/mobile/mobileFit';

describe('mobile board height', () => {
  it('reserves at least half the screen for Mars even on short landscape phones', () => {
    for (const [width, height] of [[899, 430], [932, 430], [900, 320]]) {
      expect(boardMaxHeight(width, height)).to.be.at.least(height / 2);
    }
  });
});
