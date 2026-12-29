const jwt = require("jsonwebtoken");
const User = require("../models/User");

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || typeof authHeader !== "string") {
    return null;
  }
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return null;
  }
  return parts[1];
};

const loadUserFromToken = async (token) => {
  const decoded = jwt.verify(token, process.env.SECRET_KEY);
  if (!decoded || !decoded._id) {
    return null;
  }
  const user = await User.findById(decoded._id).select("_id username isAdmin profilePicture");
  if (!user) {
    return null;
  }
  return {
    id: user._id.toString(),
    _id: user._id,
    username: user.username,
    isAdmin: Boolean(user.isAdmin),
    profilePicture: user.profilePicture || "",
  };
};

const verifyToken = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication token required" });
  }
  try {
    const user = await loadUserFromToken(token);
    if (!user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

const optionalAuth = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    req.user = await loadUserFromToken(token);
  } catch (err) {
    req.user = null;
  }
  return next();
};

module.exports = { verifyToken, optionalAuth };
