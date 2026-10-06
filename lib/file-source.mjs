/**
 * The FileSource contract: the isomorphic file-access layer the corpus and
 * graph engines read (and the graph generator writes) the repository
 * corpus through. Every path is a POSIX-style string
 * ("wikis/<wiki>/entities/<name>.yaml"); adapters translate at their own
 * boundary, so the isomorphic core never sees a platform path. The
 * operations:
 * - `readFile(path)`: the UTF-8 text of a file (an Error when unreadable)
 * - `isFile(path)` / `isDir(path)`: plain existence probes
 * - `listDir(path)`: the direct child paths (raw order; callers sort)
 * - `mkdir(path)`: create one directory (parents included, idempotent)
 * - `writeFile(path, text)`: write one UTF-8 file
 * plus the derived `listYamlFiles(path)` helper listing the `*.yaml`
 * children of a directory (the `Path.glob("*.yaml")` listing).
 */

function yamlChildren(source, dirPath) {
  return source.listDir(dirPath).filter((p) => p.slice(p.lastIndexOf('/') + 1).endsWith('.yaml'));
}

export class MemoryFileSource {
  constructor(files) {
    this.files = new Map(Object.entries(files));
    this.dirs = new Set();
  }

  readFile(path) {
    if (!this.files.has(path)) {
      throw new Error(`[Errno 2] No such file or directory: '${path}'`);
    }
    return this.files.get(path);
  }

  writeFile(path, text) {
    this.files.set(path, text);
  }

  mkdir(path) {
    this.dirs.add(path.endsWith('/') ? path.slice(0, -1) : path);
  }

  isFile(path) {
    return this.files.has(path);
  }

  isDir(path) {
    if (this.files.has(path)) {
      return false;
    }
    if (this.dirs.has(path)) {
      return true;
    }
    const prefix = dirKey(path);
    for (const key of this.files.keys()) {
      if (key.startsWith(prefix)) {
        return true;
      }
    }
    return this.listDir(path).length > 0;
  }

  listDir(path) {
    const prefix = dirKey(path);
    const dir = path.endsWith('/') ? path.slice(0, -1) : path;
    const out = [];
    const seen = new Set();
    for (const key of this.files.keys()) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      const name = key.slice(prefix.length).split('/')[0];
      if (name === '') {
        continue;
      }
      const child = dir + '/' + name;
      if (!seen.has(child)) {
        seen.add(child);
        out.push(child);
      }
    }
    for (const d of this.dirs) {
      if (d.startsWith(prefix)) {
        const name = d.slice(prefix.length).split('/')[0];
        if (name === '') {
          continue;
        }
        const child = dir + '/' + name;
        if (!seen.has(child)) {
          seen.add(child);
          out.push(child);
        }
      }
    }
    return out;
  }

  listYamlFiles(path) {
    return yamlChildren(this, path);
  }
}

function dirKey(path) {
  return (path.endsWith('/') ? path : path + '/') ;
}

/**
 * A read- and list-memoizing wrapper around any FileSource. The corpus
 * engines re-read the same wiki files many times per run (the Python
 * implementations re-read and re-parse each time), so one CLI run with a
 * caching source resolves every file at most once. A write or mkdir
 * invalidates the cached reads, stats and listings it could affect.
 */
export class CachingFileSource {
  constructor(source) {
    this.source = source;
    this.readCache = new Map();
    this.fileCache = new Map();
    this.dirCache = new Map();
    this.listCache = new Map();
  }

  readFile(path) {
    if (!this.readCache.has(path)) {
      this.readCache.set(path, this.source.readFile(path));
    }
    return this.readCache.get(path);
  }

  mkdir(path) {
    this.source.mkdir(path);
    this.listCache.delete(path.slice(0, path.lastIndexOf('/')) || '/');
  }

  writeFile(path, text) {
    this.source.writeFile(path, text);
    this.readCache.delete(path);
    this.fileCache.delete(path);
    this.dirCache.delete(path);
    this.listCache.delete(path.slice(0, path.lastIndexOf('/')) || '/');
  }

  isFile(path) {
    if (!this.fileCache.has(path)) {
      this.fileCache.set(path, this.source.isFile(path));
    }
    return this.fileCache.get(path);
  }

  isDir(path) {
    if (!this.dirCache.has(path)) {
      this.dirCache.set(path, this.source.isDir(path));
    }
    return this.dirCache.get(path);
  }

  listDir(path) {
    if (!this.listCache.has(path)) {
      this.listCache.set(path, this.source.listDir(path));
    }
    return this.listCache.get(path);
  }

  listYamlFiles(path) {
    return yamlChildren(this, path);
  }
}

export function listYamlFiles(source, dirPath) {
  return yamlChildren(source, dirPath);
}
