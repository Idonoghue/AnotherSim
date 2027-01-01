// goods-1900.mjs asks process.argv whether it is being run by hand. In a browser there is no process, so give it an
// empty one before it loads.
globalThis.process ??= { argv: [] };
