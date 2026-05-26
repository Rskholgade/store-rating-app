const path = require("path");
const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("./db");

const app = express();
const port = process.env.PORT || 3000;
const sessions = {};

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function run(handler) {
  return function (req, res) {
    handler(req, res).catch(function (error) {
      console.error(error);
      res.status(500).json({ message: "Server error" });
    });
  };
}

function cleanUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    address: user.address,
    role: user.role
  };
}

function getToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7);
  }
  return header;
}

function auth(req, res, next) {
  const token = getToken(req);

  if (!token || !sessions[token]) {
    res.status(401).json({ message: "Please login first" });
    return;
  }

  req.token = token;
  req.user = sessions[token];
  next();
}

function allowRoles(roles) {
  return function (req, res, next) {
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: "You do not have access" });
      return;
    }
    next();
  };
}

function isEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "");
}

function isGoodPassword(password) {
  return /^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}$/.test(password || "");
}

function text(value) {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).trim();
}

function checkName(name, errors) {
  if (name.length < 20 || name.length > 60) {
    errors.push("Name must be between 20 and 60 characters");
  }
}

function checkAddress(address, errors) {
  if (address.length === 0 || address.length > 400) {
    errors.push("Address is required and must be less than 400 characters");
  }
}

function checkEmail(email, errors) {
  if (!isEmail(email)) {
    errors.push("Enter a valid email");
  }
}

function checkPassword(password, errors) {
  if (!isGoodPassword(password)) {
    errors.push(
      "Password must be 8-16 characters with one uppercase letter and one special character"
    );
  }
}

function validateUserForm(body, needsPassword) {
  const errors = [];
  const user = {
    name: text(body.name),
    email: text(body.email).toLowerCase(),
    password: text(body.password),
    address: text(body.address),
    role: text(body.role)
  };

  checkName(user.name, errors);
  checkEmail(user.email, errors);
  checkAddress(user.address, errors);

  if (needsPassword) {
    checkPassword(user.password, errors);
  }

  return { errors: errors, user: user };
}

function validateStoreForm(body) {
  const errors = [];
  const store = {
    name: text(body.name),
    email: text(body.email).toLowerCase(),
    address: text(body.address),
    ownerId: body.ownerId ? Number(body.ownerId) : null
  };

  checkName(store.name, errors);
  checkEmail(store.email, errors);
  checkAddress(store.address, errors);

  return { errors: errors, store: store };
}

function addLikeFilter(where, values, column, value) {
  const cleanValue = text(value);

  if (cleanValue) {
    where.push(column + " LIKE ?");
    values.push("%" + cleanValue + "%");
  }
}

function orderBy(query, allowed, defaultColumn) {
  const sortBy = text(query.sortBy);
  const sortOrder = text(query.sortOrder).toLowerCase() === "desc" ? "DESC" : "ASC";
  const column = allowed[sortBy] || defaultColumn;

  return " ORDER BY " + column + " " + sortOrder;
}

function duplicateEmail(error, res) {
  if (error.code === "ER_DUP_ENTRY") {
    res.status(400).json({ message: "Email already exists" });
    return true;
  }
  return false;
}

app.post(
  "/api/signup",
  run(async function (req, res) {
    const result = validateUserForm(req.body, true);

    if (result.errors.length > 0) {
      res.status(400).json({ message: result.errors.join(", ") });
      return;
    }

    const hashedPassword = await bcrypt.hash(result.user.password, 10);

    try {
      await db.query(
        `INSERT INTO users (name, email, password, address, role)
         VALUES (?, ?, ?, ?, 'normal')`,
        [result.user.name, result.user.email, hashedPassword, result.user.address]
      );
      res.status(201).json({ message: "Signup successful" });
    } catch (error) {
      if (!duplicateEmail(error, res)) {
        throw error;
      }
    }
  })
);

app.post(
  "/api/login",
  run(async function (req, res) {
    const email = text(req.body.email).toLowerCase();
    const password = text(req.body.password);

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);

    if (rows.length === 0) {
      res.status(400).json({ message: "Wrong email or password" });
      return;
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      res.status(400).json({ message: "Wrong email or password" });
      return;
    }

    const token = crypto.randomBytes(30).toString("hex");
    sessions[token] = cleanUser(user);

    res.json({ token: token, user: sessions[token] });
  })
);

