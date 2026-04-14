require('dotenv').config();

const fs = require('fs');
const path = require('path');

const {
  Client,
  GatewayIntentBits,
  Events,
  ChannelType,
} = require('discord.js');

const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState,
} = require('@discordjs/voice');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

const AUTOJOIN_FILE = path.join(__dirname, 'autojoin.json');

function saveAutoJoin(guildId, channelId) {
  const data = { guildId, channelId };
  fs.writeFileSync(AUTOJOIN_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function clearAutoJoin() {
  if (fs.existsSync(AUTOJOIN_FILE)) {
    fs.unlinkSync(AUTOJOIN_FILE);
  }
}

function loadAutoJoin() {
  if (!fs.existsSync(AUTOJOIN_FILE)) return null;

  try {
    const raw = fs.readFileSync(AUTOJOIN_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('erro ao ler autojoin.json:', error);
    return null;
  }
}

async function connectToVoice(channel) {
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
    selfMute: true,
  });

  await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
  return connection;
}

async function tryAutoReconnect() {
  const saved = loadAutoJoin();
  if (!saved) {
    console.log('nenhuma call salva para reconexão automática.');
    return;
  }

  try {
    const guild = await client.guilds.fetch(saved.guildId).catch(() => null);
    if (!guild) {
      console.log('guild salva não encontrada. limpando autojoin.');
      clearAutoJoin();
      return;
    }

    const channel = await guild.channels.fetch(saved.channelId).catch(() => null);
    if (!channel) {
      console.log('canal salvo não encontrado. limpando autojoin.');
      clearAutoJoin();
      return;
    }

    if (![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(channel.type)) {
      console.log('canal salvo não é de voz. limpando autojoin.');
      clearAutoJoin();
      return;
    }

    const me = guild.members.me ?? await guild.members.fetchMe().catch(() => null);
    if (!me) {
      console.log('não consegui buscar o bot no servidor.');
      return;
    }

    const perms = channel.permissionsFor(me);
    if (!perms?.has('ViewChannel') || !perms?.has('Connect')) {
      console.log('sem permissão para voltar à call salva.');
      return;
    }

    console.log(`tentando voltar automaticamente para: ${channel.name}`);
    await connectToVoice(channel);
    console.log(`reconectado automaticamente em: ${channel.name}`);
  } catch (error) {
    console.error('falha na reconexão automática:', error);
  }
}

client.once(Events.ClientReady, async () => {
  console.log(`logado como ${client.user.tag}`);

  client.user.setPresence({
    activities: [{ name: 'online 24/7' }],
    status: 'online',
  });

  await tryAutoReconnect();
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (interaction.commandName === 'entrar') {
      const canal = interaction.options.getChannel('canal', true);

      if (![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(canal.type)) {
        await interaction.reply({
          content: 'esse canal não é de voz.',
          ephemeral: true,
        });
        return;
      }

      await connectToVoice(canal);
      saveAutoJoin(canal.guild.id, canal.id);

      await interaction.reply(`🎧 | entrei na call: ${canal.name}`);
      return;
    }

    if (interaction.commandName === 'sair') {
      const connection = getVoiceConnection(interaction.guildId);
      if (connection) {
        connection.destroy();
      }

      clearAutoJoin();
      await interaction.reply('❌ | saí da call e limpei a reconexão automática.');
      return;
    }

    if (interaction.commandName === 'status') {
      const connection = getVoiceConnection(interaction.guildId);

      if (!connection) {
        await interaction.reply({
          content: 'estou online, mas fora da call.',
          ephemeral: true,
        });
        return;
      }

      const channelId = connection.joinConfig.channelId;
      const canal = interaction.guild.channels.cache.get(channelId);

      await interaction.reply({
        content: `✅ | estou na call: ${canal ? canal.name : 'canal desconhecido'}`,
        ephemeral: true,
      });
    }
  } catch (error) {
    console.error(error);

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: 'deu erro ao executar o comando.',
        ephemeral: true,
      }).catch(() => {});
    } else {
      await interaction.reply({
        content: 'deu erro ao executar o comando.',
        ephemeral: true,
      }).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
