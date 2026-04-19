require('dotenv').config();
const express = require('express');
const mqtt = require('mqtt');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.set('views', path.join(__dirname, 'views')); 
app.set('view engine', 'ejs');

let historyData = []; 
let sseClients = [];

const client = mqtt.connect('mqtt://195.35.23.135:1883', {
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD
});

client.on('connect', () => {
    console.log("✅ Terhubung ke MQTT Broker");
    client.subscribe('routing_angel');
});

client.on('message', (topic, message) => {
    try {
        const payload = JSON.parse(message.toString());
        const sekarang = new Date();

        payload.tanggal = sekarang.toLocaleDateString('id-ID'); 
        payload.waktu = sekarang.toLocaleTimeString('id-ID');
        
        historyData.unshift(payload);
        
        if (historyData.length > 50) historyData.pop();
        console.log("Data Masuk:", payload);
        sseClients.forEach((clientRes) => {
        clientRes.write(`data: ${JSON.stringify(historyData)}\n\n`);
        });
    } catch (e) { 
        console.log("❌ Error parsing JSON:", e.message); 
    }
});

app.get('/', (req, res) => res.render('index'));

app.get('/clear-history', (req, res) => {
    historyData = [];
    console.log("History telah dihapus");
    sseClients.forEach((clientRes) => {
        clientRes.write(`data: []\n\n`);
    });
    res.json({ status: 'success' });
});

app.get('/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.write(`data: ${JSON.stringify(historyData)}\n\n`);

    sseClients.push(res);

    req.on('close', () => {
        sseClients = sseClients.filter(c => c !== res);
    });
});

app.listen(port, () => {
    console.log(`Dashboard berjalan di http://localhost:${port}`);
});