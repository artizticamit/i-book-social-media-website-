const router = require("express").Router();
const auth = require("../controllers/authController");
const { verifyToken } = require("../middleware/auth");

// Register
router.post("/register", auth.handleRegister);

// Login
router.post("/login", auth.handleLogin);

// Get current authenticated user
router.get("/me", verifyToken, auth.getCurrentUser);

module.exports = router;
