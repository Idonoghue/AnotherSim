// goods-1900.mjs asks process.argv whether it is being run. A browser has no process, so lend it one while that file
// loads; goods.mjs takes it back.
if (!globalThis.process) globalThis.process = { argv: [], lent: true };
