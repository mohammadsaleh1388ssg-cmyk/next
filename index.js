require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "..", "public");

app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));
app.use(express.static(PUBLIC_DIR));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "NEX AI",
    configured: Boolean(process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "پیامی برای ارسال دریافت نشد." });
    }
    if (!process.env.AI_API_KEY) {
      return res.status(503).json({
        error: "کلید API تنظیم نشده است. در تنظیمات سرور، AI_API_KEY را وارد کنید."
      });
    }

    const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const model = process.env.AI_MODEL || "gpt-4o-mini";
    const safeMessages = messages.slice(-20).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 12000)
    }));

    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.AI_API_KEY}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "تو NEX AI هستی؛ یک دستیار دقیق، مفید و خوش‌برخورد. اگر کاربر فارسی می‌نویسد فارسی پاسخ بده. اگر پاسخ را نمی‌دانی، صادقانه بگو. پاسخ‌ها را خوانا و مرحله‌به‌مرحله بنویس." },
          ...safeMessages
        ],
        temperature: 0.7
      })
    });

    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); }
    catch {
      return res.status(502).json({ error: "سرویس هوش مصنوعی پاسخ معتبری نداد. آدرس AI_BASE_URL را بررسی کنید." });
    }

    if (!response.ok) {
      const message = data?.error?.message || `خطای سرویس هوش مصنوعی (${response.status})`;
      return res.status(response.status >= 500 ? 502 : response.status).json({ error: message });
    }

    const answer = data?.choices?.[0]?.message?.content;
    if (!answer) return res.status(502).json({ error: "پاسخ خالی از سرویس هوش مصنوعی دریافت شد." });
    res.json({ answer });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: "ارتباط با سرویس برقرار نشد. تنظیمات سرور و اینترنت را بررسی کنید." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));

app.listen(PORT, () => console.log(`NEX AI running on port ${PORT}`));
