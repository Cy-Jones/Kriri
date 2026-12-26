const express = require("express");
const router = express.Router();
const { submitContactForm } = require("../controllers/contact.controller");

// Public endpoint (works for both signed-out visitors on /contact and signed-in users in ContactModal)
router.post("/", submitContactForm);

module.exports = router;
