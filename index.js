const { Client, GatewayIntentBits } = require("discord.js");
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus
} = require("@discordjs/voice");

const ytdlp = require("yt-dlp-exec");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const queue = new Map();

client.once("ready", () => {
    console.log(`✅ ${client.user.tag} شغال!`);
});

// 🎵 تشغيل
async function playSong(guild, song, message) {
    const serverQueue = queue.get(guild.id);

    if (!song) {
        serverQueue.connection.destroy();
        queue.delete(guild.id);
        return;
    }

    try {
        const stream = ytdlp.exec(song.url, {
            format: "bestaudio",
            output: "-",
            quiet: true
        });

        const resource = createAudioResource(stream.stdout);

        serverQueue.player.play(resource);
        serverQueue.connection.subscribe(serverQueue.player);

        message.channel.send(`🎵 Now playing: **${song.title}**`);

    } catch (err) {
        console.error(err);
        serverQueue.songs.shift();
        playSong(guild, serverQueue.songs[0], message);
    }

    serverQueue.player.once(AudioPlayerStatus.Idle, () => {
        serverQueue.songs.shift();
        playSong(guild, serverQueue.songs[0], message);
    });
}

// 📩 أوامر
client.on("messageCreate", async (message) => {
    if (!message.guild || message.author.bot) return;

    const content = message.content;
    const serverQueue = queue.get(message.guild.id);

    if (content.toLowerCase().startsWith("-p")) {

        if (!message.member.voice.channel) {
            return message.reply("❌ ادخل روم صوتي أول");
        }

        const args = content.split(/ +/).slice(1);
        if (!args.length) {
            return message.reply("❌ حط رابط");
        }

        const url = args[0];

        let song = {
            title: url,
            url: url
        };

        if (!serverQueue) {

            const queueConstruct = {
                voiceChannel: message.member.voice.channel,
                connection: null,
                player: createAudioPlayer(),
                songs: []
            };

            queueConstruct.songs.push(song);
            queue.set(message.guild.id, queueConstruct);

            try {
                const connection = joinVoiceChannel({
                    channelId: message.member.voice.channel.id,
                    guildId: message.guild.id,
                    adapterCreator: message.guild.voiceAdapterCreator
                });

                queueConstruct.connection = connection;

                playSong(message.guild, song, message);

            } catch (err) {
                console.error(err);
                queue.delete(message.guild.id);
                return message.reply("❌ ما قدرت أدخل الروم");
            }

        } else {
            serverQueue.songs.push(song);
            message.channel.send(`➕ انضاف الرابط`);
        }
    }

    // ⏭ سكيب
    else if (content.toLowerCase() === "-s") {
        if (!serverQueue) return message.reply("❌ ما فيه شيء");
        serverQueue.player.stop();
    }

    // 📜 كيو
    else if (content.toLowerCase() === "-q") {
        if (!serverQueue || !serverQueue.songs.length) {
            return message.reply("❌ الكيو فاضي");
        }

        const list = serverQueue.songs
            .map((s, i) => `${i + 1}. ${s.title}`)
            .join("\n");

        message.channel.send(`🎶 الكيو:\n${list}`);
    }
});

client.login(process.env.TOKEN);