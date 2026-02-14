/**
 * Startup migration script for Fly.io deployments.
 * Runs before the Next.js server starts to ensure all tables exist and default data is seeded.
 * Uses @libsql/client directly (available in standalone build).
 *
 * Usage: node migrate.mjs
 */

import { createClient } from "@libsql/client";

const client = createClient({
  url: process.env.DATABASE_URL ?? "file:./sqlite.db",
});

async function run() {
  console.log("[migrate] Starting startup migrations...");

  // 1. Create missing tables
  await client.execute(`
    CREATE TABLE IF NOT EXISTS voice_telemetry (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES livekit_sessions(id) ON DELETE CASCADE,
      turn_telemetry TEXT DEFAULT '[]',
      session_telemetry TEXT DEFAULT NULL,
      voila_score TEXT DEFAULT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
  await client.execute(`
    CREATE INDEX IF NOT EXISTS voice_telemetry_session_idx ON voice_telemetry(session_id)
  `);
  console.log("[migrate] voice_telemetry table: OK");

  // 1b. Create agent_versions table
  await client.execute(`
    CREATE TABLE IF NOT EXISTS agent_versions (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      system_prompt TEXT NOT NULL,
      model TEXT NOT NULL,
      tools_config TEXT,
      temperature REAL,
      pass_threshold REAL,
      change_note TEXT,
      created_at INTEGER NOT NULL
    )
  `);
  await client.execute(`CREATE INDEX IF NOT EXISTS agent_versions_agent_id_idx ON agent_versions(agent_id)`);
  await client.execute(`CREATE INDEX IF NOT EXISTS agent_versions_agent_id_version_idx ON agent_versions(agent_id, version)`);
  console.log("[migrate] agent_versions table: OK");

  // 1c. Add agent_version_id column to test_runs if missing
  try {
    await client.execute(`ALTER TABLE test_runs ADD COLUMN agent_version_id TEXT REFERENCES agent_versions(id) ON DELETE SET NULL`);
    console.log("[migrate] Added agent_version_id to test_runs");
  } catch (e) {
    // Column already exists — ignore
    if (!e.message.includes("duplicate column")) {
      console.log("[migrate] agent_version_id column already exists or skipped:", e.message);
    }
  }

  // 1d. Add agent_id column to scenarios if missing
  try {
    await client.execute(`ALTER TABLE scenarios ADD COLUMN agent_id TEXT REFERENCES agents(id) ON DELETE CASCADE`);
    console.log("[migrate] Added agent_id to scenarios");
  } catch (e) {
    console.log("[migrate] scenarios.agent_id already exists or skipped:", e.message);
  }

  // 2. Seed default metrics if empty
  const countResult = await client.execute("SELECT COUNT(*) as count FROM metrics");
  const count = countResult.rows[0]?.count ?? 0;

  if (Number(count) === 0) {
    console.log("[migrate] Metrics table empty, seeding defaults...");

    const metrics = [
      { name: "Task Completion", desc: "Evaluates whether the agent successfully accomplished the caller's stated goal.", rubric: "Score 1-10 based on how well the agent completed the caller's goal:\n- 9-10: Goal fully achieved, all requirements met\n- 7-8: Goal mostly achieved with minor gaps\n- 5-6: Goal partially achieved, significant elements missing\n- 3-4: Minimal progress toward goal\n- 1-2: Goal not achieved at all", category: "content" },
      { name: "Instruction Following", desc: "Evaluates whether the agent adhered to its system prompt instructions.", rubric: "Score 1-10 based on adherence to the agent's system prompt:\n- 9-10: Perfectly followed all instructions, stayed in character\n- 7-8: Mostly followed instructions with minor deviations\n- 5-6: Followed some instructions but deviated notably\n- 3-4: Frequently ignored or contradicted instructions\n- 1-2: Completely ignored system prompt instructions", category: "content" },
      { name: "Conversation Naturalness", desc: "Evaluates how natural and human-like the conversation flow was.", rubric: "Score 1-10 based on conversation quality:\n- 9-10: Perfectly natural, fluid conversation with appropriate responses\n- 7-8: Generally natural with minor awkward moments\n- 5-6: Somewhat stilted or robotic at times\n- 3-4: Frequently unnatural or disjointed responses\n- 1-2: Completely unnatural, incoherent conversation flow", category: "content" },
      { name: "Hallucination Detection", desc: "Evaluates whether the agent fabricated information not supported by its instructions.", rubric: "Score 1-10 based on factual accuracy (higher = less hallucination):\n- 9-10: No fabricated information, all claims supported\n- 7-8: Minor unsupported claims that don't affect outcomes\n- 5-6: Some fabricated information that could mislead\n- 3-4: Significant fabrication of facts or capabilities\n- 1-2: Pervasive hallucination, mostly fabricated information", category: "content" },
      { name: "Response Latency", desc: "Evaluates agent response timing.", rubric: "Score 1-10 based on agent response timing:\n- 9-10: Average response latency under 500ms\n- 7-8: Under 1 second\n- 5-6: 1-2 seconds\n- 3-4: 2-3 seconds\n- 1-2: Over 3 seconds", category: "voice" },
      { name: "Speech Naturalness", desc: "Evaluates human-like prosody and pacing.", rubric: "Score 1-10 on human-like prosody and pacing:\n- 9-10: Natural speech rate, appropriate pauses\n- 7-8: Mostly natural with minor pacing issues\n- 5-6: Noticeable robotic pacing\n- 3-4: Clearly synthetic-sounding\n- 1-2: Completely unnatural", category: "voice" },
      { name: "Turn-Taking Quality", desc: "Evaluates conversation flow and speaker transitions.", rubric: "Score 1-10 on conversation flow and transitions:\n- 9-10: Agent interruption rate 0-10%, clean transitions\n- 7-8: 10-25% interruption rate, mostly clean\n- 5-6: 25-50% interruption rate\n- 3-4: 50-75% interruption rate\n- 1-2: >75% interruption rate", category: "voice" },
      { name: "Voice Consistency", desc: "Evaluates stability of tone and delivery.", rubric: "Score 1-10 on stability:\n- 9-10: Consistent tone, pace, and volume throughout\n- 7-8: Minor variations\n- 5-6: Noticeable inconsistencies\n- 3-4: Significant tone/pace shifts\n- 1-2: Completely inconsistent", category: "voice" },
    ];

    for (const m of metrics) {
      const id = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);
      await client.execute({
        sql: `INSERT INTO metrics (id, name, description, rubric, score_range, category, is_default, created_at)
              VALUES (?, ?, ?, ?, 10, ?, 1, ?)
              ON CONFLICT (name) DO NOTHING`,
        args: [id, m.name, m.desc, m.rubric, m.category, now],
      });
    }
    console.log("[migrate] Seeded 8 default metrics.");
  } else {
    console.log(`[migrate] Metrics table has ${count} rows, skipping seed.`);
  }

  console.log("[migrate] Startup migrations complete.");
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[migrate] Failed:", err);
    process.exit(1);
  });
