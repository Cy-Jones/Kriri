const { sendContactEmail } = require("../services/email.service");

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const ipHits = new Map();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkRateLimit(ip) {
  const now = Date.now();
  if (ipHits.size > 1000) {
    for (const [key, entry] of ipHits.entries()) {
      if (now - entry.windowStart >= RATE_WINDOW_MS) {
        ipHits.delete(key);
      }
    }
  }

  const key = ip || "unknown";
  const current = ipHits.get(key);
  if (!current || now - current.windowStart >= RATE_WINDOW_MS) {
    ipHits.set(key, { windowStart: now, count: 1 });
    return true;
  }

  if (current.count >= RATE_MAX_REQUESTS) {
    return false;
  }

  current.count += 1;
  return true;
}

function getClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

async function submitContactForm(req, res) {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      error: "Too many messages sent recently. Please wait a few minutes or email support@kriri.app directly.",
    });
  }

  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const rawTopic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "Support";
  const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!rawEmail || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
    return res.status(400).json({ error: "Please provide a valid email address." });
  }

  if (rawName.length > 120) {
    return res.status(400).json({ error: "Name must be 120 characters or fewer." });
  }

  if (rawTopic.length > 80) {
    return res.status(400).json({ error: "Topic must be 80 characters or fewer." });
  }

  if (rawMessage.length < 10) {
    return res.status(400).json({ error: "Please enter at least 10 characters in your message." });
  }

  if (rawMessage.length > 4000) {
    return res.status(400).json({ error: "Message must be 4000 characters or fewer." });
  }

  const authUserId =
    typeof req.auth === "function" ? req.auth()?.userId : req.auth?.userId;

  const result = await sendContactEmail({
    name: rawName || rawEmail,
    email: rawEmail,
    topic: rawTopic || "Support",
    message: rawMessage,
    userId: authUserId || undefined,
  });

  if (!result.ok) {
    if (result.reason === "not_configured") {
      return res.status(503).json({
        error: "Email delivery is currently unavailable. Please email support@kriri.app directly.",
      });
    }
    return res.status(502).json({
      error: "Could not deliver your message right now. Please try again or email support@kriri.app.",
    });
  }

  return res.json({ success: true });
}

module.exports = {
  submitContactForm,
};
