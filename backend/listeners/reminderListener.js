const appointmentEvents = require('../events/appointmentEvents');

let registered = false;

function registerReminderListener() {
  if (registered) {
    return;
  }
  registered = true;

  appointmentEvents.on('appointment-booked', async (payload) => {
    const startTs = new Date().toISOString();
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(
      `[REMINDER] start [${startTs}] Appointment ${appointmentNo} | ${doctorName} | ${date} ${timeSlot}`
    );

    try {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const doneTs = new Date().toISOString();
      console.log(
        `[REMINDER] done [${doneTs}] SMS reminder sent for ${appointmentNo} (${doctorName}, ${date} ${timeSlot})`
      );
    } catch (err) {
      const errTs = new Date().toISOString();
      console.error(`[REMINDER] error [${errTs}] Failed for ${appointmentNo}:`, err.message);
    }
  });
}

module.exports = registerReminderListener;
