# Repository integration and rename rehearsal

The [stack snapshot](../phase20-progress.md) records the base, head and ancestry of every existing PR before Phase 20. The default main tips are ancestors of the respective candidates. Each repo can be rehearsed locally by comparing the output of git merge-tree --write-tree origin/main HEAD with the candidate tree and validating that tree in a detached worktree. Refresh the refs before using that result. A conflict-free tree does not establish policy approval.

1. Review dependent PRs oldest first. Ordered integration exposes each decision but can invalidate later bases and rerun stale workflows. Avoid applying identical patches twice.
2. Prefer a disposable consolidated integration branch from the current default, retaining the reviewed history. Compare tree IDs and patch IDs, inspect any divergence, qualify the exact result and submit it for explicit maintainer approval. Avoid individually replaying ancestor commits or squashing an entire stack without preserving review evidence.
3. Preserve both protected defaults. Confirm required checks, branch protection and workflow permissions with the owner. PR filters target parent branches. Verify push, PR and package jobs as applicable. Do not assume protection settings. Keep historical PRs open until separately directed.
4. Integrate browser first only if authorized. If its commit changes, repin the SDK, regenerate contracts, verify package inventory and rerun installed clients. An integration revert needs a reviewed revert commit, corresponding SDK pin and retest. Preserve signed or archived evidence separately. Never force-push.

## Rename checklist

- Obtain exact names and owner approval. Check GitHub availability, namespaces, PyPI ownership, npm scope rights, trademark review, CI secrets, permissions, links and redirects.
- Inventory both old slugs across remotes, README, badges, guides, issue templates, examples, package metadata, bug trackers, release scripts, API identifiers, CI checkout coordinates, pins, generated manifests and artifact verification. Keep historical references labeled with their original IDs.
- Update URLs and regenerate machine-owned outputs together. Preserve the application ID, package versions, local storage paths, branding and protocol. Verify clean clones, docs, checks, pairing and packages. Retain a rollback URL map. No rename is authorized here.
