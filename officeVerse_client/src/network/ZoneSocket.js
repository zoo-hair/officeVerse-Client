import { NETWORK_CONFIG } from '../utils/constants.js';

/**
 * WebSocket for zone interactions
 */
class ZoneSocket {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.listeners = new Map();
    this.currentZone = null;
    this.activeZones = new Map();
  }

  /**
   * Connect to zone WebSocket
   */
  connect(playerId, roomId) {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket('ws://localhost:8080/zones');

        this.ws.onopen = () => {
          console.log('Zone socket connected');
          this.connected = true;

          // Send join message
          this.send('join', { playerId, roomId });

          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('Failed to parse zone message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('Zone socket error:', error);
          if (!this.connected) {
            reject(error);
          }
        };

        this.ws.onclose = () => {
          console.log('Zone socket closed');
          this.connected = false;
        };

      } catch (error) {
        console.error('Failed to create zone socket:', error);
        reject(error);
      }
    });
  }

  /**
   * Send message to server
   */
  send(type, data = {}) {
    if (this.ws && this.connected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type,
        data,
        timestamp: Date.now()
      }));
    }
  }

  /**
   * Handle incoming messages
   */
  handleMessage(message) {
    const { type, data } = message;

    const callbacks = this.listeners.get(type);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${type} listener:`, error);
        }
      });
    }
  }

  /**
   * Register event listener
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  /**
   * Remove event listener
   */
  off(event, callback) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  // ============ Zone Actions ============

  /**
   * Enter a zone
   */
  enterZone(zoneId, zoneType) {
    this.currentZone = { id: zoneId, type: zoneType };
    this.send('enterZone', { zoneId, zoneType });
  }

  /**
   * Exit a zone
   */
  exitZone(zoneId) {
    this.send('exitZone', { zoneId });
    if (this.currentZone?.id === zoneId) {
      this.currentZone = null;
    }
  }

  /**
   * Request meeting in zone
   */
  requestMeeting(zoneId, meetingOptions) {
    this.send('requestMeeting', { zoneId, ...meetingOptions });
  }

  /**
   * Send AI prompt in zone
   */
  sendAIPrompt(zoneId, prompt) {
    this.send('aiPrompt', { zoneId, prompt });
  }

  /**
   * Generic zone interaction
   */
  interact(zoneId, action, data = {}) {
    this.send('zoneInteraction', {
      zoneId,
      action,
      ...data
    });
  }

  /**
   * Get current zone state
   */
  getZoneState(zoneId) {
    this.send('getZoneState', { zoneId });
  }

  /**
   * Update zone data
   */
  updateZoneData(zoneId, data) {
    this.send('updateZoneData', { zoneId, data });
  }

  // ============ Cleanup ============

  disconnect() {
    if (this.ws) {
      if (this.currentZone) {
        this.exitZone(this.currentZone.id);
      }
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
      this.connected = false;
    }
  }

  isConnected() {
    return this.connected && this.ws && this.ws.readyState === WebSocket.OPEN;
  }
}

export default new ZoneSocket();