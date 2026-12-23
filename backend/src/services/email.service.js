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

module.exports = {
  sendWelcomeEmail,
  sendAccountDeletedEmail,
  sendTaskAssignedEmail,
  sendMentionEmail,
  taskUrl,
};
