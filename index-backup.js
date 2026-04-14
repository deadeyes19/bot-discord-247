require('dotenv').config();

const { Client, GatewayIntentBits, Events } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection } = require('@discordjs/voice');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once(Events.ClientReady, () => {
  console.log(`logado como ${client.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'entrar') {
    const canal = interaction.options.getChannel('canal');

    joinVoiceChannel({
      channelId: canal.id,
      guildId: canal.guild.id,
      adapterCreator: canal.guild.voiceAdapterCreator
    });

    await interaction.reply(`entrei no canal ${canal.name}`);
  }

  if (interaction.commandName === 'sair') {
    const connection = getVoiceConnection(interaction.guildId);
    if (connection) connection.destroy();

    await interaction.reply(`saí da call`);
  }
});

client.login(process.env.DISCORD_TOKEN);
