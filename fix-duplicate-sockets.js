const SocketDebugger = require('./socket-debug-utility');

async function fixDuplicateSockets() {
  console.log('🔧 Fixing Duplicate Socket Connections');
  console.log('=====================================\n');
  
  const debuggerInstance = new SocketDebugger();
  
  try {
    // Show current status
    console.log('📊 Current Socket Status:');
    await debuggerInstance.printStatus();
    
    // Clean up duplicates
    console.log('\n🧹 Cleaning up duplicate connections...');
    const cleanupResult = await debuggerInstance.cleanupDuplicateConnections();
    
    if (cleanupResult.success) {
      console.log('✅ Cleanup completed successfully!');
      console.log(`   Disconnected ${cleanupResult.cleanedCount} duplicate sockets`);
      
      if (cleanupResult.cleanedUsers.length > 0) {
        console.log('   Affected users:');
        cleanupResult.cleanedUsers.forEach(user => {
          console.log(`     - User ${user.userId}: ${user.disconnectedCount} sockets removed`);
        });
      }
    } else {
      console.log('❌ Cleanup failed:', cleanupResult.error);
    }
    
    // Show status after cleanup
    console.log('\n📊 Status After Cleanup:');
    await debuggerInstance.printStatus();
    
    // Provide recommendations
    console.log('\n💡 Recommendations to prevent duplicates:');
    console.log('   1. Ensure your frontend only creates one socket connection per user');
    console.log('   2. Check if you have multiple tabs/windows open');
    console.log('   3. Verify your authentication token is not being refreshed unnecessarily');
    console.log('   4. Use the socket-debug-utility.js to monitor connections in real-time');
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  }
}

// Run the fix
if (require.main === module) {
  fixDuplicateSockets();
}

module.exports = { fixDuplicateSockets };
