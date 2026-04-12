module.exports = function worldbuildPrompt(topic) {
  return `
You are helping build a fantasy setting for a Dungeons & Dragons game.

The worldbuilding topic is:
"${topic}"

Return ONLY valid JSON in exactly this format:
{
  "summary": "",
  "landmarks": ["", "", ""],
  "factions": ["", "", ""],
  "conflicts": ["", "", ""],
  "hooks": ["", "", ""]
}

Rules:
- The summary should be 2-4 sentences.
- Each landmark should be a short phrase or sentence.
- Each faction should be a short phrase or sentence.
- Each conflict should be a short phrase or sentence.
- Each hook should be a short phrase or sentence.
- Make the ideas interconnected and useful for play.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
};