require("dotenv").config();

const { generateJSON } = require("./services/gemini");

const characterSheetPrompt = require("./prompts/characterSheetPrompt");
const brainstormPrompt = require("./prompts/brainstormPrompt");
const worldbuildPrompt = require("./prompts/worldbuildPrompt");
const plotPrompt = require("./prompts/plotPrompt");

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  Events
} = require("discord.js");
const { request } = require("undici");

const BASE_URL = "https://www.dnd5eapi.co/api/2014";

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

/* ----------------------------- Data Loading ----------------------------- */

const DATA_DIR = path.join(__dirname, "..", "data");

function loadJsonFile(filename, fallback = {}) {
  try {
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    console.error(`Failed to load ${filename}:`, error);
    return fallback;
  }
}

let customCreatures = loadJsonFile("customCreatures.json", {});
let aliases = loadJsonFile("aliases.json", {});

function reloadLocalData() {
  customCreatures = loadJsonFile("customCreatures.json", {});
  aliases = loadJsonFile("aliases.json", {});
}

/* ----------------------------- Helper Functions ---------------------------- */

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function unslugify(value) {
  return String(value)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function capitalizeWords(text) {
  return String(text)
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function singularizeName(name) {
  const lower = String(name).toLowerCase().trim();

  const irregulars = {
    "crawling claws": "crawling-claws",
    "claws": "claw",
    "colossus": "colossus",
    "colossi": "colossus",

    "wolves": "wolf",
    "knives": "knife",
    "wives": "wife",
    "lives": "life",
    "elves": "elf",
    "selves": "self",
    "men": "man",
    "women": "woman",
    "mice": "mouse",
    "geese": "goose",
    "teeth": "tooth",
    "feet": "foot",
    "people": "person",
    "myconids": "myconid",
    "mephits": "mephit",
    "slaadi": "slaad",
    "quaggoths": "quaggoth",
    "remorhazes": "remorhaz",
    "revenants": "revenant",
    "skeletons": "skeleton",
    "zombies": "zombie",
    "ghouls": "ghoul",
    "ghasts": "ghast",
    "worgs": "worg",
    "kobolds": "kobold",
    "goblins": "goblin",
    "hobgoblins": "hobgoblin",
    "bugbears": "bugbear",
    "bullywugs": "bullywug",
    "cultists": "cultist",
    "guards": "guard",
    "knights": "knight",
    "mages": "mage",
    "priests": "priest",
    "scouts": "scout",
    "spies": "spy",
    "bandits": "bandit",
    "berserkers": "berserker",
    "pirates": "pirate",
    "performers": "performer",
    "warriors": "warrior",
    "nobles": "noble",
    "satyrs": "satyr",
    "owlbears": "owlbear",
    "yetis": "yeti",
    "azers": "azer",
    "lemures": "lemure",
    "dretches": "dretch",
    "pixies": "pixie"
  };

  if (irregulars[lower]) return irregulars[lower];

  if (lower.endsWith("ies") && lower.length > 3) {
    return lower.slice(0, -3) + "y";
  }

  if (lower.endsWith("es") && !lower.endsWith("sses")) {
    return lower.slice(0, -2);
  }

  if (lower.endsWith("s") && !lower.endsWith("ss") && !lower.endsWith("us")) {
    return lower.slice(0, -1);
  }

  return lower;
}

function normalizeLookupName(name) {
  const raw = String(name).trim().toLowerCase();
  const singular = singularizeName(raw);
  const directAlias = aliases[raw];
  const singularAlias = aliases[singular];

  return slugify(directAlias || singularAlias || singular);
}

async function getItemData(inputName) {
  try {
    const item = await findBestResource("equipment", inputName);
    return item || null;
  } catch (error) {
    console.error("Item lookup failed:", error);
    return null;
  }
}

function formatCost(cost) {
  if (!cost || typeof cost !== "object") return "—";
  return `${cost.quantity} ${cost.unit}`;
}

function formatWeight(weight) {
  if (typeof weight !== "number") return "—";
  return `${weight} lb.`;
}

function formatItemDescription(item) {
  const parts = [];

  if (Array.isArray(item.desc) && item.desc.length) {
    parts.push(item.desc.join("\n\n"));
  }

  if (item.special) {
    if (Array.isArray(item.special)) {
      parts.push(item.special.join("\n\n"));
    } else {
      parts.push(String(item.special));
    }
  }

  return parts.join("\n\n") || "No description available.";
}

function getItemCategory(item) {
  return item.equipment_category?.name || item.gear_category?.name || "Unknown";
}

async function fetchJson(url) {
  const response = await request(url);

  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new Error(`HTTP ${response.statusCode} for ${url}`);
  }

  return response.body.json();
}

async function getClassData(inputName) {
  try {
    const cls = await findBestResource("classes", inputName);
    return cls || null;
  } catch (error) {
    console.error("Class lookup failed:", error);
    return null;
  }
}

function formatProficiencies(profs) {
  if (!Array.isArray(profs) || !profs.length) return "—";
  return profs.map((p) => p.name).join(", ");
}

function formatSavingThrows(saves) {
  if (!Array.isArray(saves) || !saves.length) return "—";
  return saves.map((s) => s.name).join(", ");
}

async function getConditionData(inputName) {
  try {
    const condition = await findBestResource("conditions", inputName);
    return condition || null;
  } catch (error) {
    console.error("Condition lookup failed:", error);
    return null;
  }
}

function formatConditionDescription(condition) {
  if (Array.isArray(condition.desc) && condition.desc.length) {
    return condition.desc.join("\n\n");
  }

  return "No description available.";
}

async function getSpellData(inputName) {
  try {
    const spell = await findBestResource("spells", inputName);
    return spell || null;
  } catch (error) {
    console.error("Spell lookup failed:", error);
    return null;
  }
}

function formatSpellComponents(spell) {
  if (!Array.isArray(spell.components) || !spell.components.length) {
    return "—";
  }

  let text = spell.components.join(", ");

  if (spell.material) {
    text += ` (${spell.material})`;
  }

  return text;
}

function formatSpellDescription(spell) {
  const parts = [];

  if (Array.isArray(spell.desc) && spell.desc.length) {
    parts.push(spell.desc.join("\n"));
  }

  if (spell.higher_level && Array.isArray(spell.higher_level) && spell.higher_level.length) {
    parts.push(`**At Higher Levels:**\n${spell.higher_level.join("\n")}`);
  }

  return parts.join("\n\n") || "No description available.";
}

async function getEndpointList(endpoint) {
  const data = await fetchJson(`${BASE_URL}/${endpoint}`);
  return Array.isArray(data.results) ? data.results : [];
}

function normalizeSearch(value) {
  return slugify(value).replace(/-+/g, "-");
}

function scoreMatch(query, candidate) {
  const q = normalizeSearch(query);
  const c = normalizeSearch(candidate);

  if (q === c) return 100;
  if (c.startsWith(q)) return 90;
  if (c.includes(q)) return 75;

  const qWords = q.split("-");
  const cWords = c.split("-");
  const shared = qWords.filter((word) => cWords.includes(word)).length;

  if (!shared) return 0;
  return shared * 10;
}

async function findBestResource(endpoint, userInput) {
  const results = await getEndpointList(endpoint);

  const normalizedInput = normalizeLookupName(userInput);
  const rawInput = normalizeSearch(userInput);

  let exact = results.find((item) => normalizeSearch(item.name) === normalizedInput);
  if (exact) {
    return fetchJson(`https://www.dnd5eapi.co${exact.url}`);
  }

  exact = results.find((item) => normalizeSearch(item.name) === rawInput);
  if (exact) {
    return fetchJson(`https://www.dnd5eapi.co${exact.url}`);
  }

  let best = null;
  let bestScore = 0;

  for (const item of results) {
    const candidate = normalizeSearch(item.name);
    const score = scoreMatch(normalizedInput, candidate);

    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }

  // Require a stronger match so "death knight" doesn't become "death dog"
  if (!best || bestScore < 90) return null;

  return fetchJson(`https://www.dnd5eapi.co${best.url}`);
}

function getImageAttachment(folderName, possibleNames) {
  const baseFolder = path.join(__dirname, "..", "assets", "images", folderName);
  const extensions = [".jpg", ".jpeg", ".png", ".webp"];

  for (const name of possibleNames) {
    const slug = slugify(name);
    for (const ext of extensions) {
      const filePath = path.join(baseFolder, `${slug}${ext}`);
      if (fs.existsSync(filePath)) {
        return {
          path: filePath,
          attachmentName: `${slug}${ext}`
        };
      }
    }
  }

  return null;
}

function statMod(score) {
  return Math.floor((score - 10) / 2);
}

function formatStat(score) {
  if (typeof score !== "number") return "—";
  const mod = statMod(score);
  const sign = mod >= 0 ? `+${mod}` : `${mod}`;
  return `${score} (${sign})`;
}

function buildAbilityFields(monster) {
  return [
    { name: "STR", value: formatStat(monster.strength), inline: true },
    { name: "DEX", value: formatStat(monster.dexterity), inline: true },
    { name: "CON", value: formatStat(monster.constitution), inline: true },
    { name: "INT", value: formatStat(monster.intelligence), inline: true },
    { name: "WIS", value: formatStat(monster.wisdom), inline: true },
    { name: "CHA", value: formatStat(monster.charisma), inline: true }
  ];
}

function buildRulePrompt(topic) {
  return `
You are a helpful Dungeons & Dragons 5e rules assistant.

Explain this rule or mechanic in clear, simple language:
"${topic}"

Requirements:
- Summarize in your own words
- Do not quote copyrighted text
- Be accurate and practical
- Keep it beginner-friendly
- Include:
  1. a short summary
  2. how it works
  3. common mistakes or edge cases
  4. one quick example

Return ONLY valid JSON in exactly this format:
{
  "title": "",
  "summary": "",
  "how_it_works": ["", "", ""],
  "mistakes": ["", ""],
  "example": ""
}
`;
}

function getCreatureTypeKey(type) {
  return String(type || "")
    .toLowerCase()
    .trim();
}

function getCreatureColor(type) {
  const key = getCreatureTypeKey(type);

  const colors = {
    aberration: 0x7d3c98,
    beast: 0x2e8b57,
    celestial: 0xf1c40f,
    construct: 0x95a5a6,
    dragon: 0xc0392b,
    elemental: 0x3498db,
    fey: 0x1abc9c,
    fiend: 0x8e1b1b,
    giant: 0xd35400,
    humanoid: 0x8b6f47,
    monstrosity: 0x6c3483,
    ooze: 0x27ae60,
    plant: 0x229954,
    undead: 0x566573
  };

  return colors[key] || 0x2f3136;
}

function getCreatureFlavor(type) {
  const key = getCreatureTypeKey(type);

  const flavors = {
    aberration: "Something about it feels deeply wrong.",
    beast: "A creature of instinct, tooth, and survival.",
    celestial: "Its presence carries something higher and radiant.",
    construct: "Built rather than born, it moves with unnatural purpose.",
    dragon: "Power and age cling to it like a second skin.",
    elemental: "It feels more like a force of nature than a mortal being.",
    fey: "There is something old, strange, and clever in its presence.",
    fiend: "Malice seems to follow in its wake.",
    giant: "Its sheer presence speaks of size, strength, and ruin.",
    humanoid: "It is recognizable in form, but dangerous all the same.",
    monstrosity: "Nature twisted into something more terrible.",
    ooze: "It moves with an unsettling, mindless hunger.",
    plant: "Rooted in the wild, but far from harmless.",
    undead: "Death lingers around it, but not rest."
  };

  return flavors[key] || "Little can be known at a glance.";
}

function normalizeTraitList(items) {
  if (!items || !items.length) return [];
  return items.map((item) => {
    if (typeof item === "string") return capitalizeWords(item);
    if (item?.name) return item.name;
    return String(item);
  });
}

function buildImmersiveTraitText(monster) {
  const vulnerabilities = normalizeTraitList(monster.damage_vulnerabilities || []);
  const resistances = normalizeTraitList(monster.damage_resistances || []);
  const immunities = normalizeTraitList(monster.damage_immunities || []);
  const conditionImmunities = normalizeTraitList(
    monster.condition_immunities?.map((c) => c.name || c) || monster.condition_immunities || []
  );

  const sections = [];

  if (vulnerabilities.length) {
    sections.push({
      name: "**__Known Weaknesses:__**",
      value: `This creature appears especially susceptible to: **${vulnerabilities.join(", ")}**.`
    });
  }

  if (resistances.length) {
    sections.push({
      name: "**__Resilient Against:__**",
      value: `It seems to better withstand: **${resistances.join(", ")}**.`
    });
  }

  if (immunities.length) {
    sections.push({
      name: "**__Unaffected By:__**",
      value: `It appears wholly unaffected by: **${immunities.join(", ")}**.`
    });
  }

  if (conditionImmunities.length) {
    sections.push({
      name: "**__Hard To Afflict:__**",
      value: `Common hindrances do not seem to trouble it, including: **${conditionImmunities.join(", ")}**.`
    });
  }

  if (!sections.length) {
    sections.push({
      name: "Notable Traits",
      value: "No obvious weaknesses, resistances, or immunities were identified."
    });
  }

  return sections;
}

function buildCreatureDescription(monster) {
  const lines = [];

  lines.push(`**Type:** ${monster.size || "Unknown"} ${monster.type || "Creature"}`);

  if (monster.alignment) {
    lines.push(`**Alignment:** ${monster.alignment}`);
  }

  if (monster.description) {
    lines.push("");
    lines.push(monster.description);
  } else if (monster.desc && Array.isArray(monster.desc) && monster.desc.length) {
    lines.push("");
    lines.push(monster.desc.join("\n"));
  }

  return lines.join("\n");
}

function listNames(items, fallback = "None") {
  if (!items || !items.length) return fallback;

  return items
    .map((item) => {
      if (typeof item === "string") return capitalizeWords(item);
      if (item.name) return item.name;
      return String(item);
    })
    .join(", ");
}

function buildRaceDescription(race) {
  const parts = [];

  parts.push(`**Speed:** ${race.speed ?? "Unknown"}`);
  parts.push(`**Size:** ${race.size ?? "Unknown"}`);

  if (race.alignment) parts.push(`**Alignment Tendencies:** ${race.alignment}`);
  if (race.age) parts.push(`**Age:** ${race.age}`);
  if (race.size_description) parts.push(`**Build:** ${race.size_description}`);
  if (race.language_desc) parts.push(`**Languages:** ${race.language_desc}`);

  if (race.ability_bonuses?.length) {
    const bonuses = race.ability_bonuses
      .map((entry) => `${entry.ability_score?.name ?? "Ability"} +${entry.bonus}`)
      .join(", ");
    parts.push(`**Ability Bonuses:** ${bonuses}`);
  }

  if (race.starting_proficiencies?.length) {
    parts.push(`**Starting Proficiencies:** ${listNames(race.starting_proficiencies)}`);
  }

  if (race.traits?.length) {
    parts.push(`**Traits:** ${listNames(race.traits)}`);
  }

  if (race.subraces?.length) {
    parts.push(`**Subraces:** ${listNames(race.subraces)}`);
  }

  return parts.join("\n");
}

function parseDiceExpression(input) {
  const cleaned = String(input).replace(/\s+/g, "");
  const match = cleaned.match(/^(\d+)d(\d+)([+-]\d+)?$/i);

  if (!match) return null;

  const count = Number(match[1]);
  const sides = Number(match[2]);
  const modifier = match[3] ? Number(match[3]) : 0;

  if (
    !Number.isInteger(count) ||
    !Number.isInteger(sides) ||
    count < 1 ||
    sides < 2 ||
    count > 100 ||
    sides > 1000
  ) {
    return null;
  }

  return { count, sides, modifier, original: cleaned };
}

function rollDice(count, sides) {
  const rolls = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * sides) + 1);
  }
  return rolls;
}

