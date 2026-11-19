'use strict';

/**
 * Manages persistent Discord "typing..." indicator with reference counting per channel.
 * Refreshes every 5 seconds and cleanly terminates on completion or error.
 */
class TypingManager {
  constructor() {
    this.channels = new Map(); // channelId -> { count: number, interval: NodeJS.Timeout, stopped: boolean }
  }

  start(channel) {
    if (!channel || typeof channel.sendTyping !== 'function') {
      return () => {};
    }

    const channelId = channel.id;
    let state = this.channels.get(channelId);

    if (!state) {
      // Trigger initial typing indicator
      channel.sendTyping().catch(() => {});

      const interval = setInterval(() => {
        const cur = this.channels.get(channelId);
        if (!cur || cur.stopped || cur.count <= 0) {
          clearInterval(interval);
          return;
        }
        channel.sendTyping().catch(() => {});
      }, 5000);

      state = { count: 1, interval, stopped: false };
      this.channels.set(channelId, state);
    } else {
      state.count += 1;
      state.stopped = false;
    }

    let finished = false;
    return () => {
      if (finished) return;
      finished = true;

      const currentState = this.channels.get(channelId);
      if (!currentState) return;

      currentState.count -= 1;
      if (currentState.count <= 0) {
        currentState.stopped = true;
        clearInterval(currentState.interval);
        this.channels.delete(channelId);
      }
    };
  }

  stopAll(channelId) {
    const currentState = this.channels.get(channelId);
    if (currentState) {
      currentState.stopped = true;
      clearInterval(currentState.interval);
      this.channels.delete(channelId);
    }
  }
}

module.exports = new TypingManager();
