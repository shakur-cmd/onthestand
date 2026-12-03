import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.hourly("expire rate limits", { minuteUTC: 0 }, internal.tally.expire);
export default crons;
