const express = require('express');
const { Item } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const items = await Item.findAll({ where: { UserId: req.user.id } });
  res.json(items);
});

router.post('/', authMiddleware, async (req, res) => {
  const item = await Item.create({ ...req.body, UserId: req.user.id });
  res.status(201).json(item);
});

router.put('/:id', authMiddleware, async (req, res) => {
  const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!item) return res.status(404).json({ message: 'Item not found' });
  await item.update(req.body);
  res.json(item);
});

router.delete('/:id', authMiddleware, async (req, res) => {
  const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!item) return res.status(404).json({ message: 'Item not found' });
  await item.destroy();
  res.status(204).end();
});

module.exports = router;
