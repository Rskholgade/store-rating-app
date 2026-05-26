require("dotenv").config();

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");

async function runSqlFile(connection) {
  const filePath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(filePath, "utf8");
  const parts = sql.split(";").map(function (part) {
    return part.trim();
  });

  for (const part of parts) {
    if (part.length > 0) {
      await connection.query(part);
    }
  }
}

async function saveUser(connection, user) {
  const hashedPassword = await bcrypt.hash(user.password, 10);

  await connection.query(
    `INSERT INTO users (name, email, password, address, role)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       password = VALUES(password),
       address = VALUES(address),
       role = VALUES(role)`,
    [user.name, user.email, hashedPassword, user.address, user.role]
  );

  const [rows] = await connection.query("SELECT id FROM users WHERE email = ?", [
    user.email
  ]);
  return rows[0].id;
}

async function saveStore(connection, store) {
  await connection.query(
    `INSERT INTO stores (name, email, address, owner_id)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       address = VALUES(address),
       owner_id = VALUES(owner_id)`,
    [store.name, store.email, store.address, store.ownerId]
  );

  const [rows] = await connection.query("SELECT id FROM stores WHERE email = ?", [
    store.email
  ]);
  return rows[0].id;
}

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    port: Number(process.env.DB_PORT || 3306),
    multipleStatements: true
  });

  await runSqlFile(connection);

  await saveUser(connection, {
    name: "System Administrator User",
    email: "admin@example.com",
    password: "Admin@123",
    address: "Admin office address",
    role: "admin"
  });

  const normalUserId = await saveUser(connection, {
    name: "Normal Customer Example",
    email: "user@example.com",
    password: "User@123",
    address: "Normal user home address",
    role: "normal"
  });

  const ownerId = await saveUser(connection, {
    name: "Store Owner Example User",
    email: "owner@example.com",
    password: "Owner@123",
    address: "Store owner office address",
    role: "owner"
  });

  const secondUserId = await saveUser(connection, {
    name: "Second Normal Demo User",
    email: "customer@example.com",
    password: "Customer@123",
    address: "Second normal user address",
    role: "normal"
  });

  const groceryId = await saveStore(connection, {
    name: "Green Valley Grocery Store",
    email: "grocery@example.com",
    address: "12 Market Road, Green Valley",
    ownerId: ownerId
  });

  const bookStoreId = await saveStore(connection, {
    name: "City Center Book Store",
    email: "books@example.com",
    address: "55 City Center Main Street",
    ownerId: ownerId
  });

  await connection.query(
     `INSERT INTO ratings (user_id, store_id, rating)
     VALUES (?, ?, ?), (?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating)`,
    [normalUserId, groceryId, 5, secondUserId, bookStoreId, 4]
  );

  await connection.end();

  console.log("Database is ready.");
  console.log("Admin login: admin@example.com / Admin@123");
  console.log("Normal user login: user@example.com / User@123");
  console.log("Store owner login: owner@example.com / Owner@123");
}

main().catch(function (error) {
  console.error(error.message);
  process.exit(1);
});
