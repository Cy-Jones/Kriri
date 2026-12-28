# Data Export & Deletion Request Runbook (GDPR / UK GDPR / India DPDP)

Manual workflow for handling data subject requests sent to `support@kriri.app`.
Target response time: **acknowledge within 3 business days**, **complete within 30 days** (or sooner where required by law).

## 1. Intake & Identity Verification
1. Confirm the request came from the **primary email address** on the user's Clerk account (or require a reply from that email).
2. Identify the user's `clerk_user_id` and Postgres `users.id` (Neon).
3. Record request type (**Export** or **Deletion**), date received, and sender email in your private ops log. Do not copy full exports or secrets into shared tickets.

## 2. Data Export Request
1. **Neon Postgres** — export user-scoped rows as JSON (profile, workspace memberships, authored tasks/comments, notifications, AI conversations/messages). Never include encrypted BYOK keys (`custom_api_key`) for other users.
   ```sql
   SELECT id, clerk_user_id, name, email, username, avatar_url, created_at, last_seen_at
   FROM users WHERE clerk_user_id = '<CLERK_USER_ID>';

   SELECT workspace_id, role FROM workspace_members WHERE user_id = <USER_ID>;
   SELECT id, task_id, content, created_at FROM comments WHERE user_id = <USER_ID>;
   SELECT id, title, created_at FROM ai_conversations WHERE user_id = <USER_ID>;
   SELECT m.conversation_id, m.role, m.content, m.created_at
   FROM ai_messages m
   JOIN ai_conversations c ON c.id = m.conversation_id
   WHERE c.user_id = <USER_ID>;
   ```
2. **Clerk** — export/copy the user's profile JSON from the Clerk Dashboard (name, email, OAuth connections, organization memberships).
3. **PostHog** — export person/events for `<CLERK_USER_ID>` if the user opted in to analytics.
4. **Cloudflare R2** — include links to any workspace logos uploaded by the user if requested (logos are already public on `assets.kriri.app`).
5. Package as a ZIP/JSON and reply to the verified email (avoid leaving exports in public links). Delete your local copy after delivery.

## 3. Data Deletion Request
1. **Workspace ownership check:** If the user is the sole `Owner` of a shared workspace, ask whether to transfer ownership or delete the workspace before deleting the account.
2. **Clerk** — delete the user in the Clerk Dashboard. This triggers the `user.deleted` webhook, which deletes the user from Neon (`users` row + cascading memberships/AI conversations) and sends the account-deleted email via Resend.
3. **Neon Postgres (verify cleanup):** confirm no user row remains:
   ```sql
   SELECT id FROM users WHERE clerk_user_id = '<CLERK_USER_ID>' OR email = '<EMAIL>';
   ```
   If the webhook failed, delete manually after checking workspace ownership.
4. **Cloudflare R2** — delete any uploaded logo/resource objects belonging solely to deleted workspaces.
5. **PostHog** — delete the person record for `<CLERK_USER_ID>` in PostHog Dashboard (*Persons -> Delete person*).
6. **Zoho Mail / Resend** — retain only minimal proof of completion (request date, completed date, verified email hash/note) if needed for compliance; delete attachments/exports.
7. Send a short confirmation reply to the user stating deletion is complete (noting encrypted database backups age out per Neon's retention window).

## 4. Subprocessor Note
- **OpenRouter (BYOK):** Prompts sent through a workspace's own API key are processed under that workspace's OpenRouter account and selected model provider. Inform the requester if they also need to contact their workspace admin or model provider.
