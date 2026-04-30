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

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini anahtarı bulunamadı. .env.local içinde GEMINI_API_KEY satırını kontrol et." });
    }

    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite"];
    let response;
    let data;

    for (const model of models) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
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

      data = await response.json();

      if (response.ok || response.status !== 503) break;
    }

    if (!response.ok) {
      const geminiMessage = data.error?.message || "";

      if (response.status === 403 && geminiMessage.toLowerCase().includes("leaked")) {
        return res.status(403).json({
          error: "Gemini anahtarı sızdırılmış/bloklanmış görünüyor. Google AI Studio'dan yeni key oluşturup .env.local içine GEMINI_API_KEY olarak ekle."
        });
      }

      if (response.status === 429) {
        return res.status(429).json({
          error: "Gemini kotası veya hız limiti dolmuş görünüyor. Biraz bekleyip tekrar dene ya da Google AI Studio'da yeni/aktif bir key kullan."
        });
      }

      if (response.status === 503) {
        return res.status(503).json({
          error: "Gemini tarafı şu an yoğun. Biraz sonra tekrar dene."
        });
      }

      return res.status(response.status).json({
        error: geminiMessage || "Gemini API hatası"
      });
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Cevap alınamadı";

    return res.status(200).json({ text });

  } catch (err) {
    return res.status(500).json({
      error: err.message || "Sunucu hatası"
    });
  }
};
