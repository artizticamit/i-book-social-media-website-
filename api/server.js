const express = require("express");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const morgan = require("morgan");
const multer = require("multer");

const userRoute = require("./routes/users");
const authRoute = require("./routes/auth");
const postRoute = require("./routes/posts");
const groupRoute = require("./routes/group");
const searchRoute = require("./routes/search");
const messageRoute = require("./routes/messages");
const { verifyToken } = require("./middleware/auth");
const { initSocket } = require("./socket");

dotenv.config();

const requiredEnvVars = ["MONGO_URL", "SECRET_KEY"];
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

const app = express();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "public", "images", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

// Security & core middleware (must precede routes)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim())
  : ["http://localhost:3000"];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("common"));

// Static assets & uploaded images
app.use("/images", express.static(path.join(__dirname, "public", "images")));

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// API routes
app.use("/api/user", userRoute);
app.use("/api/auth", authRoute);
app.use("/api/posts", postRoute);
app.use("/api/group", groupRoute);
app.use("/api/search", searchRoute);
app.use("/api/messages", messageRoute);

// Hardened image upload endpoint
const ALLOWED_MIME_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype];
    if (!ext) {
      return cb(new Error("Only JPEG, PNG, WebP, and GIF images are allowed"));
    }
    return cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      return cb(new Error("Only JPEG, PNG, WebP, and GIF images are allowed"));
    }
    return cb(null, true);
  },
});

app.post("/api/upload", verifyToken, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }
    return res.status(200).json({
      message: "File uploaded successfully",
      filename: `uploads/${req.file.filename}`,
    });
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 8000;
const server = http.createServer(app);
initSocket(server, allowedOrigins);

mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    console.log("Connected to MongoDB");
    server.listen(PORT, () => {
      console.log(`Server started at port: ${PORT}`);
    });
  })
  .catch((err) => {
    const serverErrors = err.reason?.servers
      ? [...err.reason.servers.entries()]
          .filter(([, desc]) => desc?.error)
          .map(([addr, desc]) => {
            const e = desc.error;
            const detail = e.message || e.code || e.name;
            return `${addr}: ${detail}`;
          })
          .join("; ")
      : "";
    const reason =
      err.message ||
      serverErrors ||
      err.code ||
      err.name ||
      "Unknown connection error";
    console.error("Failed to connect to MongoDB:", reason);
    process.exit(1);
  });
