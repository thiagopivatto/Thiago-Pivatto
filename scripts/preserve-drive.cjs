// Keep mapped Windows drive letters when resolving paths. Some tools, including
// Vitest, fail when a mapped drive is converted into a UNC network path.
const fs = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');

const cwd = process.cwd();
if (process.platform === 'win32' && /^[A-Za-z]:[\\/]/.test(cwd)) {
  const native = fs.realpathSync.native;
  const drive = cwd.slice(0, 2);
  let uncRoot = '';
  try {
    uncRoot = native(drive + '\\').replace(/[\\/]+$/, '');
  } catch {
    // Leave filesystem resolution unchanged if the drive cannot be inspected.
  }

  if (uncRoot.startsWith('\\\\')) {
    const map = (value) => {
      if (typeof value !== 'string') return value;
      if (value.toLowerCase() === uncRoot.toLowerCase()) return drive + '\\';
      if (value.toLowerCase().startsWith(uncRoot.toLowerCase() + '\\')) {
        return drive + value.slice(uncRoot.length);
      }
      return value;
    };

    fs.realpathSync.native = function (...args) {
      return map(native.apply(this, args));
    };

    const wrapAsync = (fn) =>
      function (...args) {
        const cb = args.pop();
        return fn.call(this, ...args, (err, result) => cb(err, err ? result : map(result)));
      };

    const original = fs.realpath;
    const wrapped = wrapAsync(original);
    wrapped.native = wrapAsync(original.native);
    fs.realpath = wrapped;

    const originalPromise = fs.promises.realpath;
    fs.promises.realpath = async function (...args) {
      return map(await originalPromise.apply(this, args));
    };

    syncBuiltinESMExports();
  }
}
