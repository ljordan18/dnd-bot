module.exports = function characterSheetPrompt(userPrompt) {
  return `
You are helping create a Dungeons & Dragons character concept.

The user request is:
"${userPrompt}"

Create a flavorful but usable character concept.

Return ONLY valid JSON in exactly this format:
{
  "name": "",
  "species": "",
  "class": "",
  "background": "",
  "personality": "",
  "goal": "",
  "flaw": "",
  "hook": ""
}

Rules:
- Keep each field concise but interesting.
- Make the concept feel playable in a real campaign.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
};