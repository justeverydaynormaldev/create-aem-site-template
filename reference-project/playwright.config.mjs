import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'tests/lab',
  use:{
    baseURL:'http://127.0.0.1:4173',
    browserName:'chromium',
    launchOptions: process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}
  },
  webServer:{
    command:'node lab/server.mjs',
    env:{LAB_PORT:'4173'},
    url:'http://127.0.0.1:4173',
    reuseExistingServer:false,
    timeout:15000
  },
  reporter:'list'
});
