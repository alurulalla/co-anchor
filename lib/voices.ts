// TTS provider + voice lists. Shared by client (persona dropdown) and server
// (synthesis). Provider name isn't secret, so it's a public env var.

export const TTS_PROVIDER = (process.env.NEXT_PUBLIC_TTS_PROVIDER || "polly").toLowerCase();

// Amazon Polly — most human (generative) first; Kajal/Aditi are en-IN (neural).
export const POLLY_VOICES = ["Ruth", "Matthew", "Joanna", "Stephen", "Danielle", "Amy", "Kajal", "Aditi"];

// Sarvam.ai bulbul:v2 speakers (Indian voices). For bulbul:v3 set SARVAM_MODEL
// and pick a v3 speaker.
export const SARVAM_VOICES = ["anushka", "manisha", "vidya", "arya", "abhilash", "karun", "hitesh"];

// Vapi Voices. Current docs recommend this active set for new assistants.
export const VAPI_VOICES = [
  "Naina",
  "Sagar",
  "Neil",
  "Rohan",
  "Elliot",
  "Savannah",
  "Emma",
  "Clara",
  "Nico",
  "Kai",
  "Godfrey",
  "Layla",
  "Sid",
];

export const VOICES = TTS_PROVIDER === "sarvam" ? SARVAM_VOICES : TTS_PROVIDER === "vapi" ? VAPI_VOICES : POLLY_VOICES;
export const DEFAULT_VOICE = VOICES[0];
