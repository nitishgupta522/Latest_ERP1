// CampusConnect module integration glue
// - Provides a shared ModuleEventBus for cross-module communication.
// - Main app emits role login events based on `currentUser.role`.
// This file intentionally stays small and dependency-free.

(function initIntegrationBus() {
  class ModuleEventBus {
    constructor() {
      this.events = {};
    }

    on(eventName, callback) {
      if (!this.events[eventName]) this.events[eventName] = [];
      this.events[eventName].push(callback);
    }

    off(eventName, callback) {
      if (!this.events[eventName]) return;
      this.events[eventName] = this.events[eventName].filter((cb) => cb !== callback);
    }

    emit(eventName, data) {
      if (!this.events[eventName]) return;
      this.events[eventName].forEach((cb) => {
        try {
          cb(data);
        } catch (e) {
          console.error(`ModuleEventBus handler failed for "${eventName}"`, e);
        }
      });
    }
  }

  window.ModuleEventBus = new ModuleEventBus();
})();

