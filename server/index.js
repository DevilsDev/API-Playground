const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const config = require('./config');
const { sequelize } = require('./models');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const errorHandler = require('./utils/errorHandler');

const app = express();

app.use(cors({ origin: config.CORS_ORIGIN }));
app.use(express.json());
if (config.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(authRoutes);
app.use('/api/items', itemRoutes);

app.use(errorHandler);

async function start() {
  await sequelize.sync();
  return new Promise((resolve) => {
    const server = app.listen(config.PORT, () => {
      console.log(`Server listening on port ${config.PORT}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
