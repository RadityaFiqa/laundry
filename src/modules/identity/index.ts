import "server-only";

export { authorize, can, type Permission } from "./domain";
export {
  changeRole,
  createEmployee,
  listEmployees,
  listRecentChanges,
  recordActivity,
  resetPassword,
  resetTwoFactor,
  setEmployeeActive,
} from "./employee-service";
export {
  changeOwnPassword,
  changePassword,
  completeLogin,
  type Employee,
  enableTwoFactor,
  getSession,
  getTwoFactorSetup,
  logout,
  recoverLogin,
  startLogin,
} from "./service";
