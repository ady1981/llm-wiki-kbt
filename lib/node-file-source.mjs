import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { sep } from 'node:path';

const ERRNO_MESSAGES = new Map([
  ['ENOENT', (p) => `[Errno 2] No such file or directory: '${p}'`],
  ['EISDIR', (p) => `[Errno 21] Is a directory: '${p}'`],
  ['EACCES', (p) => `[Errno 13] Permission denied: '${p}'`],
]);

/**
 * The `node:fs` adapter of the FileSource contract (a server-only leaf:
 * the isomorphic library modules must not import it). Every path is
 * POSIX-style at the contract boundary and translated to the platform
 * separator only around the `node:fs` call.
 */
export class NodeFileSource {
  toNative(path) {
    if (sep === '/') {
      return path;
    }
    return path.split('/').join(sep);
  }

  fromNative(path) {
    if (sep === '/') {
      return path;
    }
    return path.split(sep).join('/');
  }

  readFile(path) {
    try {
      return readFileSync(this.toNative(path), 'utf8');
    } catch (e) {
      const message = ERRNO_MESSAGES.get(e.code);
      throw new Error(message ? message(path) : String(e.message));
    }
  }

  writeFile(path, text) {
    writeFileSync(this.toNative(path), text, 'utf8');
  }

  mkdir(path) {
    mkdirSync(this.toNative(path), { recursive: true });
  }

  isFile(path) {
    const st = statSync(this.toNative(path), { throwIfNoEntry: false });
    return Boolean(st && st.isFile());
  }

  isDir(path) {
    const st = statSync(this.toNative(path), { throwIfNoEntry: false });
    return Boolean(st && st.isDirectory());
  }

  listDir(path) {
    const native = this.toNative(path);
    let entries;
    try {
      entries = readdirSync(native.endsWith(sep) ? native.slice(0, -1) : native);
    } catch {
      return [];
    }
    const dir = path.endsWith('/') ? path.slice(0, -1) : path;
    return entries.map((name) => this.fromNative(dir + '/' + name));
  }
}
