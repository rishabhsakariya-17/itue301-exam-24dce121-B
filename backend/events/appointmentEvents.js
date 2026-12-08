const EventEmitter = require('events');

class AppointmentEventEmitter extends EventEmitter {}

// Export one shared singleton instance across the backend process
const appointmentEvents = new AppointmentEventEmitter();

module.exports = appointmentEvents;
