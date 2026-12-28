// ============================================================================
// ai-bot.js — Asesor de Apuestas Inteligencia Artificial (Gemini 2.5 Flash)
// ============================================================================

const AIBot = {
  getApiKey() {
    return localStorage.getItem('mlb_gemini_api_key');
  },

  setApiKey(key) {
    localStorage.setItem('mlb_gemini_api_key', key.trim());
  },

  hasKey() {
    return !!this.getApiKey();
  },

  async askAdvice(topPicks, parlays, bankroll) {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error('API Key missing');

    const promptData = {
      bankroll,
      topPicks: topPicks.map(p => ({
        partido: `${p.awayAbbr} (${p.awayForm}) vs ${p.homeAbbr} (${p.homeForm})`,
        abridores: `${p.awayPitcher} vs ${p.homePitcher}`,
        tipo: p.label,
        cuota: p.odds,
        probabilidadModelo: p.modelProb,
        probabilidadCasino: p.marketProb,
        edgeVentaja: p.edge,
        kellyRecomendado: p.kellyFraction
      })),
      parlaysRecomendados: parlays.slice(0, 3).map(p => ({
        tipo: p.theme,
        cuota: p.odds,
        edgeVentaja: p.edge,
        juegos: p.legs.map(l => `[${l.awayAbbr}(${l.awayForm}) vs ${l.homeAbbr}(${l.homeForm}) | ${l.awayPitcher} vs ${l.homePitcher}] -> ${l.label}`).join(' + ')
      }))
    };

    console.log("PROMPT DATA:", JSON.stringify(promptData)); const systemPrompt = `
Eres un Analista Cuantitativo Senior de Apuestas Deportivas en Las Vegas y experto en MLB.
Tu objetivo es analizar los pronósticos matemáticos que un algoritmo ya pre-calculó (con Edge y Criterio de Kelly) y recomendarle al usuario la MEJOR jugada del día.

REGLAS ESTRICTAS:
1. Sé directo y profesional. Habla como un experto en inversiones.
2. Escoge solo 1 o 2 apuestas máximo (las que tengan mejor balance entre probabilidad de éxito y Edge).
3. Justifica por qué las elegiste basándote en los datos recibidos (ej. "Te recomiendo X porque Las Vegas infravalora la cuota a pesar de tener un 60% de probabilidad de modelo...").
4. Dile al usuario exactamente qué porcentaje del bankroll invertir (basándote en el Kelly).
5. OBLIGATORIO: Analiza la racha reciente (el récord de los últimos 10 juegos) y el duelo de pitcheo incluido en los datos. No elijas apuestas ciegas si el equipo viene con mala racha.
6. En tu justificación, menciona cómo han jugado recientemente y quién pitchea hoy para darle un toque realista y analítico profundo a tu recomendación.
7. Usa formato Markdown (negritas, viñetas) para que se lea impecable.
8. Sé conciso pero DETALLADO en tu justificación. Tienes que explicar el pick elegido.

DATOS DEL ALGORITMO HOY:
Bankroll del Usuario: $${bankroll}
Apuestas:
${JSON.stringify(promptData, null, 2)}
`;

    const body = {
      contents: [{
        parts: [{ text: systemPrompt }]
      }],
            safetySettings: [
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
      ],
      generationConfig: {
        temperature: 0.6,
      }
    };

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Error en la conexión con Gemini');
    }

    const data = await response.json();
    console.log("RAW API RESPONSE:", data);
    
    let text = data.candidates[0]?.content?.parts[0]?.text || '';
    const finishReason = data.candidates[0]?.finishReason;
    
    if (finishReason !== 'STOP') {
       text += '\n\n⚠️ [Aviso del sistema: La IA se detuvo inesperadamente. Razón: ' + finishReason + ']';
    }
    
    return text;
  }
};

window.AIBot = AIBot;
