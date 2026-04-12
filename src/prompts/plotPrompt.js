module.exports = function plotPrompt(mode, input) {
  if (mode === "beat") {
    return `
You are helping generate a Dungeons & Dragons plot beat.

The premise is:
"${input}"

Return ONLY valid JSON in exactly this format:
{
  "situation": "",
  "obstacle": "",
  "reveal": "",
  "outcome": ""
}

Rules:
- Keep each field concise but dramatic.
- The beat should feel like something that could happen next in an active campaign.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
  }

  if (mode === "arc") {
    return `
You are helping generate a Dungeons & Dragons story arc.

The premise is:
"${input}"

Return ONLY valid JSON in exactly this format:
{
  "setup": "",
  "rising_action": ["", "", ""],
  "climax": "",
  "resolution": ""
}

Rules:
- Keep the setup concise but clear.
- Rising action should contain 3 escalating developments.
- The arc should feel coherent and playable in a tabletop campaign.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
  }

  if (mode === "twist") {
    return `
You are helping generate a Dungeons & Dragons plot twist.

The setup is:
"${input}"

Return ONLY valid JSON in exactly this format:
{
  "twist": "",
  "reason": "",
  "impact": ""
}

Rules:
- The twist should be surprising but make sense.
- The reason should explain why it works logically.
- The impact should explain how it changes the story going forward.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
  }

  return `
Return ONLY valid JSON:
{
  "error": "Invalid mode"
}
`;
};