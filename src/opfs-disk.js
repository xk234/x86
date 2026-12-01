const BLOCK_SIZE = 256;
const DIRECTORY = "x86-data";
const DISK_NAME = "disk.img";

function requireOPFS() {
  if (!navigator.storage?.getDirectory) throw new Error("OPFS is unavailable. Use HTTPS (or localhost) in a supported browser.");
}

export class OPFSDisk {
  constructor(handle) {
    this.handle = handle;
    this.size = 0;
    this.closed = false;
    this.slice = this.slice.bind(this);
    this.loadFile = this.loadFile.bind(this);
    this.loadChunks = this.loadChunks.bind(this);
    this.loadfile = this.loadfile.bind(this);
    this.loadchunks = this.loadchunks.bind(this);
    this.resize = this.resize.bind(this);
    this.save = this.save.bind(this);
    this.delete = this.delete.bind(this);
    Object.setPrototypeOf(this, File.prototype);
  }

  static async open() {
    requireOPFS();
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(DIRECTORY, { create: true });
    const handle = await dir.getFileHandle(DISK_NAME, { create: true });
    const disk = new OPFSDisk(handle);
    disk.size = (await handle.getFile()).size;
    return disk;
  }

  async slice(start = 0, end = this.size) {
    if (this.closed) throw new Error("Disk handle is closed");
    const from = Math.max(0, Math.floor(start));
    const to = Math.max(from, Math.min(this.size, Math.floor(end)));
    if (to <= from) return new Blob([]);
    return (await this.handle.getFile()).slice(from, to);
  }

  async loadFile(file, onProgress = () => {}) {
    if (!file?.size) throw new Error("Selected disk image is empty");
    const writer = await this.handle.createWritable({ keepExistingData: false });
    try {
      const reader = file.stream().getReader();
      let offset = 0;
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        await writer.write({ type: "write", position: offset, data: part.value });
        offset += part.value.byteLength;
        onProgress(offset, file.size);
      }
      await writer.truncate(file.size);
      await writer.close();
      this.size = file.size;
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
  }

  async loadChunks(urls, onProgress = () => {}, signal) {
    if (!Array.isArray(urls) || !urls.length) throw new Error("No root filesystem chunks configured");
    const writer = await this.handle.createWritable({ keepExistingData: false });
    let total = 0;
    try {
      for (let i = 0; i < urls.length; i++) {
        const response = await fetch(urls[i], { signal, cache: "force-cache" });
        if (!response.ok || !response.body) {
          throw new Error("Rootfs chunk " + (i + 1) + "/" + urls.length + " failed: HTTP " + response.status + " " + urls[i]);
        }
        let body = response.body;
        if (urls[i].endsWith(".gz")) {
          if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress the Alpine image chunks.");
          body = body.pipeThrough(new DecompressionStream("gzip"));
        }
        const reader = body.getReader();
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          await writer.write({ type: "write", position: total, data: part.value });
          total += part.value.byteLength;
        }
        onProgress(i + 1, urls.length, total);
      }
      await writer.truncate(total);
      await writer.close();
      this.size = total;
    } catch (error) {
      await writer.abort().catch(() => {});
      this.size = (await this.handle.getFile()).size;
      throw error;
    }
  }

  // Exact method names used by AnuraOS's FakeFile interface.
  async loadfile(file) {
    return this.loadFile(file);
  }

  async loadchunks(urls, onProgress) {
    return this.loadChunks(urls, onProgress);
  }

  async resize(size) {
    if (!Number.isSafeInteger(size) || size < 0) throw new Error("Invalid disk size");
    const writer = await this.handle.createWritable({ keepExistingData: true });
    try {
      await writer.truncate(size);
      await writer.close();
      this.size = size;
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
  }

  async save(emulator) {
    const cache = emulator?.disk_images?.hda?.block_cache;
    if (!cache?.size || !this.size) return 0;

    const groups = new Map();
    for (const [blockOffset, source] of cache) {
      const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
      const absolute = Number(blockOffset) * BLOCK_SIZE;
      if (!Number.isSafeInteger(absolute) || absolute < 0 || absolute >= this.size) continue;

      let left = Math.min(bytes.byteLength, this.size - absolute);
      let used = 0;
      while (left > 0) {
        const partIndex = Math.floor((absolute + used) / (4 * 1024 * 1024));
        const start = partIndex * 4 * 1024 * 1024;
        const within = absolute + used - start;
        const count = Math.min(left, 4 * 1024 * 1024 - within);
        if (!groups.has(partIndex)) groups.set(partIndex, []);
        groups.get(partIndex).push({ within, bytes: bytes.subarray(used, used + count) });
        used += count;
        left -= count;
      }
    }

    if (!groups.size) return 0;
    const writer = await this.handle.createWritable({ keepExistingData: true });
    let changed = 0;
    try {
      for (const [index, changes] of groups) {
        const start = index * 4 * 1024 * 1024;
        const length = Math.min(4 * 1024 * 1024, this.size - start);
        const current = await this.handle.getFile();
        const part = new Uint8Array(await current.slice(start, start + length).arrayBuffer());
        for (const change of changes) {
          part.set(change.bytes, change.within);
          changed++;
        }
        await writer.write({ type: "write", position: start, data: part });
      }
      await writer.close();
      return changed;
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
  }

  async delete() {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(DIRECTORY);
    await dir.removeEntry(DISK_NAME);
    this.size = 0;
  }
}
