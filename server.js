import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "12mb" }));
app.use(express.static(__dirname));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "Smart Teaching AI", aiConfigured: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/teach", async (req, res) => {
  try {
    const { subject, topic, grade = "Class 6–8", language = "Hindi" } = req.body || {};
    if (!topic || typeof topic !== "string" || topic.trim().length > 300) {
      return res.status(400).json({ error: "कृपया 1 से 300 अक्षरों का टॉपिक लिखें।" });
    }
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: "AI अभी configure नहीं है। Render में OPENAI_API_KEY environment variable जोड़ें।" });
    }
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You are Smart Teaching AI, a careful, encouraging teacher. Return valid JSON only with keys: intro, concept, steps, example, diagram, quiz, animation. Each value must be a clear student-friendly explanation in the requested language. steps should be numbered. quiz should contain 4 questions and their short answer hints. diagram should describe a simple text flow diagram. Never invent facts; state uncertainty when needed. Adapt exactly to the student's grade." },
        { role: "user", content: `Teach this topic. Subject: ${String(subject || "General").slice(0,40)}. Topic: ${topic.trim()}. Level: ${String(grade).slice(0,40)}. Language: ${String(language).slice(0,30)}.` }
      ]
    });
    const raw = response.choices?.[0]?.message?.content;
    if (!raw) throw new Error("AI ने खाली उत्तर दिया।");
    const lesson = JSON.parse(raw);
    const keys = ["intro", "concept", "steps", "example", "diagram", "quiz", "animation"];
    for (const key of keys) if (typeof lesson[key] !== "string") lesson[key] = String(lesson[key] ?? "");
    res.json({ lesson });
  } catch (err) {
    console.error("teach error:", err?.message || err);
    res.status(500).json({ error: "AI lesson तैयार नहीं हो सका। कृपया थोड़ी देर बाद फिर कोशिश करें।" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Smart Teaching AI running on ${port}`));
