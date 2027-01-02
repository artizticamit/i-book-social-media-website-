const User = require("../models/User");
const bcrypt = require("bcrypt");
const validator = require("validator");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { toPrivateUser } = require("../utils/sanitizeUser");

let googleClient = null;
const getGoogleClient = () => {
  if (!googleClient) {
    googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
};

const createToken = (_id) => {
  return jwt.sign({ _id }, process.env.SECRET_KEY, { expiresIn: "7d" });
};

const buildBaseUsername = (name, email) => {
  const source = name || (email ? email.split("@")[0] : "user");
  const cleaned = String(source)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 14);
  return cleaned.length >= 3 ? cleaned : `user${cleaned}`;
};

const generateUniqueUsername = async (name, email) => {
  const base = buildBaseUsername(name, email);
  const exists = await User.exists({ username: base });
  if (!exists) return base;

  for (let i = 0; i < 10; i += 1) {
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const candidate = `${base.slice(0, 20 - suffix.length)}${suffix}`;
    // eslint-disable-next-line no-await-in-loop
    const taken = await User.exists({ username: candidate });
    if (!taken) return candidate;
  }

  return `user${Date.now().toString().slice(-10)}`;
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
    if (!user.password) {
      return res.status(400).json("This account uses Google Sign-In. Please continue with Google.");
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

const handleGoogleLogin = async (req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(503).json("Google Sign-In is not configured on the server");
    }

    const credential = typeof req.body.credential === "string" ? req.body.credential.trim() : "";
    if (!credential) {
      return res.status(400).json("Google credential token is required");
    }

    const ticket = await getGoogleClient().verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    const payload = ticket.getPayload();

    if (!payload || !payload.sub || !payload.email || !payload.email_verified) {
      return res.status(401).json("Google account email could not be verified");
    }

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const picture = typeof payload.picture === "string" ? payload.picture : "";

    let user = await User.findOne({ googleId });

    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        user.googleId = googleId;
        if (!user.profilePicture && picture) {
          user.profilePicture = picture;
        }
        await user.save();
      } else {
        const username = await generateUniqueUsername(payload.name, email);
        user = await User.create({
          username,
          email,
          googleId,
          authProvider: "google",
          profilePicture: picture,
        });
      }
    }

    const token = createToken(user._id);
    return res.status(200).json({
      user: toPrivateUser(user),
      token,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json("An account with this Google profile already exists. Please try again.");
    }
    console.error("Google login error:", err.message);
    return res.status(401).json("Invalid or expired Google credential");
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

module.exports = { handleRegister, handleLogin, handleGoogleLogin, getCurrentUser };
