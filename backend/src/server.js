const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const sheetRoutes = require("./routes/sheet.routes");
const ipRoutes = require("./routes/ip.routes");
const ipLinkRoutes = require("./routes/ipLink.routes");
const ipKeyRoutes = require("./routes/ipKey.routes");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Excel Sheet Management Backend API is running");
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/sheets", sheetRoutes);
app.use("/api/ip", ipRoutes);
app.use("/api/ip-links", ipLinkRoutes);
app.use("/api/ip-keys", ipKeyRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});