// Frontend Socket Event Handler Example
// This shows how to properly handle socket events and prevent duplicates

import io from 'socket.io-client';

class DeliverySocketManager {
  constructor(serverUrl, token) {
    this.serverUrl = serverUrl;
    this.token = token;
    this.socket = null;
    this.listeners = new Map();
    this.isConnected = false;
  }

  connect() {
    if (this.socket && this.socket.connected) {
      console.log('Socket already connected');
      return this.socket;
    }

    console.log('Connecting to socket server...');
    
    this.socket = io(this.serverUrl, {
      auth: { token: this.token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    this.socket.on('connect', () => {
      console.log('✅ Connected to socket server');
      this.isConnected = true;
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Disconnected from socket server');
      this.isConnected = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error);
      this.isConnected = false;
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Add event listener with deduplication
  on(eventName, handler) {
    if (!this.socket) {
      console.error('Socket not connected');
      return;
    }

    // Remove existing listener if any
    if (this.listeners.has(eventName)) {
      this.socket.off(eventName, this.listeners.get(eventName));
    }

    // Create wrapped handler with deduplication
    const wrappedHandler = (data) => {
      console.log(`📦 Received ${eventName}:`, data);
      
      // Add timestamp to prevent rapid duplicate processing
      const now = Date.now();
      const key = `${eventName}:${JSON.stringify(data)}`;
      
      if (this.lastProcessedEvent && 
          this.lastProcessedEvent.key === key && 
          now - this.lastProcessedEvent.timestamp < 1000) {
        console.log(`⚠️ Skipping duplicate event: ${eventName}`);
        return;
      }

      this.lastProcessedEvent = { key, timestamp: now };
      
      try {
        handler(data);
      } catch (error) {
        console.error(`Error in ${eventName} handler:`, error);
      }
    };

    // Store the wrapped handler
    this.listeners.set(eventName, wrappedHandler);
    
    // Add the listener
    this.socket.on(eventName, wrappedHandler);
    
    console.log(`👂 Added listener for ${eventName}`);
  }

  // Remove specific event listener
  off(eventName) {
    if (this.listeners.has(eventName)) {
      this.socket.off(eventName, this.listeners.get(eventName));
      this.listeners.delete(eventName);
      console.log(`🗑️ Removed listener for ${eventName}`);
    }
  }

  // Remove all listeners
  removeAllListeners() {
    this.listeners.forEach((handler, eventName) => {
      this.socket.off(eventName, handler);
    });
    this.listeners.clear();
    console.log('🗑️ Removed all listeners');
  }

  // Emit event with acknowledgment
  emit(eventName, data) {
    if (!this.socket || !this.isConnected) {
      console.error('Socket not connected');
      return Promise.reject(new Error('Socket not connected'));
    }

    return new Promise((resolve, reject) => {
      this.socket.emit(eventName, data, (response) => {
        if (response && response.ok) {
          resolve(response);
        } else {
          reject(response || new Error('No response'));
        }
      });
    });
  }
}

// Example usage for delivery cancellation events
class DeliveryEventHandler {
  constructor(socketManager) {
    this.socketManager = socketManager;
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Listen for delivery cancellation events
    this.socketManager.on('delivery:cancelled_for_sender', (data) => {
      console.log('🚫 Delivery cancelled for sender:', data);
      this.handleDeliveryCancelledForSender(data);
    });

    this.socketManager.on('delivery:cancelled_for_agent', (data) => {
      console.log('🚫 Delivery cancelled for agent:', data);
      this.handleDeliveryCancelledForAgent(data);
    });

    // Listen for other delivery events
    this.socketManager.on('delivery:new_request', (data) => {
      console.log('📦 New delivery request:', data);
      this.handleNewDeliveryRequest(data);
    });

    this.socketManager.on('delivery:accept_by_agent', (data) => {
      console.log('✅ Agent accepted delivery:', data);
      this.handleAgentAccepted(data);
    });

    this.socketManager.on('delivery:reject_by_agent', (data) => {
      console.log('❌ Agent rejected delivery:', data);
      this.handleAgentRejected(data);
    });

    this.socketManager.on('delivery:completed', (data) => {
      console.log('🎉 Delivery completed:', data);
      this.handleDeliveryCompleted(data);
    });
  }

  handleDeliveryCancelledForSender(data) {
    // Update UI to show delivery was cancelled
    // Remove from active deliveries list
    // Show notification to user
    console.log('Updating UI: Delivery cancelled for sender');
    
    // Example: Update React state
    // this.setState(prevState => ({
    //   activeDeliveries: prevState.activeDeliveries.filter(
    //     delivery => delivery.id !== data.delivery_sender_id
    //   )
    // }));
  }

  handleDeliveryCancelledForAgent(data) {
    // Update UI to show delivery was cancelled
    // Remove from agent's active deliveries
    // Show notification to agent
    console.log('Updating UI: Delivery cancelled for agent');
    
    // Example: Update React state
    // this.setState(prevState => ({
    //   assignedDeliveries: prevState.assignedDeliveries.filter(
    //     delivery => delivery.id !== data.delivery_sender_id
    //   )
    // }));
  }

  handleNewDeliveryRequest(data) {
    // Show new delivery request notification
    // Add to pending requests list
    console.log('New delivery request received');
  }

  handleAgentAccepted(data) {
    // Update UI to show agent accepted
    console.log('Agent accepted delivery request');
  }

  handleAgentRejected(data) {
    // Update UI to show agent rejected
    console.log('Agent rejected delivery request');
  }

  handleDeliveryCompleted(data) {
    // Update UI to show delivery completed
    console.log('Delivery completed successfully');
  }

  // Method to cancel a delivery (for sender)
  async cancelDelivery(delivery_sender_id) {
    try {
      const response = await this.socketManager.emit('delivery:sender_cancel_package', {
        delivery_sender_id
      });
      
      console.log('Delivery cancellation response:', response);
      return response;
    } catch (error) {
      console.error('Error cancelling delivery:', error);
      throw error;
    }
  }

  // Method to accept a delivery (for agent)
  async acceptDelivery(delivery_sender_id, bid_id, bid_amount) {
    try {
      const response = await this.socketManager.emit('delivery:agent_accept', {
        delivery_sender_id,
        bid_id,
        bid_amount,
        status: 'accepted'
      });
      
      console.log('Delivery acceptance response:', response);
      return response;
    } catch (error) {
      console.error('Error accepting delivery:', error);
      throw error;
    }
  }

  // Method to reject a delivery (for agent)
  async rejectDelivery(delivery_sender_id, bid_id) {
    try {
      const response = await this.socketManager.emit('delivery:agent_reject', {
        delivery_sender_id,
        bid_id
      });
      
      console.log('Delivery rejection response:', response);
      return response;
    } catch (error) {
      console.error('Error rejecting delivery:', error);
      throw error;
    }
  }
}

// React Hook Example
export const useDeliverySocket = (serverUrl, token) => {
  const [socketManager, setSocketManager] = useState(null);
  const [eventHandler, setEventHandler] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!token) return;

    const manager = new DeliverySocketManager(serverUrl, token);
    const handler = new DeliveryEventHandler(manager);
    
    setSocketManager(manager);
    setEventHandler(handler);

    const socket = manager.connect();
    
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));

    return () => {
      manager.removeAllListeners();
      manager.disconnect();
    };
  }, [serverUrl, token]);

  return {
    socketManager,
    eventHandler,
    isConnected
  };
};

// Usage in React component
/*
import { useDeliverySocket } from './frontend-socket-deduplication';

const DeliveryComponent = ({ token }) => {
  const { socketManager, eventHandler, isConnected } = useDeliverySocket(
    'http://localhost:3000',
    token
  );

  const handleCancelDelivery = async (deliveryId) => {
    try {
      await eventHandler.cancelDelivery(deliveryId);
      // UI will be updated automatically via socket events
    } catch (error) {
      console.error('Failed to cancel delivery:', error);
    }
  };

  return (
    <div>
      <p>Connection status: {isConnected ? 'Connected' : 'Disconnected'}</p>
      <button onClick={() => handleCancelDelivery(123)}>
        Cancel Delivery
      </button>
    </div>
  );
};
*/

export { DeliverySocketManager, DeliveryEventHandler };
