import pkg from "pg";
const { Pool } = pkg;

export const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "twitter_clone",
  password: "password",
  port: 5432,
});
