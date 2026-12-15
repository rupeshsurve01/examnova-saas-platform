const express = require("express")
const { register, login } = require("../controllers/authController")

const router = express.Router()

router.post("/register", register)
// Size the burst by classroom, not client IP: a campus can share one NAT address.
const activeLogins = new Map();
let loginCount = 0;
router.post("/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email) return res.status(400).json({ message: "Email required" });
  if (loginCount >= 768 || (activeLogins.get(email) || 0) >= 3) {
    res.set("Retry-After", "2");
    return res.status(429).json({ message: "Login is busy. Try again shortly." });
  }
  loginCount++;
  activeLogins.set(email, (activeLogins.get(email) || 0) + 1);
  try {
    await login(req, res);
  } finally {
    loginCount--;
    const remaining = activeLogins.get(email) - 1;
    if (remaining) activeLogins.set(email, remaining);
    else activeLogins.delete(email);
  }
})

module.exports = router //Must Write