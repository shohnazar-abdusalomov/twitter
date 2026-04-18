import express from "express";
import pkg from "pg";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

dotenv.config();
const { Pool } = pkg;

const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());

// RATE LIMIT
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
  }),
);

// DB
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// JWT
const generateAccess = (user) =>
  jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "15m" });

const generateRefresh = (user) =>
  jwt.sign(user, process.env.JWT_REFRESH, { expiresIn: "7d" });

// AUTH MIDDLEWARE
const auth = (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) return res.sendStatus(401);

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.sendStatus(403);
  }
};

// ================= AUTH =================

app.post("/signup", async (req, res) => {
  const { name, username, password } = req.body;

  const hash = await bcrypt.hash(password, 10);

  try {
    const user = await pool.query(
      "INSERT INTO users(name, username, password_hash) VALUES($1,$2,$3) RETURNING id, username",
      [name, username, hash],
    );

    res.json(user.rows[0]);
  } catch {
    res.status(400).json({ message: "Username exists" });
  }
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  const user = await pool.query("SELECT * FROM users WHERE username=$1", [
    username,
  ]);

  if (!user.rows.length) return res.sendStatus(404);

  const valid = await bcrypt.compare(password, user.rows[0].password_hash);
  if (!valid) return res.sendStatus(401);

  const payload = { id: user.rows[0].id };

  const accessToken = generateAccess(payload);
  const refreshToken = generateRefresh(payload);

  await pool.query("INSERT INTO refresh_tokens(user_id, token) VALUES($1,$2)", [
    payload.id,
    refreshToken,
  ]);

  res.json({ accessToken, refreshToken });
});

// ================= POSTS =================

app.post("/posts", auth, async (req, res) => {
  const { content } = req.body;

  const post = await pool.query(
    "INSERT INTO posts(user_id, content) VALUES($1,$2) RETURNING *",
    [req.user.id, content],
  );

  res.json(post.rows[0]);
});

app.get("/posts", async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 10;
  const offset = (page - 1) * limit;

  const posts = await pool.query(`
    SELECT posts.*, users.username,
    (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id) AS likes
    FROM posts
    JOIN users ON users.id = posts.user_id
    ORDER BY posts.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `);

  res.json(posts.rows);
});

// ================= LIKE =================

app.post("/like/:id", auth, async (req, res) => {
  try {
    await pool.query("INSERT INTO likes(user_id, post_id) VALUES($1,$2)", [
      req.user.id,
      req.params.id,
    ]);
    res.json({ message: "liked" });
  } catch {
    res.json({ message: "already liked" });
  }
});

app.listen(process.env.PORT, () => console.log("🚀 PRO server running"));
