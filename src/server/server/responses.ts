import {escape} from 'html-escaper';
import {Context} from '../routes/IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {statusCode} from '../../common/http/statusCode';
import {isProduction} from '../utils/server';
import {AppError} from './AppError';
import {AppErrorResponse} from '@/common/app/AppErrorId';
import {reportRouteError} from './routeErrorReporting';
import {asArray} from '@/common/utils/utils';
import {LoginRequiredResponse} from '@/common/app/LoginRequiredResponse';
import {SpectatorId} from '@/common/Types';
import {CookieName} from '@/server/server/auth/CookieName';

export function badRequest(req: Request, res: Response, err?: string): void {
  console.warn('bad request', req.url);
  res.writeHead(statusCode.badRequest);
  res.write('Bad request');
  if (err) {
    res.write(': ');
    res.write(err);
  }
  res.end();
}

export function badInputRequest(_req: Request, res: Response, e: unknown) {
  res.writeHead(statusCode.badRequest, {
    'Content-Type': 'application/json',
  });
  const id = e instanceof AppError ? e.id : undefined;
  const message = e instanceof Error ? e.message : 'Invalid input';
  if (!(e instanceof Error)) {
    console.warn('bad input', e);
  }
  const response: AppErrorResponse = {id, message};
  res.write(JSON.stringify(response));
  res.end();
}

export function notFound(req: Request, res: Response, err?: string): void {
  if (!process.argv.includes('hide-not-found-warnings')) {
    console.warn('Not found', req.method, req.url);
  }
  res.writeHead(statusCode.notFound);
  res.write('Not found');
  if (err) {
    res.write(': ');
    res.write(err);
  }
  res.end();
}

/** Adds `cookie` as a `Set-Cookie` header, keeping any cookies already set on `res`. */
export function appendCookie(res: Response, cookie: string): void {
  const existing = res.getHeader?.('Set-Cookie');
  if (existing === undefined) {
    res.setHeader('Set-Cookie', cookie);
  } else {
    res.setHeader('Set-Cookie', asArray(existing).map(String).concat(cookie));
  }
}

type CookieOptions = number | {maxAge: number; sameSite?: 'Strict' | 'Lax'};

export function setCookie(res: Response, key: CookieName | string, value: string, options: CookieOptions): void {
  const maxAge = typeof options === 'number' ? options : options.maxAge;
  const sameSite = typeof options === 'number' ? 'Strict' : options.sameSite ?? 'Strict';
  appendCookie(res, `${key}=${value}; HttpOnly; Secure; SameSite=${sameSite}; Max-Age=${maxAge}; Path=/`);
}

export function clearCookie(res: Response, key: CookieName | string): void {
  appendCookie(res, `${key}=deleted; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
}

export function redirect(res: Response, destination: string) {
  res.writeHead(statusCode.found, {'Location': destination});
  res.end();
}

export function notModified(res: Response): void {
  res.writeHead(statusCode.notModified);
  res.end();
}

export function internalServerError(
  req: Request,
  res: Response,
  err: unknown): void {
  reportRouteError(err, req);
  console.warn('internal server error: ', req.url, err);
  res.writeHead(statusCode.internalServerError);
  res.write(internalServerErrorMessage(err));
  res.end();
}

function internalServerErrorMessage(err: unknown): string {
  if (isProduction() && process.env.EXPOSE_INTERNAL_ERRORS !== '1') {
    return 'Internal server error';
  }
  if (err instanceof Error) {
    return 'Internal server error: ' + escape(err.message);
  }
  if (typeof(err) === 'string') {
    return 'Internal server error: ' + escape(err);
  }
  return 'Internal server error: unknown error';
}

/** Refuses a request from a caller who isn't logged in, and might be allowed once they are. */
export function unauthorized(req: Request, res: Response): void {
  console.warn('Unauthorized', req.method, req.url);
  res.writeHead(statusCode.unauthorized);
  res.write('Unauthorized');
  res.end();
}

export function forbidden(req: Request, res: Response, err?: string): void {
  console.warn('Forbidden', req.method, req.url);
  res.writeHead(statusCode.forbidden);
  res.write('forbidden');
  if (err) {
    res.write(': ');
    res.write(err);
  }
  res.end();
}

export function notAuthorized(req: Request, res: Response): void {
  console.warn('Not authorized', req.method, req.url);
  res.writeHead(statusCode.forbidden);
  res.write('forbidden');
  res.end();
}

/** Refuses a player page in a game that requires login, naming the spectator page to show instead. */
export function loginRequired(req: Request, res: Response, spectatorId: SpectatorId): void {
  console.warn('Login required', req.method, req.url);
  res.writeHead(statusCode.forbidden, {'Content-Type': 'application/json'});
  const response: LoginRequiredResponse = {spectatorId};
  res.write(JSON.stringify(response));
  res.end();
}

export function unprocessableEntity(req: Request, res: Response, msg: string = 'Unprocessable Entity'): void {
  console.warn(msg, req.method, req.url);
  res.writeHead(statusCode.unprocessableEntity);
  res.write(msg);
  res.end();
}

export function downgradeRedirect(_req: Request, res: Response, ctx: Context): void {
  const url = new URL(ctx.url); // defensive copy
  url.searchParams.set('serverId', ctx.ids.statsId);
  res.writeHead(statusCode.movedPermanently, {Location: url.pathname + url.search});
  res.end();
}

/**
 * Writes JSON. Custom routes pass the request `Context` as the second argument (the legacy
 * signature); upstream routes pass the JSON payload there. Both are accepted so merged routes
 * and their clients keep one response contract.
 */
export function writeJson(res: Response, json: object, space?: string | number): void;
export function writeJson(res: Response, ctx: Context, json: object, space?: string | number): void;
export function writeJson(
  res: Response,
  jsonOrCtx: object,
  jsonOrSpace?: object | string | number,
  space?: string | number,
): void {
  const hasContext = typeof jsonOrCtx === 'object' && jsonOrCtx !== null &&
    'url' in jsonOrCtx && 'urlParams' in jsonOrCtx;
  const json = hasContext ? jsonOrSpace as object : jsonOrCtx;
  const indent = hasContext ? space : jsonOrSpace as string | number | undefined;
  res.setHeader('Content-Type', 'application/json');
  const s = JSON.stringify(json, undefined, indent);
  res.setHeader('Content-Length', Buffer.byteLength(s));
  res.end(s);
}

export function contentTooLarge(req: Request, res: Response) {
  console.warn('Content too large for', req.method, req.url);
  res.writeHead(statusCode.contentTooLarge);
  res.write('Content too large');
  res.end();
}

export function quotaExceeded(req: Request, res: Response) {
  console.warn('Quota exceeded for', req.method, req.url);
  res.writeHead(statusCode.tooManyRequests);
  res.write('Quota exceeded');
  res.end();
}

export function serviceUnavailable(res: Response): void {
  res.writeHead(statusCode.serviceUnavailable);
  res.write('Maintenance in progress');
  res.end();
}
