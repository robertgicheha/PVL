import { installLogBuffer } from './lib/logbuf.js';
installLogBuffer();
import { app } from './app.js';
import { config } from './config.js';
import { startScheduler } from './services/scheduler.js';
import { resumeVideos } from './services/files.js';

app.listen(config.port, (error) => {
  if (error) throw error; // such as the port being in use: stop, rather than run without answering
  console.log(`Pawil API listening on :${config.port}`);
});
startScheduler();
resumeVideos(); // videos that were converting when the server last stopped
