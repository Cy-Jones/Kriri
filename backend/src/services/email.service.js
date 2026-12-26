// Transactional email via Resend templates (fetch, no SDK dependency).
// Fire-and-forget: never throws; unconfigured/failure only logs.
const TEMPLATES = {
  welcome: "65803459-34b3-4f32-beee-d719dee58b54",
  taskAssigned: "c86ca574-e267-4fbc-956e-6763f9262d44",
  mention: "97c3804c-4be1-46ae-a3d5-ab544a06d2b1",
  accountDeleted: "a3250688-899a-4d4c-9a22-fe802f36e3e1",
};

const appUrl = () =>
  (process.env.APP_URL || "https://app.kriri.app").replace(/\/$/, "");
const taskUrl = (taskId) => `${appUrl()}/tasks/${taskId}`;

async function sendTemplateEmail({ to, subject, templateId, variables }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !to) return; // email not configured / no recipient
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Kriri <noreply@kriri.app>",
        to: [to],
        reply_to: "support@kriri.app",
        subject,
        template: { id: templateId, variables },
      }),
    });
    if (!res.ok) {
      console.error("Resend email failed:", res.status, await res.text());
    }
  } catch (err) {
    console.error("Resend email error:", err.message);
  }
}

// Fire-and-forget wrappers (do not await in request handlers).
function sendWelcomeEmail({ email, firstName }) {
  void sendTemplateEmail({
    to: email,
    subject: "Welcome to Kriri",
    templateId: TEMPLATES.welcome,
    variables: { FIRST_NAME: firstName || "there" },
  });
}

function sendTaskAssignedEmail({ email, task, assignerName }) {
  void sendTemplateEmail({
    to: email,
    subject: `You've been assigned: ${task.title}`,
    templateId: TEMPLATES.taskAssigned,
    variables: {
      TASK_TITLE: task.title || "",
      ASSIGNER_NAME: assignerName || "A teammate",
      PROJECT_NAME: task.project_name || "",
      TASK_DESCRIPTION: (task.description || "").slice(0, 500),
      TASK_URL: taskUrl(task.id),
    },
  });
}

function sendMentionEmail({ email, actorName, taskTitle, taskId, excerpt }) {
  void sendTemplateEmail({
    to: email,
    subject: `${actorName} mentioned you in ${taskTitle}`,
    templateId: TEMPLATES.mention,
    variables: {
      ACTOR_NAME: actorName || "A teammate",
      TASK_TITLE: taskTitle || "",
      COMMENT_EXCERPT: (excerpt || "").slice(0, 500),
      TASK_URL: taskUrl(taskId),
    },
  });
}

function sendAccountDeletedEmail({ email, firstName }) {
  void sendTemplateEmail({
    to: email,
    subject: "Your Kriri account has been deleted",
    templateId: TEMPLATES.accountDeleted,
    variables: { FIRST_NAME: firstName || "there" },
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeader(value, maxLen) {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

// Awaited by contact.controller.js so the UI gets real delivery status.
async function sendContactEmail({ name, email, topic, message, userId }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, reason: "not_configured" };
  }

  const safeName = sanitizeHeader(name || email, 120);
  const safeEmail = sanitizeHeader(email, 254);
  const safeTopic = sanitizeHeader(topic || "Support", 80);
  const safeMessage = String(message ?? "").trim().slice(0, 4000);
  const recipient = sanitizeHeader(process.env.CONTACT_TO || "support@kriri.app", 254);

  const metaLines = [
    `From: ${safeName} <${safeEmail}>`,
    `Topic: ${safeTopic}`,
    ...(userId ? [`User ID: ${sanitizeHeader(userId, 128)}`] : []),
  ];

  const textBody = `${metaLines.join("\n")}\n\n${safeMessage}`;
  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.5; color: #111827;">
      <p style="margin: 0 0 12px; color: #4b5563; font-size: 13px;">
        ${metaLines.map((line) => escapeHtml(line)).join("<br />")}
      </p>
      <div style="padding: 14px 16px; border: 1px solid #e5e7eb; border-radius: 8px; background: #f9fafb; white-space: pre-wrap;">${escapeHtml(safeMessage)}</div>
    </div>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Kriri <noreply@kriri.app>",
        to: [recipient],
        reply_to: safeEmail,
        subject: `[Kriri ${safeTopic}] Message from ${safeName}`,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      console.error("Resend contact email failed:", res.status, await res.text());
      return { ok: false, reason: "send_failed" };
    }
    return { ok: true };
  } catch (err) {
    console.error("Resend contact email error:", err.message);
    return { ok: false, reason: "send_failed" };
  }
}

module.exports = {
  sendWelcomeEmail,
  sendAccountDeletedEmail,
  sendTaskAssignedEmail,
  sendMentionEmail,
  sendContactEmail,
  taskUrl,
};