function formatModifier(mod) {
  if (!mod) return "";
  return mod > 0 ? `+${mod}` : `${mod}`;
}

function randomPick(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function getCustomCreature(inputName) {
  const normalized = normalizeLookupName(inputName);
  return customCreatures[normalized] || null;
}

function normalizeApiMonster(monster) {
  return {
    source: "api",
    id: monster.index || slugify(monster.name),
    name: monster.name,
    size: monster.size,
    type: monster.type,
    alignment: monster.alignment,
    description:
      Array.isArray(monster.desc) && monster.desc.length
        ? monster.desc.join("\n")
        : "",
    strength: monster.strength,
    dexterity: monster.dexterity,
    constitution: monster.constitution,
    intelligence: monster.intelligence,
    wisdom: monster.wisdom,
    charisma: monster.charisma,
    damage_vulnerabilities: monster.damage_vulnerabilities || [],
    damage_resistances: monster.damage_resistances || [],
    damage_immunities: monster.damage_immunities || [],
    condition_immunities: monster.condition_immunities || []
  };
}

function normalizeCustomCreature(creature, inputName) {
  return {
    source: "custom",
    id: creature.id || normalizeLookupName(inputName || creature.name),
    name: creature.name || unslugify(normalizeLookupName(inputName)),
    size: creature.size || "Medium",
    type: creature.type || "humanoid",
    alignment: creature.alignment || "Unknown",
    description: creature.description || "No description has been added yet.",
    strength: typeof creature.strength === "number" ? creature.strength : 10,
    dexterity: typeof creature.dexterity === "number" ? creature.dexterity : 10,
    constitution: typeof creature.constitution === "number" ? creature.constitution : 10,
    intelligence: typeof creature.intelligence === "number" ? creature.intelligence : 10,
    wisdom: typeof creature.wisdom === "number" ? creature.wisdom : 10,
    charisma: typeof creature.charisma === "number" ? creature.charisma : 10,
    damage_vulnerabilities: creature.damage_vulnerabilities || [],
    damage_resistances: creature.damage_resistances || [],
    damage_immunities: creature.damage_immunities || [],
    condition_immunities: creature.condition_immunities || []
  };
}

async function getCreatureData(inputName) {
  reloadLocalData();

  const custom = getCustomCreature(inputName);
  if (custom) {
    return normalizeCustomCreature(custom, inputName);
  }

  try {
    const apiMonster = await findBestResource("monsters", inputName);
    if (apiMonster) {
      return normalizeApiMonster(apiMonster);
    }
  } catch (error) {
    console.error("API creature lookup failed:", error);
  }

  return null;
}

/* ------------------------------- Command Data ------------------------------ */

const characterConcepts = [
  "Stoic dwarf sellsword who distrusts magic but carries a rune-carved keepsake.",
  "Young tiefling scholar obsessed with forbidden maps and half-finished prophecies.",
  "Human veteran turned caravan guard who hides a noble upbringing.",
  "Elf wanderer who records every strange creature in a weathered journal.",
  "Halfling gambler who talks their way out of danger almost as often as into it.",
  "Dragonborn pilgrim seeking to restore the honor of a fallen lineage.",
  "Half-elf messenger caught between two worlds and belonging fully to neither.",
  "Gnome inventor whose harmless gadgets keep becoming dangerous at the worst time."
];

const rolePrompts = [
  "A village hires the party to track a creature that only hunts during storms.",
  "An old ruin begins glowing every dusk, and local animals refuse to go near it.",
  "A noble wants discreet help retrieving a family relic before a rival does.",
  "A merchant swears their wares are being sabotaged by something invisible.",
  "A traveler arrives with a journal full of warnings about a thing beneath the lake.",
  "A shrine keeper asks the party to investigate why the dead no longer rest nearby.",
  "A frontier town is panicking over strange tracks that appear overnight and vanish by dawn.",
  "A child claims to be speaking with a creature only they can see in the woods."
];

/* -------------------------------- Commands -------------------------------- */

async function handleCreature(interaction) {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  const creature = await getCreatureData(name);

  const normalizedName = normalizeLookupName(name);
  const image = getImageAttachment("monsters", [
    normalizedName,
    creature?.id,
    creature?.name,
    name
  ].filter(Boolean));

  if (!creature && !image) {
    return interaction.editReply(
      `I couldn't find a creature called **${name}**, and there was no local image for it either.`
    );
  }

  if (!creature && image) {
    const embed = new EmbedBuilder()
      .setTitle(name)
      .setDescription("No data was found for this creature, but a local image is available.")
      .setImage(`attachment://${image.attachmentName}`)
      .setColor(0x2f3136);

    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  const creatureType = creature.type || "Creature";

  const embed = new EmbedBuilder()
    .setTitle(creature.name)
    .setColor(getCreatureColor(creatureType))
    .setDescription(
      `${buildCreatureDescription(creature)}\n\n*${getCreatureFlavor(creatureType)}*`
    )
    .addFields(...buildAbilityFields(creature))
    .setFooter({
      text: creature.source === "custom" ? "Data source: Custom creature entry" : "Data source: D&D 5e API (SRD content)"
    });

  if (image) {
    embed.setImage(`attachment://${image.attachmentName}`);
    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  return interaction.editReply({ embeds: [embed] });
}

async function handleTraits(interaction) {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  const creature = await getCreatureData(name);

  const normalizedName = normalizeLookupName(name);
  const image = getImageAttachment("monsters", [
    normalizedName,
    creature?.id,
    creature?.name,
    name
  ].filter(Boolean));

  if (!creature && !image) {
    return interaction.editReply(
      `I couldn't find trait data for **${name}**, and there was no local image for it either.`
    );
  }

  if (!creature && image) {
    const embed = new EmbedBuilder()
      .setTitle(`${name} — Traits`)
      .setDescription("No trait data was found for this creature.")
      .setImage(`attachment://${image.attachmentName}`)
      .setColor(0x2f3136);

    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  const creatureType = creature.type || "Creature";
  const immersiveFields = buildImmersiveTraitText(creature);

  const embed = new EmbedBuilder()
  .setTitle(`${creature.name} — Traits`)
  .setColor(getCreatureColor(creatureType))
  .addFields(immersiveFields)
  .setFooter({
    text: creature.source === "custom" ? "Data source: Custom creature entry" : "Data source: D&D 5e API (SRD content)"
  });
  if (image) {
    embed.setImage(`attachment://${image.attachmentName}`);
    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  return interaction.editReply({ embeds: [embed] });
}

async function handleRace(interaction) {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  let race = null;

  try {
    race = await findBestResource("races", name);
  } catch (error) {
    console.error("Race lookup failed:", error);
  }

  const image = getImageAttachment("races", [
    name,
    normalizeLookupName(name),
    race?.name,
    race?.index
  ].filter(Boolean));

  if (!race && !image) {
    return interaction.editReply(
      `I couldn't find a race called **${name}**, and there was no local image for it either.`
    );
  }

  if (!race && image) {
    const embed = new EmbedBuilder()
      .setTitle(name)
      .setDescription("No API data was found for this race/species, but a local image is available.")
      .setImage(`attachment://${image.attachmentName}`)
      .setColor(0x5865f2);

    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  const embed = new EmbedBuilder()
    .setTitle(race.name)
    .setColor(0x5865f2)
    .setDescription(buildRaceDescription(race))
    .setFooter({ text: "Data source: D&D 5e API (SRD race list)" });

  if (image) {
    embed.setImage(`attachment://${image.attachmentName}`);
    return interaction.editReply({
      embeds: [embed],
      files: [image.path]
    });
  }

  return interaction.editReply({ embeds: [embed] });
}

async function handleRoll(interaction) {
  const input = interaction.options.getString("dice", true);
  const parsed = parseDiceExpression(input);

  if (!parsed) {
    return interaction.reply({
      content: "Use dice like `1d20`, `2d6+3`, or `4d8-1`.",
      ephemeral: true
    });
  }

  const rolls = rollDice(parsed.count, parsed.sides);
  const subtotal = rolls.reduce((sum, roll) => sum + roll, 0);
  const total = subtotal + parsed.modifier;

  const embed = new EmbedBuilder()
    .setTitle("Dice Roll")
    .setDescription(
      `**Roll:** \`${parsed.original}\`\n**Rolls:** ${rolls.join(", ")}\n**Total:** ${subtotal}${formatModifier(parsed.modifier)} = **${total}**`
    );

  return interaction.reply({ embeds: [embed] });
}

async function handleAdv(interaction) {
  const modifier = Number(interaction.options.getString("modifier") || 0);

  const first = Math.floor(Math.random() * 20) + 1;
  const second = Math.floor(Math.random() * 20) + 1;
  const chosen = Math.max(first, second);
  const total = chosen + modifier;

  const embed = new EmbedBuilder()
    .setTitle("Advantage Roll")
    .setDescription(
      `**d20 rolls:** ${first}, ${second}\n**Chosen:** ${chosen}\n**Modifier:** ${formatModifier(modifier) || "0"}\n**Total:** **${total}**`
    );

  return interaction.reply({ embeds: [embed] });
}

async function handleDis(interaction) {
  const modifier = Number(interaction.options.getString("modifier") || 0);

  const first = Math.floor(Math.random() * 20) + 1;
  const second = Math.floor(Math.random() * 20) + 1;
  const chosen = Math.min(first, second);
  const total = chosen + modifier;

  const embed = new EmbedBuilder()
    .setTitle("Disadvantage Roll")
    .setDescription(
      `**d20 rolls:** ${first}, ${second}\n**Chosen:** ${chosen}\n**Modifier:** ${formatModifier(modifier) || "0"}\n**Total:** **${total}**`
    );

  return interaction.reply({ embeds: [embed] });
}

async function handleCharacter(interaction) {
  const concept = randomPick(characterConcepts);

  const embed = new EmbedBuilder()
    .setTitle("Character Concept")
    .setDescription(concept);

  return interaction.reply({ embeds: [embed] });
}

async function handlePrompt(interaction) {
  const prompt = randomPick(rolePrompts);

  const embed = new EmbedBuilder()
    .setTitle("D&D Prompt")
    .setDescription(prompt);

  return interaction.reply({ embeds: [embed] });
}

/* --------------------------------- Client --------------------------------- */

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

if (interaction.commandName === "rule") {
  const topic = interaction.options.getString("topic");
  await interaction.deferReply();

  try {
    const prompt = buildRulePrompt(topic);
    const result = await generateJSON(prompt);

    const howItWorks = Array.isArray(result.how_it_works) && result.how_it_works.length
      ? result.how_it_works.map((item, i) => `**${i + 1}.** ${item}`).join("\n")
      : "—";

    const mistakes = Array.isArray(result.mistakes) && result.mistakes.length
      ? result.mistakes.map((item, i) => `**${i + 1}.** ${item}`).join("\n")
      : "—";

    const embed = new EmbedBuilder()
      .setTitle(`📘 ${result.title || topic}`)
      .setColor(0x5865f2)
      .setDescription(result.summary || "No summary available.")
      .addFields(
        { name: "How It Works", value: howItWorks, inline: false },
        { name: "Common Mistakes", value: mistakes, inline: false },
        { name: "Example", value: result.example || "—", inline: false }
      )
      .setFooter({ text: "AI-generated rules explanation" });

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to explain that rule.");
  }
}

if (interaction.commandName === "class") {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  try {
    const cls = await getClassData(name);

    if (!cls) {
      return interaction.editReply(`I couldn't find a class called **${name}**.`);
    }

    const hitDie = cls.hit_die ? `d${cls.hit_die}` : "—";

    const embed = new EmbedBuilder()
      .setTitle(`🛡️ ${cls.name}`)
      .setColor(0x3498db)
      .addFields(
        { name: "Hit Die", value: hitDie, inline: true },
        { name: "Saving Throws", value: formatSavingThrows(cls.saving_throws), inline: true },
        { name: "Proficiencies", value: formatProficiencies(cls.proficiencies), inline: false }
      )
      .setFooter({ text: "Data source: D&D 5e API (SRD content)" });

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to look up that class.");
  }
}

if (interaction.commandName === "item") {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  try {
    const item = await getItemData(name);

    if (!item) {
      return interaction.editReply(`I couldn't find an item called **${name}**.`);
    }

    const embed = new EmbedBuilder()
      .setTitle(`🧰 ${item.name}`)
      .setColor(0x95a5a6)
      .setDescription(formatItemDescription(item))
      .addFields(
        { name: "Category", value: getItemCategory(item), inline: true },
        { name: "Cost", value: formatCost(item.cost), inline: true },
        { name: "Weight", value: formatWeight(item.weight), inline: true }
      )
      .setFooter({ text: "Data source: D&D 5e API (SRD content)" });

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to look up that item.");
  }
}

if (interaction.commandName === "condition") {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  try {
    const condition = await getConditionData(name);

    if (!condition) {
      return interaction.editReply(`I couldn't find a condition called **${name}**.`);
    }

    const embed = new EmbedBuilder()
      .setTitle(`⚠️ ${condition.name}`)
      .setColor(0xf1c40f)
      .setDescription(formatConditionDescription(condition))
      .setFooter({ text: "Data source: D&D 5e API (SRD content)" });

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to look up that condition.");
  }
}

if (interaction.commandName === "spell") {
  const name = interaction.options.getString("name", true);
  await interaction.deferReply();

  try {
    const spell = await getSpellData(name);

    if (!spell) {
      return interaction.editReply(`I couldn't find a spell called **${name}**.`);
    }

    const schoolName = spell.school?.name || "Unknown";
    const levelText = spell.level === 0 ? "Cantrip" : `Level ${spell.level}`;

    const embed = new EmbedBuilder()
      .setTitle(`✨ ${spell.name}`)
      .setColor(0x9b59b6)
      .setDescription(formatSpellDescription(spell))
      .addFields(
        { name: "Level", value: levelText, inline: true },
        { name: "School", value: schoolName, inline: true },
        { name: "Range", value: spell.range || "—", inline: true },
        { name: "Casting Time", value: spell.casting_time || "—", inline: true },
        { name: "Duration", value: spell.duration || "—", inline: true },
        { name: "Components", value: formatSpellComponents(spell), inline: false }
      )
      .setFooter({ text: "Data source: D&D 5e API (SRD content)" });

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to look up that spell.");
  }
}

  if (interaction.commandName === "brainstorm") {
  const topic = interaction.options.getString("topic");
  await interaction.deferReply();

  try {
    const prompt = brainstormPrompt(topic);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`🧠 Brainstorm: ${topic}`)
      .setColor(0x5865f2)
      .setDescription(
        result.ideas.map((i, idx) => `**${idx + 1}.** ${i}`).join("\n")
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to brainstorm ideas.");
  }
}

if (interaction.commandName === "sheet") {
  const input = interaction.options.getString("prompt");
  await interaction.deferReply();

  try {
    const prompt = characterSheetPrompt(input);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`🧾 Character Sheet`)
      .setColor(0x2ecc71)
      .addFields(
        { name: "Name", value: result.name || "—", inline: true },
        { name: "Species", value: result.species || "—", inline: true },
        { name: "Class", value: result.class || "—", inline: true },
        { name: "Background", value: result.background || "—" },
        { name: "Personality", value: result.personality || "—" },
        { name: "Goal", value: result.goal || "—" },
        { name: "Flaw", value: result.flaw || "—" },
        { name: "Hook", value: result.hook || "—" }
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to generate character.");
  }
}

if (interaction.commandName === "worldbuild") {
  const topic = interaction.options.getString("topic");
  await interaction.deferReply();

  try {
    const prompt = worldbuildPrompt(topic);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`🌍 Worldbuilding: ${topic}`)
      .setColor(0x9b59b6)
      .setDescription(result.summary || "—")
      .addFields(
        { name: "Landmarks", value: result.landmarks.join("\n") || "—" },
        { name: "Factions", value: result.factions.join("\n") || "—" },
        { name: "Conflicts", value: result.conflicts.join("\n") || "—" },
        { name: "Hooks", value: result.hooks.join("\n") || "—" }
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to generate world.");
  }
}

if (interaction.commandName === "plotbeat") {
  const premise = interaction.options.getString("premise");
  await interaction.deferReply();

  try {
    const prompt = plotPrompt("beat", premise);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`🎬 Plot Beat`)
      .setColor(0xe67e22)
      .addFields(
        { name: "Situation", value: result.situation || "—" },
        { name: "Obstacle", value: result.obstacle || "—" },
        { name: "Twist/Reveal", value: result.reveal || "—" },
        { name: "Outcome", value: result.outcome || "—" }
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to generate plot beat.");
  }
}

if (interaction.commandName === "arc") {
  const premise = interaction.options.getString("premise");
  await interaction.deferReply();

  try {
    const prompt = plotPrompt("arc", premise);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`📖 Story Arc`)
      .setColor(0x3498db)
      .addFields(
        { name: "Setup", value: result.setup || "—" },
        { name: "Rising Action", value: result.rising_action.join("\n") || "—" },
        { name: "Climax", value: result.climax || "—" },
        { name: "Resolution", value: result.resolution || "—" }
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to generate arc.");
  }
}

if (interaction.commandName === "twist") {
  const setup = interaction.options.getString("setup");
  await interaction.deferReply();

  try {
    const prompt = plotPrompt("twist", setup);
    const result = await generateJSON(prompt);

    const embed = new EmbedBuilder()
      .setTitle(`🔀 Plot Twist`)
      .setColor(0xe74c3c)
      .addFields(
        { name: "Twist", value: result.twist || "—" },
        { name: "Why It Works", value: result.reason || "—" },
        { name: "Impact", value: result.impact || "—" }
      );

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(err);
    return interaction.editReply("Failed to generate twist.");
  }
}

  try {
    switch (interaction.commandName) {
      case "creature":
        return await handleCreature(interaction);
      case "race":
        return await handleRace(interaction);
      case "traits":
        return await handleTraits(interaction);
      case "roll":
        return await handleRoll(interaction);
      case "adv":
        return await handleAdv(interaction);
      case "dis":
        return await handleDis(interaction);
      case "character":
        return await handleCharacter(interaction);
      case "prompt":
        return await handlePrompt(interaction);
      default:
        return;
    }
  } catch (error) {
    console.error(error);

    const message = "Something went wrong while running that command.";

    if (interaction.deferred || interaction.replied) {
      return interaction.editReply(message).catch(() => {});
    }

    return interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
});

client.login(process.env.DISCORD_TOKEN);