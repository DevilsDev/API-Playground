const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');

const config = require('./config');
const { sequelize } = require('./models');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));

app.use(authRoutes);
app.use('/api/items', itemRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

(async () => {
  await sequelize.sync();
  app.listen(config.PORT, () => {
    console.log(`Server listening on port ${config.PORT}`);
  });
})();
