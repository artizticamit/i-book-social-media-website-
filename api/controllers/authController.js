const User = require("../models/User");
const bcrypt = require("bcrypt");
const validator = require("validator");
const jwt = require("jsonwebtoken");
const { toPrivateUser } = require("../utils/sanitizeUser");

const createToken = (_id) => {
  return jwt.sign({ _id }, process.env.SECRET_KEY, { expiresIn: "7d" });
};

const handleRegister = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!email || !password || !username) {
      return res.status(400).json("All fields must be filled");
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json("Email is not valid");
    }
    if (username.length < 3 || username.length > 20) {
      return res.status(400).json("Username must be between 3 and 20 characters");
    }
    if (password.length < 6) {
      return res.status(400).json("Password must be at least 6 characters");
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(409).json("Email already in use");
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(409).json("Username already taken");
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      username,
      email,
      password: hashedPassword,
    });

    const user = await newUser.save();
    const token = createToken(user._id);

    return res.status(201).json({
      user: toPrivateUser(user),
      token,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json("Email or username already exists");
    }
    console.error("Register error:", err.message);
    return res.status(500).json("Failed to register user");
  }
};

const handleLogin = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json("All fields must be filled");
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json("Invalid email or password");
    }

    const validated = await bcrypt.compare(password, user.password);
    if (!validated) {
      return res.status(401).json("Invalid email or password");
    }

    const token = createToken(user._id);

    return res.status(200).json({
      user: toPrivateUser(user),
      token,
    });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json("Failed to log in");
  }
};

const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json("User not found");
    }
    return res.status(200).json(toPrivateUser(user));
  } catch (err) {
    console.error("Get current user error:", err.message);
    return res.status(500).json("Failed to load current user");
  }
};

module.exports = { handleRegister, handleLogin, getCurrentUser };
