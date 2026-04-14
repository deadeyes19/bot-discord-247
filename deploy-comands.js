require('dotenv').config();

const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('entrar')
    .setDescription('entra em um canal')
    .addChannelOption(option =>
      option.setName('canal')
        .setDescription('canal de voz')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('sair')
    .setDescription('sai da call')
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('registrando...');
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );
    console.log('pronto');
  } catch (err) {
    console.error(err);
  }
})();
