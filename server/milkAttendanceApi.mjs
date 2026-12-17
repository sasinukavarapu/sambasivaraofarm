import http from 'node:http';
import { createMilkAttendanceHandler } from './milkAttendanceCore.mjs';
import { loadLocalEnv } from './storageAdapter.mjs';

loadLocalEnv();

const IS_PRODUCTION = (process.env.MILK_API_MODE || process.env.NODE_ENV) !== 'development';
const DEBUG_MODE = process.env.DEBUG === 'true' && !IS_PRODUCTION;
const HOST = process.env.MILK_API_HOST || '127.0.0.1';
const PORT = Number(process.env.MILK_API_PORT || 5174);

const handler = createMilkAttendanceHandler();
const server = http.createServer(handler);

server.listen(PORT, HOST, () => {
  console.log(
    `Sambasiva Milk Attendance API listening on http://${HOST}:${PORT} (mode=${
      IS_PRODUCTION ? 'production' : 'dev'
    }, debug=${DEBUG_MODE})`
  );
});
