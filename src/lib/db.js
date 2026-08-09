import dns from "dns";
import pkg from "pg";
const { Pool } = pkg;

// Override DNS servers to bypass the broken/unstable local default server (203.192.217.2)
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
  console.log("ℹ️  DNS resolvers set to Google/Cloudflare (8.8.8.8, 1.1.1.1)");
} catch (e) {
  console.warn("⚠️  Could not set custom DNS servers:", e.message);
}

// ─── Try primary connection string, fallback to direct URL ────────────────────
const primaryURL = process.env.DATABASE_URL;
const directURL  = process.env.DATABASE_DIRECT_URL;

function makePool(connectionString, label) {
  return new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 15000,
  });
}

let pool = makePool(primaryURL, "SESSION POOLER");
let poolLabel = "SESSION POOLER";

// ─── Startup connection test — auto-fallback to direct URL ────────────────────
(async () => {
  try {
    const res = await pool.query("SELECT NOW()");
    console.log(`✅ DB CONNECTED (${poolLabel}):`, res.rows[0].now);
  } catch (err) {
    console.error(`❌ DB FAILED (${poolLabel}): ${err.message} [${err.code}]`);

    if (directURL && directURL !== primaryURL) {
      console.log("🔄 Retrying with DIRECT connection URL...");
      pool = makePool(directURL, "DIRECT");
      poolLabel = "DIRECT";
      try {
        const res2 = await pool.query("SELECT NOW()");
        console.log(`✅ DB CONNECTED (${poolLabel}):`, res2.rows[0].now);
      } catch (err2) {
        console.error(`❌ DB FAILED (${poolLabel}): ${err2.message} [${err2.code}]`);
        console.error("💡 Check Supabase dashboard → Settings → Database → Network Restrictions (add your IP)");
      }
    }
  }
})();

// ─── sql tagged-template shim ──────────────────────────────────────────────────
function sql(strings, ...values) {
  let text = "";
  const params = [];

  strings.forEach((str, i) => {
    text += str;
    if (i < values.length) {
      const val = values[i];
      if (val && val.__isSqlJson) {
        params.push(JSON.stringify(val.data));
      } else {
        params.push(val);
      }
      text += `$${params.length}`;
    }
  });

  return pool.query(text, params);
}

sql.json = (data) => ({ __isSqlJson: true, data });

export default sql;
