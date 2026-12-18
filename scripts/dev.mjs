import { main } from "./build.mjs";
import { startServer } from "./serve.mjs";

// node --watch-path перезапускает процесс при каждом сохранении в content/ или web/
if (await main({ drafts: true })) {
  startServer();
} else {
  process.exitCode = 1;
}
