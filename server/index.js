const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');

const asyncHandler = require('./utils/asyncHandler');
const errorHandler = require('./utils/errorHandler');
const validate = require('./utils/validation');
const { Sequelize, DataTypes } = require('sequelize');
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
function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ message: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

app.post(
  '/register',
  [body('username').notEmpty(), body('password').notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    try {
      const hashed = await bcrypt.hash(password, 10);
      const user = await User.create({ username, password: hashed });
      const token = jwt.sign({ id: user.id, username }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
      res.json({ token });
    } catch (err) {
      res.status(400).json({ message: 'User exists' });
    }
  })
);

app.post(
  '/login',
  [body('username').notEmpty(), body('password').notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, username }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
    res.json({ token });
  })
);

app.get(
  '/api/items',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const items = await Item.findAll({ where: { UserId: req.user.id } });
    res.json(items);
  })
);

app.post(
  '/api/items',
  authMiddleware,
  [body('name').notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.create({ ...req.body, UserId: req.user.id });
    res.status(201).json(item);
  })
);

app.put(
  '/api/items/:id',
  authMiddleware,
  [body('name').optional().notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await item.update(req.body);
    res.json(item);
  })
);

app.delete(
  '/api/items/:id',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await item.destroy();
    res.status(204).end();
  })
);

app.use(errorHandler);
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