app.post("/api/logout", auth, function (req, res) {
  delete sessions[req.token];
  res.json({ message: "Logged out" });
});

app.get("/api/me", auth, function (req, res) {
  res.json({ user: req.user });
});

app.put(
  "/api/password",
  auth,
  run(async function (req, res) {
    const newPassword = text(req.body.password);
    const errors = [];
    checkPassword(newPassword, errors);

    if (errors.length > 0) {
      res.status(400).json({ message: errors.join(", ") });
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.query("UPDATE users SET password = ? WHERE id = ?", [
      hashedPassword,
      req.user.id
    ]);

    res.json({ message: "Password updated" });
  })
);

app.get(
  "/api/admin/dashboard",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const [[userCount]] = await db.query("SELECT COUNT(*) AS total FROM users");
    const [[storeCount]] = await db.query("SELECT COUNT(*) AS total FROM stores");
    const [[ratingCount]] = await db.query("SELECT COUNT(*) AS total FROM ratings");

    res.json({
      users: userCount.total,
      stores: storeCount.total,
      ratings: ratingCount.total
    });
  })
);

app.post(
  "/api/admin/users",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const result = validateUserForm(req.body, true);
    const allowedRoles = ["admin", "normal", "owner"];

    if (!allowedRoles.includes(result.user.role)) {
      result.errors.push("Role must be admin, normal, or owner");
    }

    if (result.errors.length > 0) {
      res.status(400).json({ message: result.errors.join(", ") });
      return;
    }

    const hashedPassword = await bcrypt.hash(result.user.password, 10);

    try {
      const [insertResult] = await db.query(
        `INSERT INTO users (name, email, password, address, role)
         VALUES (?, ?, ?, ?, ?)`,
        [
          result.user.name,
          result.user.email,
          hashedPassword,
          result.user.address,
          result.user.role
        ]
      );

      res.status(201).json({ message: "User added", id: insertResult.insertId });
    } catch (error) {
      if (!duplicateEmail(error, res)) {
        throw error;
      }
    }
  })
);

app.get(
  "/api/admin/users",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const where = [];
    const values = [];

    addLikeFilter(where, values, "u.name", req.query.name);
    addLikeFilter(where, values, "u.email", req.query.email);
    addLikeFilter(where, values, "u.address", req.query.address);

    if (text(req.query.role)) {
      where.push("u.role = ?");
      values.push(text(req.query.role));
    }

    let sql = `
      SELECT
        u.id,
        u.name,
        u.email,
        u.address,
        u.role,
        IFNULL(ROUND(AVG(r.rating), 1), 0) AS rating
      FROM users u
      LEFT JOIN stores s ON s.owner_id = u.id
      LEFT JOIN ratings r ON r.store_id = s.id
    `;

    if (where.length > 0) {
      sql += " WHERE " + where.join(" AND ");
    }

    sql += " GROUP BY u.id, u.name, u.email, u.address, u.role";
    sql += orderBy(
      req.query,
      {
        name: "u.name",
        email: "u.email",
        address: "u.address",
        role: "u.role"
      },
      "u.name"
    );

    const [rows] = await db.query(sql, values);
    res.json(rows);
  })
);

app.get(
  "/api/admin/users/:id",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const [rows] = await db.query(
      "SELECT id, name, email, address, role FROM users WHERE id = ?",
      [req.params.id]
    );

    if (rows.length === 0) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    const user = rows[0];

    if (user.role === "owner") {
      const [[ratingRow]] = await db.query(
        `SELECT IFNULL(ROUND(AVG(r.rating), 1), 0) AS rating
         FROM stores s
         LEFT JOIN ratings r ON r.store_id = s.id
         WHERE s.owner_id = ?`,
        [user.id]
      );
      user.rating = ratingRow.rating;
    }

    res.json(user);
  })
);

app.post(
  "/api/admin/stores",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const result = validateStoreForm(req.body);

    if (result.store.ownerId) {
      const [owners] = await db.query(
        "SELECT id FROM users WHERE id = ? AND role = 'owner'",
        [result.store.ownerId]
      );

      if (owners.length === 0) {
        result.errors.push("Store owner must be a user with owner role");
      }
    }

    if (result.errors.length > 0) {
      res.status(400).json({ message: result.errors.join(", ") });
      return;
    }

    try {
      const [insertResult] = await db.query(
        `INSERT INTO stores (name, email, address, owner_id)
         VALUES (?, ?, ?, ?)`,
        [
          result.store.name,
          result.store.email,
          result.store.address,
          result.store.ownerId
        ]
      );

      res.status(201).json({ message: "Store added", id: insertResult.insertId });
    } catch (error) {
      if (!duplicateEmail(error, res)) {
        throw error;
      }
    }
  })
);

