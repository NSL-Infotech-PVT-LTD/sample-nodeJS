// Simple socket debug utility that doesn't depend on Stripe
const { Server } = require('socket.io');

class SimpleSocketDebugger {
  constructor() {
    this.io = null;
    this.findSocketServer();
  }

  findSocketServer() {
    try {
      // Try to find the socket server from the main app
      const app = require('./app.js');
      if (app && app.io) {
        this.io = app.io;
        console.log('✅ Found socket server from app.js');
      } else {
        console.log('⚠️ No socket server found in app.js');
      }
    } catch (error) {
      console.log('⚠️ Could not load app.js:', error.message);
    }
  }

  // Get current socket statistics
  async getSocketStats() {
    try {
      if (!this.io) {
        return { error: 'Socket server not found. Make sure your server is running.' };
      }

      const allSockets = await this.io.fetchSockets();
      const userRooms = new Map();
      const agentRooms = new Map();
      
      // Count sockets in different rooms
      for (const socket of allSockets) {
        for (const room of socket.rooms) {
          if (room.startsWith('user:')) {
            const userId = room.replace('user:', '');
            if (!userRooms.has(userId)) {
              userRooms.set(userId, []);
            }
            userRooms.get(userId).push(socket.id);
          } else if (room === 'agents') {
            if (!agentRooms.has('agents')) {
              agentRooms.set('agents', []);
            }
            agentRooms.get('agents').push(socket.id);
          }
        }
      }

      // Get unique users and agents
      const uniqueUsers = new Set();
      const uniqueAgents = new Set();
      
      for (const socket of allSockets) {
        if (socket.user?.id) {
          uniqueUsers.add(socket.user.id);
          // Check if user is in agents room
          if (socket.rooms.has('agents')) {
            uniqueAgents.add(socket.user.id);
          }
        }
      }

      return {
        totalSockets: allSockets.length,
        uniqueUsers: uniqueUsers.size,
        uniqueAgents: uniqueAgents.size,
        userRooms: Object.fromEntries(userRooms),
        agentRooms: Object.fromEntries(agentRooms),
        socketDetails: allSockets.map(s => ({
          id: s.id,
          userId: s.user?.id,
          rooms: Array.from(s.rooms),
          connectedAt: s.handshake.time
        }))
      };
    } catch (error) {
      console.error('Error getting socket stats:', error);
      return { error: error.message };
    }
  }

  // Force disconnect all sockets for a user
  async forceDisconnectUser(userId) {
    try {
      if (!this.io) {
        return { error: 'Socket server not found' };
      }

      const userSockets = await this.io.in(`user:${userId}`).fetchSockets();
      const disconnectedCount = userSockets.length;
      
      userSockets.forEach(socket => {
        console.log(`🔄 Force disconnecting socket ${socket.id} for user ${userId}`);
        socket.disconnect(true);
      });

      // Also remove from agents room if applicable
      const agentSockets = await this.io.in('agents').fetchSockets();
      const userAgentSockets = agentSockets.filter(s => s.user?.id === userId);
      userAgentSockets.forEach(socket => {
        console.log(`🚚 Removing socket ${socket.id} from agents room for user ${userId}`);
        socket.leave('agents');
      });

      return {
        success: true,
        message: `Disconnected ${disconnectedCount} socket(s) for user ${userId}`,
        disconnectedCount,
        agentSocketsRemoved: userAgentSockets.length
      };
    } catch (error) {
      console.error('Error force disconnecting user:', error);
      return { error: error.message };
    }
  }

  // Clean up duplicate connections
  async cleanupDuplicateConnections() {
    try {
      if (!this.io) {
        return { error: 'Socket server not found' };
      }

      const stats = await this.getSocketStats();
      if (stats.error) {
        return stats;
      }

      let cleanedCount = 0;
      const cleanedUsers = [];

      // Check for users with multiple sockets
      for (const [userId, socketIds] of Object.entries(stats.userRooms)) {
        if (socketIds.length > 1) {
          console.log(`🧹 Found ${socketIds.length} sockets for user ${userId}, cleaning up...`);
          
          // Keep the first socket, disconnect the rest
          const socketsToDisconnect = socketIds.slice(1);
          for (const socketId of socketsToDisconnect) {
            const socket = await this.io.in(socketId).fetchSockets();
            if (socket.length > 0) {
              socket[0].disconnect(true);
              cleanedCount++;
            }
          }
          
          cleanedUsers.push({ userId, disconnectedCount: socketsToDisconnect.length });
        }
      }

      return {
        success: true,
        message: `Cleaned up ${cleanedCount} duplicate socket connections`,
        cleanedCount,
        cleanedUsers
      };
    } catch (error) {
      console.error('Error cleaning up duplicate connections:', error);
      return { error: error.message };
    }
  }

  // Print current status
  async printStatus() {
    const stats = await this.getSocketStats();
    if (stats.error) {
      console.error('❌ Error getting stats:', stats.error);
      return;
    }

    console.log('\n📊 SOCKET STATUS REPORT');
    console.log('========================');
    console.log(`Total Sockets: ${stats.totalSockets}`);
    console.log(`Unique Users: ${stats.uniqueUsers}`);
    console.log(`Unique Agents: ${stats.uniqueAgents}`);
    
    console.log('\n👥 USER ROOMS:');
    for (const [userId, socketIds] of Object.entries(stats.userRooms)) {
      const status = socketIds.length > 1 ? '⚠️ MULTIPLE' : '✅ SINGLE';
      console.log(`  User ${userId}: ${socketIds.length} socket(s) ${status}`);
    }
    
    console.log('\n🚚 AGENT ROOMS:');
    if (stats.agentRooms.agents) {
      console.log(`  Agents room: ${stats.agentRooms.agents.length} socket(s)`);
    }
    
    console.log('\n🔌 SOCKET DETAILS:');
    stats.socketDetails.forEach(socket => {
      console.log(`  ${socket.id} -> User: ${socket.userId}, Rooms: ${socket.rooms.join(', ')}`);
    });
  }
}

// Export the debugger
module.exports = SimpleSocketDebugger;

// If run directly, show current status
if (require.main === module) {
  const debuggerInstance = new SimpleSocketDebugger();
  
  async function main() {
    console.log('🔍 Simple Socket Debug Utility');
    console.log('===============================\n');
    
    await debuggerInstance.printStatus();
    
    console.log('\n🧹 Cleaning up duplicate connections...');
    const cleanupResult = await debuggerInstance.cleanupDuplicateConnections();
    console.log('Cleanup result:', cleanupResult);
    
    console.log('\n📊 Status after cleanup:');
    await debuggerInstance.printStatus();
  }
  
  main().catch(console.error);
}
