# Workspace authorization

Authenticated GET `/api/v1/workspaces` lists only current memberships. POST on the same path accepts `{ "name": "Workspace name" }`, requires the canonical Origin header and permits creation only by the instance owner. Creation inserts workspace and owner membership atomically. GET `/api/v1/workspaces/:id` checks a live membership and returns 404 for missing or inaccessible workspaces.

The central `requireWorkspace` service permits read for members and manage for owner/admin only. No membership cache is used, so revoked membership is effective on the next call. Instance ownership does not bypass workspace checks. The services accept actor IDs only from authenticated server context; never from request bodies.

Roles are constrained in SQLite. Invitation, role-update, ownership-transfer and membership management endpoints remain Phase 09 work. Future connections/query services must call this authorization boundary and enforce their additional resource policies. A workspace membership alone does not grant database access.
