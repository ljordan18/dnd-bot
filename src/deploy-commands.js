require("dotenv").config();

const { REST, Routes, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("creature")
    .setDescription("Look up a monster or enemy.")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("Monster name")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("race")
    .setDescription("Look up a race or species.")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("Race or species name")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("traits")
    .setDescription("Show a creature's weaknesses, resistances, and immunities.")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("Monster name")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("roll")
    .setDescription("Roll dice in NdM+X format.")
    .addStringOption((option) =>
      option
        .setName("dice")
        .setDescription("Example: 1d20+5")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("adv")
    .setDescription("Roll with advantage.")
    .addStringOption((option) =>
      option
        .setName("modifier")
        .setDescription("Modifier to add, example: 5")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("dis")
    .setDescription("Roll with disadvantage.")
    .addStringOption((option) =>
      option
        .setName("modifier")
        .setDescription("Modifier to add, example: 5")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("character")
    .setDescription("Use AI to generate a quick character concept."),

  new SlashCommandBuilder()
    .setName("sheet")
    .setDescription("Use AI to generate a full character sheet concept.")
    .addStringOption((option) =>
      option
        .setName("prompt")
        .setDescription("Describe the kind of character you want")
        .setRequired(true)
    ),

   new SlashCommandBuilder()
  .setName("item")
  .setDescription("Look up a D&D item or piece of equipment.")
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("The item name")
      .setRequired(true)
  ), 

  new SlashCommandBuilder()
  .setName("class")
  .setDescription("Look up a D&D class.")
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("The class name")
      .setRequired(true)
  ),

  new SlashCommandBuilder()
  .setName("condition")
  .setDescription("Look up a D&D condition.")
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("The condition name")
      .setRequired(true)
  ),

  new SlashCommandBuilder()
    .setName("brainstorm")
    .setDescription("Use AI to brainstorm D&D ideas.")
    .addStringOption((option) =>
      option
        .setName("topic")
        .setDescription("What do you want ideas for?")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("worldbuild")
    .setDescription("Use AI to generate worldbuilding details.")
    .addStringOption((option) =>
      option
        .setName("topic")
        .setDescription("World, region, faction, religion, city, etc.")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("plotbeat")
    .setDescription("Use AI to generate a story or campaign plot beat.")
    .addStringOption((option) =>
      option
        .setName("premise")
        .setDescription("Give the current situation or setup")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("arc")
    .setDescription("Use AI to generate a story or character arc.")
    .addStringOption((option) =>
      option
        .setName("premise")
        .setDescription("Describe the arc idea or starting point")
        .setRequired(true)
    ),

    new SlashCommandBuilder()
  .setName("rule")
  .setDescription("Use AI to explain a D&D rule in simple terms.")
  .addStringOption((option) =>
    option
      .setName("topic")
      .setDescription("The rule, mechanic, or question to explain")
      .setRequired(true)
  ),

  new SlashCommandBuilder()
  .setName("spell")
  .setDescription("Look up a D&D spell.")
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("The spell name")
      .setRequired(true)
  ),

  new SlashCommandBuilder()
    .setName("twist")
    .setDescription("Use AI to generate a twist for a story or campaign.")
    .addStringOption((option) =>
      option
        .setName("setup")
        .setDescription("Describe the setup to twist")
        .setRequired(true)
    )
].map((command) => command.toJSON());

async function main() {
  const { DISCORD_TOKEN, CLIENT_ID} = process.env;

  if (!DISCORD_TOKEN || !CLIENT_ID) {
    throw new Error("Missing DISCORD_TOKEN, CLIENT_ID in .env");
  }

  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    { body: commands }
  );

  console.log("Slash commands deployed.");
}

main().catch((error) => {
  console.error("Failed to deploy commands:", error);
  process.exit(1);
});