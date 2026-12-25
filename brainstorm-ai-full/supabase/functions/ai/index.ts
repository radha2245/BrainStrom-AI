import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

function cleanJsonText(text: string): string {
  let t = (text || "").trim().replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  if (!t.startsWith("{") && !t.startsWith("[")) {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start !== -1 && end > start) t = t.slice(start, end + 1);
  }
  return t;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const anonKey =
    Deno.env.get("SUPABASE_ANON_KEY") ||
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, anonKey);
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data } = await sb.auth.getUser(token);
  if (!data.user) return reply({ error: "Sign in first" }, 401);

  const { prompt, json } = await req.json();
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 30000) {
    return reply({ error: "Bad prompt" }, 400);
  }

  const openRouterKey = Deno.env.get("OPENROUTER_API_KEY");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");

  if (openRouterKey) {
    const model = Deno.env.get("OPENROUTER_MODEL") || "nvidia/nemotron-3-ultra-550b-a55b:free";
    const messages = json
      ? [
          { role: "system", content: "Reply ONLY with valid JSON. No markdown code fences, no commentary." },
          { role: "user", content: prompt },
        ]
      : [{ role: "user", content: prompt }];

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openRouterKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 8000,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!res.ok) {
      console.error(await res.text());
      return reply({ error: "AI provider error" }, 502);
    }
    const out = await res.json();
    const raw = out.choices?.[0]?.message?.content ?? "";
    return reply({ text: json ? cleanJsonText(raw) : String(raw).trim() });
  }

  if (!geminiKey) {
    return reply({ error: "Configure OPENROUTER_API_KEY or GEMINI_API_KEY secret" }, 500);
  }
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: json ? { responseMimeType: "application/json" } : {},
      }),
    },
  );
  if (!res.ok) {
    console.error(await res.text());
    return reply({ error: "AI provider error" }, 502);
  }
  const out = await res.json();
  const raw = out.candidates?.[0]?.content?.parts?.map((p: { text: string }) => p.text).join("") ?? "";
  return reply({ text: json ? cleanJsonText(raw) : raw.trim() });
});
