module.exports = function brainstormPrompt(topic) {
  return `
You are helping brainstorm creative ideas for a Dungeons & Dragons game.

The topic is:
"${topic}"

Generate 8 distinct ideas.

Return ONLY valid JSON in exactly this format:
{
  "ideas": [
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    ""
  ]
}

Rules:
- Keep each idea to 1-2 sentences max.
- Make the ideas varied and imaginative.
- Focus on ideas useful for tabletop storytelling, encounters, factions, settings, hooks, or characters.
- Do not include markdown.
- Do not include extra commentary.
- Do not include anything outside the JSON object.
`;
};