app.get(
  "/api/admin/stores",
  auth,
  allowRoles(["admin"]),
  run(async function (req, res) {
    const where = [];
    const values = [];

    addLikeFilter(where, values, "s.name", req.query.name);
    addLikeFilter(where, values, "s.email", req.query.email);
    addLikeFilter(where, values, "s.address", req.query.address);

    let sql = `
      SELECT
        s.id,
        s.name,
        s.email,
        s.address,
        u.name AS ownerName,
        IFNULL((SELECT ROUND(AVG(rating), 1) FROM ratings WHERE store_id = s.id), 0) AS rating
      FROM stores s
      LEFT JOIN users u ON u.id = s.owner_id
    `;

    if (where.length > 0) {
      sql += " WHERE " + where.join(" AND ");
    }

    sql += orderBy(
      req.query,
      {
        name: "s.name",
        email: "s.email",
        address: "s.address",
        rating: "rating"
      },
      "s.name"
    );

    const [rows] = await db.query(sql, values);
    res.json(rows);
  })
);

app.get(
  "/api/stores",
  auth,
  allowRoles(["normal"]),
  run(async function (req, res) {
    const search = text(req.query.search);
    const values = [req.user.id];

    let sql = `
      SELECT
        s.id,
        s.name,
        s.address,
        IFNULL((SELECT ROUND(AVG(rating), 1) FROM ratings WHERE store_id = s.id), 0) AS overallRating,
        (SELECT rating FROM ratings WHERE store_id = s.id AND user_id = ?) AS userRating
      FROM stores s
    `;

    if (search) {
      sql += " WHERE s.name LIKE ? OR s.address LIKE ?";
      values.push("%" + search + "%", "%" + search + "%");
    }

    sql += orderBy(
      req.query,
      {
        name: "s.name",
        address: "s.address",
        rating: "overallRating",
        userRating: "userRating"
      },
      "s.name"
    );

    const [rows] = await db.query(sql, values);
    res.json(rows);
  })
);

app.post(
  "/api/stores/:id/rating",
  auth,
  allowRoles(["normal"]),
  run(async function (req, res) {
    const storeId = Number(req.params.id);
    const rating = Number(req.body.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ message: "Rating must be between 1 and 5" });
      return;
    }

    const [stores] = await db.query("SELECT id FROM stores WHERE id = ?", [storeId]);

    if (stores.length === 0) {
      res.status(404).json({ message: "Store not found" });
      return;
    }

    await db.query(
      `INSERT INTO ratings (user_id, store_id, rating)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating)`,
      [req.user.id, storeId, rating]
    );

    res.json({ message: "Rating saved" });
  })
);

app.get(
  "/api/owner/dashboard",
  auth,
  allowRoles(["owner"]),
  run(async function (req, res) {
    const [stores] = await db.query(
      `SELECT
        s.id,
        s.name,
        s.address,
        IFNULL((SELECT ROUND(AVG(rating), 1) FROM ratings WHERE store_id = s.id), 0) AS rating
       FROM stores s
       WHERE s.owner_id = ?
       ORDER BY s.name ASC`,
      [req.user.id]
    );

    const [[averageRow]] = await db.query(
      `SELECT IFNULL(ROUND(AVG(r.rating), 1), 0) AS averageRating
       FROM stores s
       LEFT JOIN ratings r ON r.store_id = s.id
       WHERE s.owner_id = ?`,
      [req.user.id]
    );

    const [ratings] = await db.query(
      `SELECT
        r.rating,
        r.updated_at,
        u.name AS userName,
        u.email AS userEmail,
        s.name AS storeName
       FROM ratings r
       JOIN users u ON u.id = r.user_id
       JOIN stores s ON s.id = r.store_id
       WHERE s.owner_id = ?
       ORDER BY r.updated_at DESC`,
      [req.user.id]
    );

    res.json({
      stores: stores,
      averageRating: averageRow.averageRating,
      ratings: ratings
    });
  })
);

app.get("*", function (req, res) {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, function () {
  console.log("Server running on http://localhost:" + port);
});
