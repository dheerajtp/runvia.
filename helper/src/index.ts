import { readConfig } from './config.ts';

try {
  readConfig(process.env);
  console.log('Runvia helper is ready.');
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
