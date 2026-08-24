import { watch } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";

import { BitburnerApi } from "./api";
import { config } from "./config";

let api: BitburnerApi | undefined;

const pending = new Map<string, Timer>();
const syncGlob = new Bun.Glob(`**/*{${[...config.extensions].join(",")}}`);

function scheduleChange(filename: string): void {
  const previous = pending.get(filename);

  if (previous) {
    clearTimeout(previous);
  }

  pending.set(
    filename,
    setTimeout(() => {
      pending.delete(filename);

      void handleChange(filename).catch((error: unknown) => {
        console.error("[watch]", error);
      });
    }, 50),
  );
}

function normalizePath(path: string): string {
  return path.split(sep).join("/");
}

function gamePath(path: string): string {
  return normalizePath(relative(config.sourceDirectory, path));
}

function shouldSync(path: string): boolean {
  return config.extensions.has(extname(path));
}

async function walk(directory: string): Promise<string[]> {
  return Array.fromAsync(
    syncGlob.scan({
      cwd: directory,
      absolute: true,
      dot: true,
    }),
  );
}

async function push(path: string): Promise<void> {
  if (!api || !shouldSync(path)) {
    return;
  }

  const filename = gamePath(path);
  const content = await Bun.file(path).text();

  await api.pushFile(filename, content, config.targetServer);

  console.log(`[push] ${filename}`);
}

async function remove(path: string): Promise<void> {
  if (!api || !shouldSync(path)) {
    return;
  }

  const filename = gamePath(path);

  await api.deleteFile(filename, config.targetServer);

  console.log(`[delete] ${filename}`);
}

async function syncAll(): Promise<void> {
  const files = await walk(config.sourceDirectory);

  console.log(`[sync] pushing ${files.length} files`);

  await Promise.all(files.map(push));

  console.log("[sync] complete");
}

async function updateDefinitions(): Promise<void> {
  if (!api) {
    return;
  }

  const definitions = await api.getDefinitionFile();

  await Bun.write(config.definitionFile, definitions);

  console.log("[types] updated Bitburner definitions");
}

async function handleChange(filename: string): Promise<void> {
  const path = resolve(config.sourceDirectory, filename);

  if (!shouldSync(path)) {
    return;
  }

  if (await Bun.file(path).exists()) {
    await push(path);
  } else {
    await remove(path);
  }
}

const watcher = watch(config.sourceDirectory, { recursive: true }, (_event, filename) => {
  if (!filename) {
    return;
  }

  scheduleChange(filename);
});

const server = Bun.serve({
  hostname: config.host,
  port: config.port,

  fetch(request, server) {
    if (server.upgrade(request)) {
      return undefined;
    }

    return new Response("Bitburner Remote API sync server\n");
  },

  websocket: {
    async open(socket) {
      console.log("[bitburner] connected");

      api = new BitburnerApi(socket);

      try {
        await updateDefinitions();
        await syncAll();
      } catch (error) {
        console.error("[bitburner]", error);
      }
    },

    message(_socket, message) {
      api?.handleMessage(message);
    },

    close() {
      console.log("[bitburner] disconnected");
      api = undefined;
    },
  },
});

console.log(`Bitburner sync server listening on ws://${server.hostname}:${server.port}`);
console.log("Open Bitburner -> Options -> Remote API and connect.");
console.log(`Watching ${config.sourceDirectory}`);

process.on("SIGINT", () => {
  watcher.close();
  server.stop();

  process.exit();
});
