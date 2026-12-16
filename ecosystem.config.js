// PM2 실행 설정: pm2 start ecosystem.config.js
module.exports = { apps: [{ name: '3promise', script: 'server.js', instances: 1, env: { NODE_ENV: 'production', PORT: 3000 }, max_memory_restart: '400M' }] };
