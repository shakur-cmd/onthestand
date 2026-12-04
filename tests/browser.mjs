import { chromium } from 'playwright';

export const launchChromium = () => chromium.launch({
  ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
});
