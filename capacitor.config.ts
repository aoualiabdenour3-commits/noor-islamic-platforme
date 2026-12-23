import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.noor.islamicplatform',
  appName: 'Noor',
  webDir: 'dist',
  server: {
    url: 'https://noor-islamic-platforme-phi.vercel.app',
    cleartext: false
  },
  android: {
    backgroundColor: '#075b46'
  }
};

export default config;
