/**
 * Kill process on port 3000
 * Usage: node scripts/kill-port-3000.js
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function killPort3000() {
  try {
    console.log('🔍 Checking for process on port 3000...\n');
    
    // Get process ID
    const { stdout } = await execAsync('netstat -ano | findstr :3000');
    
    if (!stdout || stdout.trim().length === 0) {
      console.log('✅ No process found on port 3000');
      return;
    }
    
    // Extract PID from output
    const lines = stdout.trim().split('\n');
    const pids = new Set();
    
    for (const line of lines) {
      const match = line.match(/\s+(\d+)\s*$/);
      if (match) {
        pids.add(match[1]);
      }
    }
    
    if (pids.size === 0) {
      console.log('⚠️  Could not extract PID from output');
      console.log('Output:', stdout);
      return;
    }
    
    console.log(`📋 Found ${pids.size} process(es) on port 3000:`);
    for (const pid of pids) {
      console.log(`   PID: ${pid}`);
    }
    console.log('');
    
    // Kill each process
    for (const pid of pids) {
      try {
        console.log(`🛑 Killing process ${pid}...`);
        await execAsync(`taskkill /PID ${pid} /F`);
        console.log(`✅ Process ${pid} killed successfully`);
      } catch (error) {
        console.log(`⚠️  Could not kill process ${pid}: ${error.message}`);
      }
    }
    
    console.log('\n✅ Done! You can now start the server with: npm start');
  } catch (error) {
    if (error.message.includes('findstr')) {
      console.log('✅ No process found on port 3000');
    } else {
      console.error('❌ Error:', error.message);
    }
  }
}

killPort3000();

