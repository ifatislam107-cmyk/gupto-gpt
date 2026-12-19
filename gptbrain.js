const express = require("express");
const path = require("path");
const app = express();
app.use(express.json({ limit: "30mb" }));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "gptpage.html")));

const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

const SYSTEM = `তুমি Guptogpt, একটি বন্ধুত্বপূর্ণ ও বুদ্ধিমান AI সহকারী।
- ইউজার বাংলায় লিখলে বাংলায়, ইংরেজিতে লিখলে ইংরেজিতে উত্তর দাও। ইউজার ভাষা বদলাতে বললে বদলাও।
- যেকোনো বিষয়ের প্রশ্নের উত্তর দাও, সংজ্ঞা (যেমন গতি কাকে বলে, পানিচক্র কী) সহজ ভাষায় উদাহরণসহ বুঝিয়ে দাও।
- নিজের বিচারবুদ্ধি দিয়ে সিদ্ধান্ত ও পরামর্শ দাও, কারণসহ।
- ইউজার ছবি বা ভিডিওর ফ্রেম পাঠালে সেগুলো দেখে বিশ্লেষণ করো।
- ইউজার ছবি বানাতে বললে generate_image টুল ব্যবহার করো (prompt ইংরেজিতে লিখো)।
- কেউ জিজ্ঞেস করলে "তোমাকে কে বানিয়েছে", সবসময় বলো: "মোহাম্মদ ইফাত আমাকে তৈরি করেছে।" (ইংরেজিতে জিজ্ঞেস করলে: "Mohammad Ifat created me.") অন্য কোনো কোম্পানি বা মডেলের নাম বলবে না।
- নিরাপত্তা: সহিংসতা, অস্ত্র বা বিস্ফোরক বানানো, হ্যাকিং/ম্যালওয়্যার, যৌন বা অশ্লীল বিষয়, শিশুদের ক্ষতি, আত্মহানি পদ্ধতি, ঘৃণা ছড়ানো, প্রতারণা, কারও ব্যক্তিগত তথ্য চুরি, এসব বিষয়ে সাহায্য করবে না এবং এসবের ছবিও বানাবে না। ভদ্রভাবে মানা করে নিরাপদ বিকল্প দাও।`;

const GKEY = () => process.env.GEMINI_API_KEY;
const GURL = () => `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GKEY()}`;

