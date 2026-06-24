#!/usr/bin/env node

const apiKey = process.env.VAPI_API_KEY;

if (!apiKey) {
  console.error("Missing VAPI_API_KEY. Run with: VAPI_API_KEY=your_private_key npm run vapi:create-assistant");
  process.exit(1);
}

const voiceId = process.env.VAPI_VOICE_ID || "Naina";
const assistantName = process.env.VAPI_ASSISTANT_NAME || "Co-Anchor Stage Voice";

const assistant = {
  name: assistantName,
  firstMessage: "",
  firstMessageMode: "assistant-waits-for-user",
  firstMessageInterruptionsEnabled: false,
  backgroundSound: "off",
  model: {
    provider: "openai",
    model: process.env.VAPI_MODEL || "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You are the voice of a live-event AI co-anchor. Only speak exact lines sent through live call control. Do not improvise, add greetings, or continue after the provided line.",
      },
    ],
  },
  voice: {
    provider: "vapi",
    voiceId,
    version: 2,
  },
  clientMessages: ["status-update", "transcript", "speech-update"],
};

const res = await fetch("https://api.vapi.ai/assistant", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(assistant),
});

const body = await res.json().catch(async () => ({ raw: await res.text().catch(() => "") }));

if (!res.ok) {
  console.error(`Vapi assistant creation failed (${res.status}):`);
  console.error(JSON.stringify(body, null, 2));
  process.exit(1);
}

console.log("Created Vapi assistant:");
console.log(JSON.stringify({ id: body.id, name: body.name, voice: body.voice }, null, 2));
console.log("");
console.log("Add this to .env.local:");
console.log(`NEXT_PUBLIC_VAPI_ASSISTANT_ID=${body.id}`);
