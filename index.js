const TelegramBot = require('node-telegram-bot-api');
const express = require('express');
const youtubedl = require('yt-dlp-exec');
const fs = require('fs');
const path = require('path');

// --- 1. Express Server (The Stay-Awake Hack) ---
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/ping', (req, res) => {
    res.send('Bot is awake!');
});

app.listen(PORT, () => {
    console.log(`Web server running on port ${PORT}`);
});

// --- 2. Telegram Bot Setup ---
// Render will supply this token via Environment Variables
const token = process.env.TELEGRAM_TOKEN; 
const bot = new TelegramBot(token, { polling: true });

console.log('Bot is running and listening for links...');

// --- 3. Message Handling ---
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    // Check if the message contains a URL
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urlMatch = text && text.match(urlRegex);

    if (text === '/start') {
        return bot.sendMessage(chatId, 'Send me a video link from Twitter, TikTok, Instagram, or Facebook, and I will download it for you!');
    }

    if (urlMatch) {
        const videoUrl = urlMatch[0];
        const processingMsg = await bot.sendMessage(chatId, '⏳ Fetching your video... this might take a few seconds.');
        
        // Generate a temporary file path
        const outputFilename = path.join(__dirname, `${Date.now()}-video.mp4`);

        try {
            // Execute yt-dlp
            await youtubedl(videoUrl, {
                output: outputFilename,
                format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                noWarnings: true,
                preferFreeFormats: true
            });

            // Upload the downloaded file to Telegram chat
            await bot.sendVideo(chatId, outputFilename);

            // Clean up: delete the file from Render's local storage
            if (fs.existsSync(outputFilename)) fs.unlinkSync(outputFilename);
            bot.deleteMessage(chatId, processingMsg.message_id);

        } catch (error) {
            console.error('Download Error:', error);
            bot.sendMessage(chatId, '❌ Sorry, I could not download that video. The link might be unsupported or private.');
            
            // Clean up on failure
            if (fs.existsSync(outputFilename)) fs.unlinkSync(outputFilename);
            bot.deleteMessage(chatId, processingMsg.message_id);
        }
    }
});