// Entry point that Claude Desktop starts.
//
// It first writes a line to the add-on's log saying which Node.js Claude
// Desktop is using (Claude Desktop ships its own), then loads the add-on.
// Loading happens afterwards so that, if the MCP library cannot run on this
// Node.js, the log still says why.

const MIN_NODE_MAJOR = 20;
const nodeMajor = Number(process.versions.node.split('.')[0]);

// stdout is reserved for talking to Claude, so all notes go to stderr
console.error(
  `[trendswell-addon] starting: Node ${process.version} on ${process.platform}-${process.arch} (${process.execPath})`
);

if (nodeMajor < MIN_NODE_MAJOR) {
  console.error(
    `[trendswell-addon] Node ${MIN_NODE_MAJOR} or newer is needed; Claude Desktop provided ${process.version}. Please update Claude Desktop.`
  );
  process.exit(1);
}

import('./main.js').catch((error) => {
  console.error(`[trendswell-addon] could not start: ${error?.message || error}`);
  process.exit(1);
});
