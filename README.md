# Flow TaskGrid

Use Node.js 24 and npm. Run these commands in the extracted folder.

    npm ci
    npm start

Open http://localhost:3000. Run npm test in a second terminal with the server running. Tests create isolated sample accounts and projects. PORT changes the listening port.

Every new browser receives a private sample workspace. Click the lower-left profile to register before the seven-day guest session expires. Use the same menu to sign in on another device. Open an invitation in a separate browser profile to try collaboration. Invitees should sign in before opening the link. Sample assignees have no login or access. Assignment uses display names and is for organization only. Permissions use internal member IDs.

The board supports dragging between columns and editing status in task details. Timeline orders tasks by due date. Reports reflect the current filters. Admins can issue one-use viewer and editor links, revoke members, view the project log and end their own other sessions.

## Attachments

Install ClamAV with current virus definitions and make clamscan available on PATH. Set FILE_KEY to a persistent random 32-byte key encoded as 64 hexadecimal digits. Generate one with openssl rand -hex 32 and keep it separately from backups. Restart the server. Uploads up to 5 MB require a successful scan and encryption. Files are in vault/ and state is in flow.db. Deleted tasks can leave orphaned encrypted files.

## Scope

Single-process demonstration using React, native drag and drop, Express, Socket.IO and SQLite. Run only one server per database. Keep it on a trusted local network. For HTTPS set SECURE=1 and preserve the original Host and Origin headers through the proxy. The app renders user content as plain text. Live events invalidate project data and clients reload through authenticated requests.

Before production use, address guest provisioning limits, account recovery and verification, more granular abuse detection, retention and backups, concurrent edits, security review and deployment hardening. No MFA, email delivery, MongoDB, Redis adapter or automated suspicious activity alerts are included. The audit log is local and mutable. Sample portraits are from images.unsplash.com, with photo IDs in the filenames.
