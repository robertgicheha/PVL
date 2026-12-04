import { installLogBuffer } from './lib/logbuf.js';
installLogBuffer();
import { app } from './app.js';
import { config } from './config.js';
import { startScheduler } from './services/scheduler.js';

app.listen(config.port, () => console.log(`Pawil API listening on :${config.port}`));
startScheduler();
