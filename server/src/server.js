const app = require('./app');
const { port } = require('./config/env');

const server = app.listen(port, () => {
  console.log(`MediCore API listening on http://localhost:${port}`);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled promise rejection:', err);
  server.close(() => process.exit(1));
});
