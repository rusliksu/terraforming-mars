import '@/server/init';
require('console-stamp')(
  console,
  {format: ':date(yyyy-mm-dd HH:MM:ss Z)'},
);
import {markAsLiveServer} from '@/server/utils/server';
// Must run first.
markAsLiveServer();

import https from 'https';
import http from 'http';
import fs from 'fs';
import * as v8 from 'node:v8';
import {performance} from 'node:perf_hooks';
import raw_settings from '../genfiles/settings.json';
import prometheus from '@prometheus-io/client';
import * as responses from './server/responses';
import ansi from 'ansi-escape-sequences';

import {Database} from '@/server/database/Database';
import {serverId} from '@/server/utils/server-ids';
import {processRequest} from '@/server/server/requestProcessor';
import {timeAsync} from '@/server/utils/timer';
import {pruneStaleTurnNotices} from '@/server/TelegramBot';
import {GameLoader} from '@/server/database/GameLoader';
import {drain} from '@/server/server/gracefulShutdown';
import {globalInitialize} from '@/server/globalInitialize';
import {seedOfficialMapLibrary} from '@/server/database/seedOfficialMapLibrary';
import {refreshCustomCardRegistry} from '@/server/cards/CustomCardRegistry';
import {SessionManager} from '@/server/server/auth/SessionManager';
import {capture} from '@/server/server/SentryReporter';
import {registerUncaughtExceptionHandler} from '@/server/server/SentryProcessBoundary';

registerUncaughtExceptionHandler(capture);

function installShutdownHandlers(server: http.Server | https.Server): void {
  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`Received ${signal}, draining connections`);
    try {
      await drain(server, GameLoader.getInstance());
      console.log('shutdown complete');
      process.exit(0);
    } catch (err) {
      console.error('Shutdown failed', err);
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

function requestHandler(req: http.IncomingMessage, res: http.ServerResponse): void {
  processRequest(req, res, capture).catch((error) => {
    responses.internalServerError(req, res, error);
  });
}

// The event loop utilization snapshot from the previous scrape.
let lastEventLoopUtilization = performance.eventLoopUtilization();

const metrics = {
  startServer: new prometheus.Gauge({
    name: 'server_start_server',
    help: 'Time to initialize the server',
    registers: [prometheus.register],
  }),
  startDatabase: new prometheus.Gauge({
    name: 'server_start_database',
    help: 'Time to initialize the database',
    registers: [prometheus.register],
  }),
  // The V8 old-space ceiling. Compare against heap usage to see OOM headroom.
  // Not included in @prometheus-io/client's default metrics.
  heapSizeLimit: new prometheus.Gauge({
    name: 'nodejs_heap_size_limit_bytes',
    help: 'V8 heap size limit in bytes',
    registers: [prometheus.register],
    collect() {
      this.set(v8.getHeapStatistics().heap_size_limit);
    },
  }),
  // A non-zero (and growing) value is a strong memory-leak signal.
  detachedContexts: new prometheus.Gauge({
    name: 'nodejs_detached_contexts',
    help: 'Number of detached V8 contexts (a memory-leak signal)',
    registers: [prometheus.register],
    collect() {
      this.set(v8.getHeapStatistics().number_of_detached_contexts);
    },
  }),
  // Fraction of time the event loop was busy (0 to 1) since the previous scrape.
  // Idle time is 1 minus this value.
  // Not included in @prometheus-io/client's default metrics.
  eventLoopUtilization: new prometheus.Gauge({
    name: 'nodejs_eventloop_utilization',
    help: 'Fraction of time the event loop was busy since the last scrape',
    registers: [prometheus.register],
    collect() {
      const current = performance.eventLoopUtilization();
      this.set(performance.eventLoopUtilization(current, lastEventLoopUtilization).utilization);
      lastEventLoopUtilization = current;
    },
  }),
};

function createServer(): http.Server | https.Server {
// If they've set up https
  if (process.env.KEY_PATH && process.env.CERT_PATH) {
    const httpsHowto =
  'https://nodejs.org/en/knowledge/HTTP/servers/how-to-create-a-HTTPS-server/';
    if (!fs.existsSync(process.env.KEY_PATH)) {
      console.error(
        'TLS KEY_PATH is set in .env, but cannot find key! Check out ' +
    httpsHowto,
      );
    } else if (!fs.existsSync(process.env.CERT_PATH)) {
      console.error(
        'TLS CERT_PATH is set in .env, but cannot find cert! Check out' +
    httpsHowto,
      );
    }
    const options = {
      key: fs.readFileSync(process.env.KEY_PATH),
      cert: fs.readFileSync(process.env.CERT_PATH),
    };
    return https.createServer(options, requestHandler);
  } else {
    return http.createServer(requestHandler);
  }
}

async function start() {
  prometheus.register.setDefaultLabels({
    app: 'terraforming-mars-app',
  });
  prometheus.collectDefaultMetrics();
  globalInitialize();

  const server = createServer();

  await timeAsync(Database.getInstance().initialize())
    .then((v) => {
      metrics.startDatabase.set(v.duration);
    });

  await pruneStaleTurnNotices(Database.getInstance());
  await seedOfficialMapLibrary();
  await refreshCustomCardRegistry();

  // Initialize the session manager after initializing the database.
  await SessionManager.getInstance().initialize();

  try {
    Database.getInstance().stats().then((stats) => {
      console.log(JSON.stringify(stats, undefined, 2));
    });
  } catch (err) {
    // Do not fail. Just continue. Stats aren't vital.
    console.error(err);
  }
  const gameLoader = GameLoader.getInstance();
  void gameLoader.maintenance();
  const restoreBots = await GameLoader.prepareBotRecovery();

  console.log(`Starting ${raw_settings.head}, built at ${raw_settings.builtAt}`);

  const port = process.env.PORT || 8080;
  const host = process.env.HOST;
  if (host) {
    console.log(`Starting server listening to ${host} on port ${port}`);
  } else {
    console.log(`Starting server on port ${port}`);
  }

  server.listen({port, host}, () => {
    const startupMs = Math.round(performance.now());
    metrics.startServer.set(startupMs);
    console.log('Server is ready.', {startupMs});
    restoreBots();
  });
  installShutdownHandlers(server);

  if (!process.env.SERVER_ID) {
    console.log(`The secret serverId for this server is ${ansi.style.bold}${serverId}${ansi.style.reset}.`);
    console.log(`Administrative routes can be found at admin?serverId=${serverId}`);
  }
}

start().catch((err) => {
  console.error('Cannot start server:');
  console.error(err);
});