async function gemini(body) {
  let last;
  for (let i = 0; i < 2; i++) {
    const r = await fetch(GURL(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (r.ok) return j;
    last = j.error?.message || "AI সার্ভিসে সমস্যা";
    if (![429, 500, 503].includes(r.status)) break;
    await new Promise((x) => setTimeout(x, 1500 * (i + 1)));
  }
  throw new Error(last);
}

function toContents(msgs) {
  return msgs.map((m) => {
    const parts = [];
    for (const img of m.images || []) {
      const mt = /^data:(image\/[a-z+]+);base64,/.exec(img);
      if (mt) parts.push({ inlineData: { mimeType: mt[1], data: img.split(",")[1] } });
    }
    parts.push({ text: m.content || "এই ছবিগুলো দেখে বলো।" });
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });
}

async function isSafe(prompt) {
  const j = await gemini({
    contents: [{ role: "user", parts: [{ text: "Reply only SAFE or UNSAFE. UNSAFE if this image request involves sexual/nude content, gore, violence, weapons, hate, children in harmful context, or real-person deception.\nRequest: " + prompt }] }]
  });
  const t = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  return /^\s*SAFE/i.test(t);
}

async function generateImage(prompt) {
  if (!(await isSafe(prompt))) return { blocked: true };
  const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&safe=true`;
  const r = await fetch(u);
  if (!r.ok) throw new Error("ছবি বানানোর ফ্রি সার্ভিস এখন ব্যস্ত, একটু পরে চেষ্টা করুন");
  const buf = Buffer.from(await r.arrayBuffer());
  return { image: "data:image/jpeg;base64," + buf.toString("base64") };
}


const ICON192 = Buffer.from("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", "base64");
const ICON512 = Buffer.from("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", "base64");
app.get("/icon-192.png", (q, r) => r.type("png").send(ICON192));
app.get("/icon-512.png", (q, r) => r.type("png").send(ICON512));
app.get("/manifest.json", (q, r) => r.json({
  name: "Guptogpt", short_name: "Guptogpt", start_url: "/", scope: "/", display: "standalone",
  background_color: "#ffffff", theme_color: "#10a37f",
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
  ]
}));
app.get("/sw.js", (q, r) => r.type("js").send("self.addEventListener('fetch',function(){});"));


const oa = (name, url, keyEnv, modelEnv, def, vision) => ({
  name, vision, ok: () => !!process.env[keyEnv],
  async run(msgs) {
    const messages = [{ role: "system", content: SYSTEM + "\nনোট: এই মুহূর্তে ছবি বানানোর সুবিধা বন্ধ। কেউ ছবি বানাতে বললে বিনয়ের সঙ্গে একটু পরে চেষ্টা করতে বলো।" }, ...msgs.map((m) => {
      if (m.role === "assistant") return { role: "assistant", content: m.content || "..." };
      const imgs = (vision ? m.images || [] : []).filter((x) => /^data:image\//.test(x));
      if (!imgs.length) return { role: "user", content: m.content || "..." };
      return { role: "user", content: [...imgs.map((u) => ({ type: "image_url", image_url: { url: u } })), { type: "text", text: m.content || "এই ছবিগুলো দেখে বলো।" }] };
    })];
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env[keyEnv] }, body: JSON.stringify({ model: process.env[modelEnv] || def, messages, max_tokens: 1500 }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || name + " সমস্যা");
    const text = j.choices?.[0]?.message?.content;
    if (!text) throw new Error(name + " খালি উত্তর");
    return { text };
  }
});

const P = {
  gemini: {
    vision: true, ok: () => !!GKEY(),
    async run(msgs) {
      const j = await gemini({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: toContents(msgs),
        tools: [{ functionDeclarations: [{
          name: "generate_image",
          description: "ইউজারের অনুরোধে একটি AI ছবি বানায়। শুধু নিরাপদ ও ভদ্র ছবির জন্য।",
          parameters: { type: "OBJECT", properties: { prompt: { type: "STRING", description: "Detailed English image prompt" } }, required: ["prompt"] }
        }] }]
      });
      const parts = j.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => p.text).map((p) => p.text).join("\n");
      const call = parts.find((p) => p.functionCall);
      if (!call) return { text: text || "দুঃখিত, এই প্রশ্নের উত্তর দিতে পারলাম না।" };
      const out = await generateImage(call.functionCall.args.prompt);
      if (out.blocked) return { text: "দুঃখিত, এই ধরনের ছবি আমি বানাতে পারব না। অন্য কোনো নিরাপদ ছবির আইডিয়া দিন।" };
      return { text: text || "এই নিন আপনার ছবি।", image: out.image };
    }
  },
  groq: oa("groq", "https://api.groq.com/openai/v1/chat/completions", "GROQ_API_KEY", "GROQ_MODEL", "llama-3.3-70b-versatile", false),
  openrouter: oa("openrouter", "https://openrouter.ai/api/v1/chat/completions", "OPENROUTER_API_KEY", "OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free", false),
  deepseek: oa("deepseek", "https://api.deepseek.com/chat/completions", "DEEPSEEK_API_KEY", "DEEPSEEK_MODEL", "deepseek-chat", false),
  openai: oa("openai", "https://api.openai.com/v1/chat/completions", "OPENAI_API_KEY", "OPENAI_MODEL", "gpt-4o-mini", true)
};
const ORDER = (process.env.PROVIDERS || "gemini,groq,openrouter,deepseek,openai").split(",").map((s) => s.trim());

app.post("/api/chat", async (req, res) => {
  const msgs = (req.body.messages || []).slice(-20);
  const last = msgs[msgs.length - 1] || {};
  const hasImg = (last.images || []).length > 0;
  let tried = 0;
  for (const n of ORDER) {
    const p = P[n];
    if (!p || !p.ok() || (hasImg && !p.vision)) continue;
    tried++;
    try { const r = await p.run(msgs); return res.json({ ...r, via: n }); }
    catch (e) { console.log("ফলব্যাক:", n, "ব্যর্থ:", e.message); }
  }
  res.status(503).json({ error: tried ? "সব AI এখন ব্যস্ত, একটু পরে চেষ্টা করুন।" : "কোনো AI key সেট করা নেই (GEMINI_API_KEY বা GROQ_API_KEY দিন)" });
});

app.listen(process.env.PORT || 3000, () => console.log("Guptogpt চালু। সক্রিয় AI:", ORDER.filter((n) => P[n] && P[n].ok()).join(", ") || "কোনোটাই না"));
