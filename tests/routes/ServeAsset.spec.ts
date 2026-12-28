import path from 'path';
import {expect} from 'chai';
import fs from 'fs';
import {FileAPI, ServeAsset} from '../../src/server/routes/ServeAsset';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {statusCode} from '../../src/common/http/statusCode';

class FileApiMock extends FileAPI {
  public constructor() {
    super();
  }
  public override readFile(path: string): Promise<Buffer> {
    return Promise.resolve(Buffer.from('data: ' + path));
  }
  public override existsSync(_path: string): boolean {
    return true;
  }
}

describe('ServeAsset', () => {
  let instance: ServeAsset;
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;
  let fileApi: FileApiMock;

  const storedNodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    instance = new ServeAsset(undefined, false);
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
    fileApi = new FileApiMock();
  });
  afterEach(() => {
    process.env.NODE_ENV = storedNodeEnv;
  });

  it('bad filename', async () => {
    scaffolding.url = 'goo.goo.gaa.gaa';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.statusCode).eq(statusCode.notFound);
    expect(res.content).eq('Not found');
  });

  it('index.html', async () => {
    scaffolding.url = '/build/index.html';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.content.startsWith('<!DOCTYPE html>'));
  });

  it('sw.js', async () => {
    instance = new ServeAsset(undefined, false, fileApi);
    scaffolding.url = '/sw.js';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.content).eq('data: build/sw.js');
  });

  it('chunk js file', async () => {
    instance = new ServeAsset(undefined, false, fileApi);
    scaffolding.url = '/chunks/player-home.js';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.content).eq('data: ' + path.resolve('build/chunks/player-home.js'));
  });

  it('chunk js.map file', async () => {
    instance = new ServeAsset(undefined, false, fileApi);
    scaffolding.url = '/chunks/player-home.js.map';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.content).eq('data: ' + path.resolve('build/chunks/player-home.js.map'));
  });

  for (const {file, expected} of [
    {file: 'milky-way-landscape-2560.avif', expected: 'image/avif'},
    {file: 'milky-way-portrait-540.webp', expected: 'image/webp'},
  ]) {
    it(`serves the Wrybit background ${file}`, async () => {
      scaffolding.url = `/assets/wrybit/shell/${file}`;
      await scaffolding.get(instance, res);
      expect(res.statusCode).eq(statusCode.ok);
      expect(res.getHeader('Content-Type')).eq(expected);
      expect(Number(res.getHeader('Content-Length'))).eq(fs.statSync(`assets/wrybit/shell/${file}`).size);
    });
  }

  it('rejects a folder next to assets whose name starts the same', async () => {
    instance = new ServeAsset(undefined, false, fileApi);
    scaffolding.url = '/assets-other/secret.json';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.statusCode).eq(statusCode.notFound);
  });

  it('rejects path traversal in chunks', async () => {
    instance = new ServeAsset(undefined, false, fileApi);
    scaffolding.url = '/chunks/../main.js';
    scaffolding.req.headers['accept-encoding'] = '';
    await scaffolding.get(instance, res);
    expect(res.statusCode).eq(statusCode.notFound);
  });

  it('serves all scripts and stylesheets referenced in index.html', async () => {
    const html = fs.readFileSync('build/index.html', 'utf8');
    const references = [
      ...[...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => ({url: m[1], contentType: 'text/javascript'})),
      ...[...html.matchAll(/<link(?=[^>]*\brel="stylesheet")[^>]*\bhref="([^"]+)"/g)]
        .map((m) => ({url: m[1], contentType: 'text/css'})),
    ];
    expect(references).to.not.be.empty;
    for (const ref of references) {
      const perRes = new MockResponse();
      const perScaffolding = new RouteTestScaffolding();
      instance = new ServeAsset(undefined, false, fileApi);
      perScaffolding.url = ref.url;
      perScaffolding.req.headers['accept-encoding'] = '';
      await perScaffolding.get(instance, perRes);
      expect(perRes.statusCode, `${ref.url} should return 200`).eq(statusCode.ok);
      expect(perRes.getHeader('Content-Type'), `${ref.url} content type`).eq(ref.contentType);
    }
  });

  it('serves the Ubuntu subsets referenced by the built stylesheet', async () => {
    const html = fs.readFileSync('build/index.html', 'utf8');
    const stylesheet = html.match(/href="(\/client-[^"]+\.css)"/)?.[1];
    if (!stylesheet) {
      throw new Error('Missing client stylesheet');
    }
    const css = fs.readFileSync(path.join('build', stylesheet), 'utf8');
    const fonts = [...css.matchAll(/url\(["']?(\/assets\/ubuntu-([a-z-]+)-400-normal-[\w-]+\.woff2)["']?\)/g)];
    expect(fonts.map((match) => match[2])).to.have.members(['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'greek-ext']);
    for (const [, url] of fonts) {
      scaffolding.url = url;
      const response = new MockResponse();
      await scaffolding.get(instance, response);
      expect(response.statusCode, url).eq(statusCode.ok);
      expect(response.getHeader('Content-Type'), url).eq('font/woff2');
      expect(response.content.slice(0, 4), url).eq('wOF2');
    }
  });

  it('serves the Ubuntu licence', async () => {
    scaffolding.url = '/assets/ubuntu-font-licence.txt';
    await scaffolding.get(instance, res);
    expect(res.statusCode).eq(statusCode.ok);
    expect(res.getHeader('Content-Type')).eq('text/plain; charset=utf-8');
    expect(res.content).to.contain('UBUNTU FONT LICENCE Version 1.0');
  });
});
