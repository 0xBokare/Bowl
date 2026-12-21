# Performance checks

Use Node 22.18 or newer and run `node --test tests/extension-studio.test.cjs`. The timings cover synthetic catalogs, isolated storage, the interpreter with stubbed operations and pinned execution. They do not measure page rendering. The desktop suite covers native Studio. The SDK memory job adds real catalog, mounting, validation, lifecycle and runner measurements inside the combined workload. Compare settled descriptors, listeners, CPU and idle and post-collection RSS separately. A different runner and extra work prevent direct attribution.
