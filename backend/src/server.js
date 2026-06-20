const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const sheetRoutes = require("./routes/sheet.routes");
const ipRoutes = require("./routes/ip.routes");
const ipLinkRoutes = require("./routes/ipLink.routes");
const ipKeyRoutes = require("./routes/ipKey.routes");
const ipinfoKeyRoutes = require("./routes/ipinfokey.routes");
const userAgentRoutes = require("./routes/userAgent.routes");
const myUserAgentRoutes = require("./routes/myUserAgent.routes");

const app = express();

app.use(cors());
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/sheets", sheetRoutes);
app.use("/api/ip", ipRoutes);
app.use("/api/ip-links", ipLinkRoutes);
app.use("/api/ip-keys", ipKeyRoutes);
app.use("/api/ipinfo-keys", ipinfoKeyRoutes);
app.use("/api/user-agents", userAgentRoutes);
app.use("/api/my-user-agents", myUserAgentRoutes);

// Serve React frontend build (dist folder must be at project root)
app.use(express.static(path.join(__dirname, "../dist")));

// Catch-all: send React app for all non-API routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "../dist", "index.html"));
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Prevent full crash on unhandled Prisma panics
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
  // Don't exit — let the server keep running
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
  // Don't exit on non-fatal errors
});