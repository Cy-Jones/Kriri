const { Webhook } = require("svix");
const db = require("../config/database");
const { generateWorkspaceSlug } = require("../utils/slug");
const { sendWelcomeEmail, sendAccountDeletedEmail } = require("../services/email.service");

exports.handleClerkWebhook = async (req, res) => {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    console.error("Missing CLERK_WEBHOOK_SECRET");
    return res.status(500).send("Webhook secret missing");
  }

  const payload = req.body;
  const headers = req.headers;

  const svix_id = headers["svix-id"];
  const svix_timestamp = headers["svix-timestamp"];
  const svix_signature = headers["svix-signature"];

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return res.status(400).send("Error occurred -- no svix headers");
  }

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt;

  try {
    wh.verify(payload, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    });
    const rawString = Buffer.isBuffer(payload)
      ? payload.toString("utf8")
      : typeof payload === "string"
        ? payload
        : JSON.stringify(payload);
    evt = JSON.parse(rawString);
  } catch (err) {
    console.error("Error verifying webhook:", err.message);
    return res.status(400).json({ error: "Error verifying webhook" });
  }

  // Deduplication / Replay Protection via svix_id
  let dedupInserted = false;
  try {
    const dedupRes = await db.query(
      "INSERT INTO processed_webhooks (id) VALUES ($1) ON CONFLICT (id) DO NOTHING RETURNING id",
      [svix_id],
    );
    if (dedupRes.rows.length === 0) {
      console.log(`Webhook with svix_id ${svix_id} already processed, skipping`);
      return res.status(200).json({ message: "Webhook already processed" });
    }
    dedupInserted = true;
  } catch (dedupErr) {
    console.error("Error checking webhook deduplication:", dedupErr);
  }

  const { id } = evt.data || {};
  const eventType = evt.type;

  console.log(`Webhook with an ID of ${id} and type of ${eventType}`);

  try {
    if (eventType === "organization.created") {
      const { id: clerkOrgId, name, slug, created_by } = evt.data;

      let ownerId = null;
      if (created_by) {
        const ownerRes = await db.query(
          "SELECT id FROM users WHERE clerk_user_id = $1",
          [created_by],
        );
        if (ownerRes.rows.length > 0) ownerId = ownerRes.rows[0].id;
      }

      const existingWs = await db.query(
        "SELECT id FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );

      if (existingWs.rows.length > 0) {
        await db.query(
          "UPDATE workspaces SET name = $1 WHERE clerk_org_id = $2",
          [name, clerkOrgId],
        );
      } else {
        const finalSlug = await generateWorkspaceSlug(slug || name, db);
        await db.query(
          "INSERT INTO workspaces (clerk_org_id, name, slug, owner_id) VALUES ($1, $2, $3, $4)",
          [clerkOrgId, name, finalSlug, ownerId],
        );
      }

      // Automatically enable admin deletion on Clerk organization
      if (clerkOrgId) {
        try {
          const { clerkClient } = require("@clerk/express");
          clerkClient.organizations
            .updateOrganization(clerkOrgId, { adminDeleteEnabled: true })
            .catch(() => {});
        } catch (e) {}
      }
    } else if (eventType === "organization.updated") {
      const { id: clerkOrgId, name, slug } = evt.data;
      const wsRes = await db.query(
        "SELECT id, name, slug FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );
      if (wsRes.rows.length > 0) {
        const currentWs = wsRes.rows[0];
        let targetSlug = currentWs.slug;
        const requestedSlug = slug || name;
        if (requestedSlug && currentWs.name !== name) {
          targetSlug = await generateWorkspaceSlug(requestedSlug, db);
        }
        await db.query(
          "UPDATE workspaces SET name = $1, slug = $2 WHERE clerk_org_id = $3",
          [name, targetSlug, clerkOrgId],
        );
      }
    } else if (eventType === "organization.deleted") {
      const { id: clerkOrgId } = evt.data;
      await db.query("DELETE FROM workspaces WHERE clerk_org_id = $1", [
        clerkOrgId,
      ]);
    } else if (eventType === "organizationMembership.created") {
      const { organization, public_user_data, role } = evt.data;
      const clerkOrgId = organization.id;
      const clerkUserId = public_user_data.user_id;

      const wsRes = await db.query(
        "SELECT id FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );
      const userRes = await db.query(
        "SELECT id FROM users WHERE clerk_user_id = $1",
        [clerkUserId],
      );

      if (wsRes.rows.length > 0 && userRes.rows.length > 0) {
        const workspaceId = wsRes.rows[0].id;
        const userId = userRes.rows[0].id;

        // Map base Clerk roles to KRIRI roles. Ignore custom Clerk roles.
        let formattedRole = "Member";
        if (role === "org:admin") {
          formattedRole = "Admin";
        }

        await db.query(
          "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
          [workspaceId, userId, formattedRole],
        );
      }
    } else if (eventType === "organizationMembership.deleted") {
      const { organization, public_user_data } = evt.data;
      const clerkOrgId = organization.id;
      const clerkUserId = public_user_data.user_id;

      const wsRes = await db.query(
        "SELECT id FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );
      const userRes = await db.query(
        "SELECT id FROM users WHERE clerk_user_id = $1",
        [clerkUserId],
      );

      if (wsRes.rows.length > 0 && userRes.rows.length > 0) {
        const workspaceId = wsRes.rows[0].id;
        const userId = userRes.rows[0].id;

        await db.query(
          "DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
          [workspaceId, userId],
        );
      }
    } else if (eventType === "organizationMembership.updated") {
      const { organization, public_user_data, role } = evt.data;
      const clerkOrgId = organization.id;
      const clerkUserId = public_user_data.user_id;

      const wsRes = await db.query(
        "SELECT id FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );
      const userRes = await db.query(
        "SELECT id FROM users WHERE clerk_user_id = $1",
        [clerkUserId],
      );

      if (wsRes.rows.length > 0 && userRes.rows.length > 0) {
        const workspaceId = wsRes.rows[0].id;
        const userId = userRes.rows[0].id;

        let formattedRole = "Member";
        if (role === "org:admin") formattedRole = "Admin";

        await db.query(
          "UPDATE workspace_members SET role = $1 WHERE workspace_id = $2 AND user_id = $3",
          [formattedRole, workspaceId, userId],
        );
      }
    } else if (eventType === "user.created" || eventType === "user.updated") {
      const {
        id: clerkUserId,
        first_name,
        last_name,
        image_url,
        email_addresses,
        primary_email_address_id,
        username,
      } = evt.data;
      const name =
        [first_name, last_name].filter(Boolean).join(" ") || username || "Unknown User";
      const primaryEmailObj =
        email_addresses?.find((e) => e.id === primary_email_address_id) ||
        email_addresses?.[0];
      const email = primaryEmailObj ? primaryEmailObj.email_address : "";

      if (eventType === "user.created") {
        const emailRes = await db.query(
          "SELECT * FROM users WHERE email = $1",
          [email],
        );
        if (emailRes.rows.length > 0) {
          await db.query(
            "UPDATE users SET clerk_user_id = $1, name = COALESCE($2, name), avatar_url = COALESCE($3, avatar_url), username = COALESCE($4, username) WHERE email = $5",
            [clerkUserId, name, image_url, username, email],
          );
        } else {
          await db.query(
            "INSERT INTO users (clerk_user_id, name, email, avatar_url, username) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (clerk_user_id) DO UPDATE SET name = $2, email = $3, avatar_url = $4, username = COALESCE($5, users.username)",
            [clerkUserId, name, email, image_url, username],
          );
        }
        if (email) sendWelcomeEmail({ email, firstName: first_name || name.split(" ")[0] });
      } else {
        await db.query(
          "UPDATE users SET name = $1, avatar_url = $2, username = COALESCE($3, username) WHERE clerk_user_id = $4",
          [name, image_url, username, clerkUserId],
        );
      }
    } else if (eventType === "user.deleted") {
      const { id: clerkUserId } = evt.data;
      const delRes = await db.query(
        "SELECT email, name FROM users WHERE clerk_user_id = $1",
        [clerkUserId],
      );
      await db.query("DELETE FROM users WHERE clerk_user_id = $1", [
        clerkUserId,
      ]);
      const deletedUser = delRes.rows[0];
      if (deletedUser?.email) {
        sendAccountDeletedEmail({
          email: deletedUser.email,
          firstName: (deletedUser.name || "").split(" ")[0],
        });
      }
    }

    res.status(200).json({ success: true });
  } catch (err) {
    if (dedupInserted) {
      try {
        await db.query("DELETE FROM processed_webhooks WHERE id = $1", [svix_id]);
      } catch (cleanupErr) {
        console.error("Error releasing failed webhook dedup key:", cleanupErr);
      }
    }
    console.error("Error processing webhook:", err);
    res.status(500).json({ error: "Database error" });
  }
};
