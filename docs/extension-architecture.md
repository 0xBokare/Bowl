# Extension architecture

The browser owns the registry, schema, command mapping and authorization. One strict JSON definition represents one declarative entry. No package files run inside the browser. Authoring tools generate data offline. The automation SDK remains a separate paired client with no extension management methods. No wire protocol changes are necessary.

The manager validates before install. A review is bound to the exact candidate, previous state, tab, document and expiry. Approval stores a disabled definition. A separate action enables it. Each invocation uses a fresh challenge and the existing workflow interpreter under the browser executor lock. The active document, origin, approved definition, current permissions and dataset producer must still match. See [workflow composition](extension-workflow-integration.md).
