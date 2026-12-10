import {enqueueAttendanceMutation, readPendingQueue, syncAttendanceWithServer} from '../../src/services/attendanceSync';
declare global { interface Window { attendanceFixture: {enqueue:typeof enqueueAttendanceMutation; queue:typeof readPendingQueue; sync:typeof syncAttendanceWithServer}; } }
window.attendanceFixture={enqueue:enqueueAttendanceMutation,queue:readPendingQueue,sync:syncAttendanceWithServer};
