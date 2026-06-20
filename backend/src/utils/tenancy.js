// Helpers for per-admin data isolation (multi-tenancy).
//
// Every record is "owned" by an admin:
//   - admins / super_admin own their own data (their own id)
//   - a normal user inherits the admin that created them (createdById)
//   - fallback to the user's own id when no creator is recorded
const isAdminLike = (user) =>
  user && (user.role === "admin" || user.role === "ADMIN" || user.role === "super_admin");

const isSuperAdmin = (user) => Boolean(user) && user.role === "super_admin";

const getOwnerAdminId = (user) => {
  if (!user) return null;
  if (isAdminLike(user)) return user.id;
  return user.createdById || user.id;
};

module.exports = { isAdminLike, isSuperAdmin, getOwnerAdminId };
