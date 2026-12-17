import { createMilkAttendanceHandler } from '../server/milkAttendanceCore.mjs';

const handler = createMilkAttendanceHandler();

/**
 * Vercel Serverless Function entrypoint for all /api/milk-attendance/* routes.
 */
export default async function milkAttendanceVercelHandler(req, res) {
  return handler(req, res);
}
