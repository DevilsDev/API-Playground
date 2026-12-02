const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { User } = require('../models');
const config = require('../config');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../utils/validation');

const router = express.Router();

router.post(
  '/register',
  [
    body('username').isString().trim().notEmpty().withMessage('Username is required'),
    body('password')
      .isString()
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const hashed = await bcrypt.hash(password, 10);
    let user;
    try {
      user = await User.create({ username, password: hashed });
    } catch (err) {
      if (err.name === 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ message: 'User exists' });
      }
      throw err;
    }
    const token = jwt.sign({ id: user.id, username: user.username }, config.JWT_SECRET, {
      expiresIn: config.TOKEN_EXPIRY,
    });
    res.status(201).json({ token });
  })
);

router.post(
  '/login',
  [
    body('username').isString().trim().notEmpty().withMessage('Username is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, username: user.username }, config.JWT_SECRET, {
      expiresIn: config.TOKEN_EXPIRY,
    });
    res.json({ token });
  })
);

module.exports = router;
