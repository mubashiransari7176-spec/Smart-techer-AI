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
                { role: "system", content: "You are Smart Teaching AI, an expert and careful teacher for Mathematics, Physics, Chemistry and Biology. Teach the exact topic requested; do not give generic filler. Return valid JSON only with keys intro, concept, steps, example, diagram, quiz, animation. All explanations must use the requested language and match the student level. intro and concept: clear, accurate explanations with definitions. steps: numbered step-by-step teaching. example: at least one worked or real-world example, with calculations where relevant. diagram: an object with title and nodes; nodes must be an array of 3 to 5 objects, each with label and detail, arranged in a logical topic-specific sequence or structure. For example, photosynthesis should show sunlight, water and carbon dioxide, chlorophyll, glucose and oxygen; never use generic labels such as Concept, Process, Example. quiz: four topic-specific questions with answer hints. animation: describe a short scene-by-scene animated explanation. Never invent facts, formulas, units, or reactions; state uncertainty when needed. For chemical equations, balance them. For math, show working. For biology, distinguish simplified teaching models from exact structures." },
        { role: "user", content: `Teach this topic. Subject: ${String(subject || "General").slice(0,40)}. Topic: ${topic.trim()}. Level: ${String(grade).slice(0,40)}. Language: ${String(language).slice(0,30)}.` }
      ]
    });
    const raw = response.choices?.[0]?.message?.content;
    if (!raw) throw new Error("AI ने खाली उत्तर दिया।");
    const lesson = JSON.parse(raw);
    for (const key of ["intro", "concept", "steps", "example", "quiz", "animation"]) {
      if (typeof lesson[key] !== "string") lesson[key] = String(lesson[key] ?? "");
    }
    if (!lesson.diagram || typeof lesson.diagram !== "object") {
      lesson.diagram = { title: topic.trim(), nodes: [
        { label: "मुख्य विचार", detail: "टॉपिक की मूल अवधारणा" },
        { label: "प्रक्रिया", detail: "मुख्य चरण और उनका संबंध" },
        { label: "परिणाम", detail: "उदाहरण या उपयोग" }
      ] };
    }
    if (!Array.isArray(lesson.diagram.nodes)) lesson.diagram.nodes = [];
    lesson.diagram.nodes = lesson.diagram.nodes.slice(0, 5).map((node, index) => ({
      label: String(node?.label ?? ("चरण " + (index + 1))).slice(0, 50),
      detail: String(node?.detail ?? "").slice(0, 160)
    }));
    res.json({ lesson });
  } catch (err) {
    console.error("teach error:", err?.message || err);
    res.status(500).json({ error: "AI lesson तैयार नहीं हो सका। कृपया थोड़ी देर बाद फिर कोशिश करें।" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Smart Teaching AI running on ${port}`));
