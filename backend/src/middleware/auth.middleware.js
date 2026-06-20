const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. Token missing",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdById: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. User not found",
      });
    }

    // Optional: force a specific account to act as super_admin
    // (useful for converting the current admin without DB migration)
    const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    req.user = {
      ...user,
      role:
        superAdminEmail && String(user.email || "").toLowerCase() === superAdminEmail
          ? "super_admin"
          : user.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized. Invalid or expired token",
    });
  }
};

const allowRoles = (...roles) => {
  return (req, res, next) => {
    const role = req.user?.role;

    // super_admin always allowed
    if (role === "super_admin") return next();

    if (!role || !roles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden. You do not have permission",
      });
    }

    next();
  };
};

module.exports = {
  protect,
  allowRoles,
};