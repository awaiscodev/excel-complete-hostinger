const bcrypt = require("bcrypt");
const prisma = require("../config/prisma");

const getProfile = async (req, res) => {
  try {
    // Include the saved plain password so the profile popup can show previous data.
    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { passwordPlain: true },
    });

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully.",
      user: { ...req.user, passwordPlain: dbUser?.passwordPlain || "" },
    });
  } catch (error) {
    console.error("Get Profile Error:", error);

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully.",
      user: req.user,
    });
  }
};

const getAllUsers = async (req, res) => {
  try {
    // Users page should show only normal users, not admin accounts.
    // Super admin sees all users; an admin only sees the users they created.
    const usersWhere =
      req.user.role === "super_admin"
        ? { role: "user" }
        : { role: "user", createdById: req.user.id };

    const users = await prisma.user.findMany({
      where: usersWhere,
      select: {
        id: true,
        name: true,
        email: true,
        passwordPlain: true,
        role: true,
        createdById: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      users,
    });
  } catch (error) {
    console.error("Get Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch users. Please try again.",
    });
  }
};

const createUserByAdmin = async (req, res) => {
  try {
    const { name, emailPrefix, password, role } = req.body;
    const email = `${emailPrefix}@gmail.com`;

    if (!name || !emailPrefix || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter full name, email username, and password.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const desiredRole = String(role || "user").toLowerCase();

    // Role policy:
    // - super_admin can create admin + user
    // - admin can ONLY create user
    const finalRole =
      req.user.role === "super_admin" && desiredRole === "admin" ? "admin" : "user";

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        passwordPlain: password,
        role: finalRole,
        createdById: req.user.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdById: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      user,
    });
  } catch (error) {
    console.error("Create User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create user. Please try again.",
    });
  }
};

const updateUserByAdmin = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { name, emailPrefix, password } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid user selected.",
      });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (targetUser.role === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super admin profile can only be updated from the profile menu.",
      });
    }

    if (req.user.role !== "super_admin" && targetUser.role !== "user") {
      return res.status(403).json({
        success: false,
        message: "Only super admin can edit admin accounts.",
      });
    }

    const updateData = {};

    if (name) updateData.name = name.trim();

    if (emailPrefix) {
      const email = `${String(emailPrefix).trim().toLowerCase().replace(/@.*$/, "")}@gmail.com`;
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser && existingUser.id !== userId) {
        return res.status(409).json({
          success: false,
          message: "A user with this email already exists.",
        });
      }
      updateData.email = email;
    }

    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters long.",
        });
      }

      updateData.password = await bcrypt.hash(password, 10);
      updateData.passwordPlain = password;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdById: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Account updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Update User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update account. Please try again.",
    });
  }
};

const deleteUserByAdmin = async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid user selected.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super admin cannot be deleted.",
      });
    }

    if (req.user.role !== "super_admin" && user.role !== "user") {
      return res.status(403).json({
        success: false,
        message: "Only super admin can delete admin accounts.",
      });
    }

    await prisma.user.delete({
      where: { id: userId },
    });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    console.error("Delete User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete user. Please try again.",
    });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const updateData = {};

    if (name) updateData.name = name;

    if (email) {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser && existingUser.id !== req.user.id) {
        return res.status(409).json({
          success: false,
          message: "This email address is already in use.",
        });
      }

      updateData.email = email;
    }

    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters long.",
        });
      }

      updateData.password = await bcrypt.hash(password, 10);
      updateData.passwordPlain = password;
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Update Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile. Please try again.",
    });
  }
};

// Super admin audit: which admin created users, uploaded sheets, and granted sheet access
const getAdminAuditReport = async (req, res) => {
  try {
    if (req.user.role !== "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Only super admin can view admin audit report.",
      });
    }

    // The super admin is identified by SUPER_ADMIN_EMAIL, not by a stored DB role,
    // so we normalize the role here so it always sorts to the top and shows no edit/delete.
    const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const admins = (
      await prisma.user.findMany({
        where: { role: { in: ["super_admin", "admin"] } },
        select: {
          id: true,
          name: true,
          email: true,
          passwordPlain: true,
          role: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      })
    ).map((a) => ({
      ...a,
      role:
        a.email && a.email.toLowerCase() === superAdminEmail
          ? "super_admin"
          : a.role,
    }));

    admins.sort((a, b) => {
      if (a.role === "super_admin" && b.role !== "super_admin") return -1;
      if (a.role !== "super_admin" && b.role === "super_admin") return 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const adminIds = admins.map((a) => a.id);

    const createdUsers = await prisma.user.findMany({
      where: { createdById: { in: adminIds } },
      select: {
        id: true,
        name: true,
        email: true,
        passwordPlain: true,
        role: true,
        createdById: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const uploadedSheets = await prisma.sheet.findMany({
      where: { uploadedBy: { in: adminIds } },
      select: {
        id: true,
        name: true,
        fileName: true,
        uploadedBy: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const sheetAccessGranted = await prisma.sheetAccess.findMany({
      where: { grantedById: { in: adminIds } },
      select: {
        id: true,
        sheetId: true,
        userId: true,
        grantedById: true,
        createdAt: true,
        sheet: {
          select: {
            id: true,
            name: true,
            fileName: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const untrackedSheetAccess = await prisma.sheetAccess.findMany({
      where: { grantedById: null },
      select: {
        id: true,
        sheetId: true,
        userId: true,
        createdAt: true,
        sheet: {
          select: {
            id: true,
            name: true,
            fileName: true,
            uploadedBy: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const report = admins.map((admin) => {
      const users = createdUsers.filter((u) => u.createdById === admin.id);
      const sheets = uploadedSheets.filter((s) => s.uploadedBy === admin.id);
      const accessGranted = sheetAccessGranted.filter((a) => a.grantedById === admin.id);
      const untrackedAccess = untrackedSheetAccess.filter((a) => a.sheet?.uploadedBy === admin.id);

      return {
        admin,
        usersCreated: users,
        sheetsUploaded: sheets,
        sheetAccessGranted: accessGranted,
        untrackedSheetAccess: untrackedAccess,
        counts: {
          usersCreated: users.length,
          sheetsUploaded: sheets.length,
          sheetAccessGranted: accessGranted.length,
          untrackedSheetAccess: untrackedAccess.length,
        },
      };
    });

    return res.status(200).json({
      success: true,
      message: "Admin audit report fetched successfully.",
      totalAdmins: admins.filter((a) => a.role !== "super_admin").length,
      report,
    });
  } catch (error) {
    console.error("Admin Audit Report Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch admin audit report.",
    });
  }
};

module.exports = {
  getProfile,
  getAllUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
  updateMyProfile,
  getAdminAuditReport,
};
