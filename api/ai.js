module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Sadece POST destekleniyor" });
  }

  try {
    const { prompt } = req.body || {};
    const cleanPrompt = typeof prompt === "string" ? prompt.trim() : "";

    if (!cleanPrompt) {
      return res.status(400).json({ error: "Prompt boş geldi" });
    }

    if (cleanPrompt.length > 6000) {
      return res.status(413).json({ error: "Prompt çok uzun. Biraz kısaltıp tekrar dene." });
    }

    if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: "AI anahtarı bulunamadı. GEMINI_API_KEY veya OPENAI_API_KEY tanımla." });
    }

    if (process.env.GEMINI_API_KEY) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: cleanPrompt }]
            }]
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return res.status(response.status).json({
          error: data.error?.message || "Gemini API hatası"
        });
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Cevap alınamadı";

      return res.status(200).json({ text });
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: cleanPrompt
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const apiMessage = data.error?.message || "";
      const apiCode = data.error?.code || "";

      if (response.status === 429 || apiCode === "insufficient_quota") {
        return res.status(429).json({
          error: "AI kotası dolmuş görünüyor. OpenAI billing/usage ayarını kontrol edince tekrar çalışır."
        });
      }

      return res.status(response.status).json({
        error: apiMessage || "OpenAI API hatası"
      });
    }

    const text =
      data.output_text ||
      data.output?.[0]?.content?.[0]?.text ||
      "Cevap alınamadı";

    return res.status(200).json({ text });

  } catch (err) {
    return res.status(500).json({
      error: err.message || "Sunucu hatası"
    });
  }
};
