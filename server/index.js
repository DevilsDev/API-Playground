const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config');
const { sequelize } = require('./models');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const JWT_SECRET = process.env.JWT_SECRET || 'secretkey';
const TOKEN_EXPIRY = '1h';

const env = process.env.NODE_ENV || 'development';
let sequelize;

if (env === 'production') {
  const dialect = process.env.DB_DIALECT || 'postgres';
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || undefined,
      dialect,
    }
  );
} else {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
  });
}

const User = sequelize.define('User', {
  username: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

const Item = sequelize.define('Item', {
  name: DataTypes.STRING,
  description: DataTypes.STRING,
});

User.hasMany(Item);
Item.belongsTo(User);

async function initDb() {
  await sequelize.sync();
}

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
