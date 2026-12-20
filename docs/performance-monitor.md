# Performance

Use `performance overview` for a snapshot or `performance start 5` for five-second sampling. Use `performance stop` and `performance reset` to stop and discard the series. The ring holds 60 samples. Compare like workloads at idle and under load. Working sets can share pages and cannot establish a leak. The main JS heap excludes native allocations. Refresh after load for navigation and paint entries. No forced collection or page profiler runs.

Document refresh drains Chromium's buffered largest paint, layout shifts and long tasks, then disconnects each observer immediately. Layout shifts exclude recent input and use the largest session with gaps under a second and a window below five seconds. The browser can discard older entries. These provisional numbers are local hints. INP remains unavailable. In the lab select Render a slow sample and refresh after the second shift. The bounded rendering workload may finish below the long task threshold.

Diagnostics status reports the command sampler separately from panel refresh. Stop or reset it before comparing idle memory. Terminal counts include retained sessions. No names, commands, paths or output are read.
