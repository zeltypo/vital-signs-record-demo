import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const config = loadEnv(mode, process.cwd(), 'VITE_');
  const isDemo = true;
  if (process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH !== 'main' && !isDemo) {
    throw new Error('Configure Cloudflare previews to use demo mode or disable preview builds.');
  }

  return {
    base: isDemo && process.env.GITHUB_ACTIONS === 'true'
      ? '/' + (process.env.GITHUB_REPOSITORY?.split('/')[1] || 'vital-signs-record') + '/'
      : '/',
    define: {
      __DEMO__: JSON.stringify(isDemo),
      __APP_TIMEZONE__: JSON.stringify(config.VITE_APP_TIMEZONE || 'Asia/Manila'),
      __SUPABASE_URL__: JSON.stringify(isDemo ? '' : config.VITE_SUPABASE_URL || ''),
      __SUPABASE_KEY__: JSON.stringify(isDemo ? '' : config.VITE_SUPABASE_PUBLISHABLE_KEY || ''),
    },
  };
});
