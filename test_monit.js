const axios = require('axios');
const player = require('play-sound')(opts = {});
const path = require('path');
const { exec } = require('child_process');

const API_URL = 'https://four.meme/meme-api/v1/public/config';
const POLL_INTERVAL = 10000; // 10 seconds
const TARGET_SYMBOL = 'U';
const ALERT_SOUND_FILE = path.join(__dirname, '2869-preview.mp3');
const LOOP_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds

let pollingInterval = null;
let isLooping = false;

function playSound(callback) {
  exec('osascript -e "set volume output volume 100"', (err) => {
    if (err) {
      console.error('Error setting volume:', err.message);
    }
    
    player.play(ALERT_SOUND_FILE, (err) => {
      if (err && !err.killed) {
        console.error('Error playing sound:', err.message);
      }
      if (callback) callback();
    });
  });
}

function loopSoundFor5Minutes() {
  if (isLooping) return;
  
  isLooping = true;
  console.log('\n🚨 STATUS CHANGED TO PUBLISH! Starting 5-minute alert loop...\n');
  
  const startTime = Date.now();
  
  function playNext() {
    const elapsed = Date.now() - startTime;
    
    if (elapsed < LOOP_DURATION) {
      playSound(() => {
        setTimeout(playNext, 1000);
      });
    } else {
      console.log('\n✅ 5-minute alert loop completed.\n');
      isLooping = false;
    }
  }
  
  playNext();
}

async function fetchAndMonitor() {
  try {
    const response = await axios.get(API_URL);
    
    if (response.data && response.data.code === 0 && response.data.data) {
      const targetData = response.data.data.find(item => item.symbol === TARGET_SYMBOL);
      
      if (targetData) {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] Symbol: ${TARGET_SYMBOL}, Status: ${targetData.status}`);
        
        if (targetData.status === 'PUBLISH') {
          if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
            console.log('⏸️  Polling stopped.');
          }
          
          loopSoundFor5Minutes();
        }
      } else {
        console.log(`[${new Date().toISOString()}] Symbol "${TARGET_SYMBOL}" not found in response`);
      }
    } else {
      console.log(`[${new Date().toISOString()}] Unexpected response format`);
    }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error fetching data:`, error.message);
  }
}

async function startPolling() {
  console.log(`Starting to poll ${API_URL} every ${POLL_INTERVAL / 1000} seconds...`);
  console.log(`Monitoring symbol: ${TARGET_SYMBOL}`);
  console.log(`Waiting for status to change to PUBLISH...\n`);
  
  await fetchAndMonitor();
  
  pollingInterval = setInterval(async () => {
    await fetchAndMonitor();
  }, POLL_INTERVAL);
}

startPolling();
