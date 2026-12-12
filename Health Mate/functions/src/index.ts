import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';

initializeApp();
getFirestore().settings({ ignoreUndefinedProperties: true });
setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

export const healthCheck = onRequest((_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'health-mate-functions',
    region: 'asia-south1',
    timestamp: new Date().toISOString(),
  });
});

export { airaChat } from './airaChat';
export {
  bookAppointment,
  rescheduleAppointment,
  cancelAppointment,
  scheduledRemindersAndNoShows,
} from './appointments';
export { checkInJourney, advanceJourneyStage, submitFollowUpCheckIn } from './journeys';
export {
  payMockInvoice,
  createPatientHandoff,
  replyToHandoff,
  resolveHandoff,
} from './handoffs';
export { transcribeAudio } from './voice';
