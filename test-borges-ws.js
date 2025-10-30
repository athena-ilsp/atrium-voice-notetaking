// Simple WebSocket connection test for Borges ASR service
const WebSocket = require('ws');

const url = 'ws://borges.ilsp.gr:8080/api/asr-streaming';

console.log(`Testing connection to: ${url}`);

const ws = new WebSocket(url);

ws.on('open', function open() {
    console.log('✅ Successfully connected to Borges WebSocket!');
    console.log('Connection is ready to use.');
    
    // Close the connection after successful test
    setTimeout(() => {
        console.log('Closing test connection...');
        ws.close();
    }, 1000);
});

ws.on('error', function error(err) {
    console.error('❌ Connection error:', err.message);
    process.exit(1);
});

ws.on('close', function close() {
    console.log('Connection closed.');
    process.exit(0);
});

ws.on('message', function message(data) {
    console.log('📨 Received message:', data.toString());
});

