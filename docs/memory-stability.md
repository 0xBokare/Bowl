# Shell memory and automation cost

Phase 14.3 sampled roughly 290–292 MiB warm and 333–335 MiB final across renderers. RSS includes allocator reserves, shared mappings and Chromium caches. A rising RSS alone cannot demonstrate retained objects.

The server notified the whole shell immediately before and after each adapter operation. The adapter already publishes the real job changes when it takes and releases the executor lock. The shell snapshot uses client membership and executor state. Settings reads operation details separately through status. Removing just these two redundant notifications preserves event order, activity history, busy status and cancellation. The Phase 13 native job runs the same ten reads against the previous and current server with a constant adapter. This measures notification traffic, not a percentage improvement in total application CPU.

The server retains at most 100 recent activity records. The native terminal caps output at 262144 characters per session and the viewport keeps 2000 scrollback lines. Project watchers and watch timers are cleared on project closure. Preserve these limits and test transitions instead of discarding editor buffers or forcing garbage collection.

Use the paired SDK memory job for actual Linux samples. Compare equivalent windows and settled boundaries. Separate main, shell, guest, GPU and clients. Inspect heap, DOM and listener trends alongside RSS and verify idle recovery. A flat count cannot rule out detached nodes or engine retention. Native tests must keep the sandbox enabled. Treat renderer descriptor table capacity separately from open file counts. Do not expose a remote debugging port or retain heap snapshots containing user data.
