import "server-only";

export { fillMessage, type MessageValues, PACKAGE_MESSAGE } from "./domain";
export {
  getShop,
  getShopSettings,
  updateFeedbackSettings,
  updateShopMessages,
  updateShopProfile,
} from "./service";
