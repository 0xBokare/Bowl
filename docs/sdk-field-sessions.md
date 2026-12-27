# Short SDK field approvals

**Development browser only.** For a workspace run with zero intermediate dialogs, use [Field script](field-scripts.md). SDK clients need separate pairing.

After pairing an SDK client, choose **Allow once** for a single action or **Allow field (60s)** to let that client repeat the listed operations on one top-level control. Deny remains the default.

- Text and search inputs support focus, hover, fill and clear.
- Checkboxes support check and uncheck.
- Dropdowns support select.

Values may change. Site event handlers can send data immediately, so only approve a trusted script on an appropriate site. Review the client, tab, origin and control. Revoke the client in Automation Server to stop.

The first action counts toward the 12-action limit. A fresh scan may find the same underlying node again. A replacement element, a changed name, another control, expiry or document change requires fresh review. If another client acts on the same tab, the previous field approval is invalidated. Pairing never transfers a grant. Clicks, key presses, navigation, sensitive fields and saved workflow steps receive no extra authority. No grant is written to disk. Existing SDK calls and protocol v1 are unchanged.
