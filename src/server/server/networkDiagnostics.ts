import {paths} from '@/common/app/paths';
import {FAILURE_HEADER, isTraceId, parseFailures, TRACE_HEADER} from '@/common/http/NetworkFailure';
import type {Request} from '../Request';
import type {Response} from '../Response';

const routes = new Set<string>([
  paths.API_PLAYER, paths.API_SPECTATOR, paths.API_WAITING_FOR, paths.RESET,
  paths.PLAYER_INPUT, paths.PLAYER_INPUT_V2, paths.PLAYER_BOOTSTRAP_V2,
]);

/** Reports are untrusted observations from the tab, possibly from an earlier game. */
export function receiveNetworkFailures(path: string, req: Request, res: Response): void {
  const value = req.headers[FAILURE_HEADER];
  if (!value || !routes.has(path)) {
    return;
  }
  const failures = parseFailures(value);
  if (failures.length > 0) {
    console.warn('client_network_failures', JSON.stringify(failures));
    res.setHeader(FAILURE_HEADER, 'ok');
  }
}

export function inputTraceId(req: Request): string | undefined {
  const id = req.headers[TRACE_HEADER];
  return isTraceId(id) ? id : undefined;
}
