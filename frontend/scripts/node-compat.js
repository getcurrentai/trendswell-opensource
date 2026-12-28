// Loaded before Next.js 12 (see next.js in this folder). Newer versions of
// Node.js changed two things that Next.js 12 still depends on.

const buffer = require('buffer');

// Removed from Node.js; a library inside Next.js reads it while loading.
if (!buffer.SlowBuffer) {
  const SlowBuffer = function SlowBuffer(size) {
    return buffer.Buffer.allocUnsafeSlow(size);
  };
  SlowBuffer.prototype = Object.create(buffer.Buffer.prototype);
  buffer.SlowBuffer = SlowBuffer;
}

// Newer Node.js has its own "localStorage". Libraries then think they run in a
// browser while the pages are being built.
if (typeof window === 'undefined') {
  delete globalThis.localStorage;
  delete globalThis.sessionStorage;
}
