import { closeDb, seed } from "./seed-data";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production.");
const result = await seed();
console.log(
  `Email: ${result.email}, ${result.owner.email}, ${result.operator.email}\nPassword: ${result.password}\nGoogle Authenticator key: ${result.secret}`,
);
console.log(`Tracking page: /t/${result.orders[0]?.trackingCode}`);
await closeDb();
