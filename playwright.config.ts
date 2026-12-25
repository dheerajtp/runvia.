import { existsSync } from 'node:fs';

import { defineConfig } from '@playwright/test';

// The only place the walkthrough scripts read settings.
if (existsSync('.env')) process.loadEnvFile();

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing setting ${name}. Add it to .env (see .env.example).`);
  return value;
}

export const walkthrough = {
  mailUrl: required('WALKTHROUGH_MAIL_URL', process.env.WALKTHROUGH_MAIL_URL),
  email: required('WALKTHROUGH_EMAIL', process.env.WALKTHROUGH_EMAIL),
  password: required('WALKTHROUGH_PASSWORD', process.env.WALKTHROUGH_PASSWORD),
};

export default defineConfig({
  testDir: 'tests/walkthrough',
  testMatch: '**/*.walk.ts',
  use: { baseURL: required('WALKTHROUGH_APP_URL', process.env.WALKTHROUGH_APP_URL), channel: 'chrome' },
});
