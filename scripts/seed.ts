import { closeDb, seed, seedOldVisit } from "./seed-data";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production.");
const result = await seed();
await seedOldVisit(result);
console.log(
  `Email: ${result.owner.email}, ${result.email}, ${result.operator.email}\nPassword: ${result.password}\nGoogle Authenticator key for ${result.email}: ${result.secret}`,
);
console.log(`Branches: /s/${result.shop.code}/orders, /s/${result.secondShop.code}/orders`);
console.log(`Tracking page: /t/${result.orders[0]?.trackingCode}`);
await closeDb();
