const express = require('express');
const { body, param } = require('express-validator');
const { Item } = require('../models');
const authMiddleware = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../utils/validation');

const router = express.Router();

router.use(authMiddleware);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await Item.findAll({ where: { UserId: req.user.id } });
    res.json(items);
  })
);

router.post(
  '/',
  [
    body('name').isString().trim().notEmpty().withMessage('Name is required'),
    body('description').optional().isString().withMessage('Description must be a string'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, description } = req.body;
    const item = await Item.create({ name, description, UserId: req.user.id });
    res.status(201).json(item);
  })
);

router.put(
  '/:id',
  [
    param('id').isInt().withMessage('Invalid item ID'),
    body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty'),
    body('description').optional().isString().withMessage('Description must be a string'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.description !== undefined) updates.description = req.body.description;

    await item.update(updates);
    res.json(item);
  })
);

router.delete(
  '/:id',
  [param('id').isInt().withMessage('Invalid item ID')],
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findOne({ where: { id: req.params.id, UserId: req.user.id } });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await item.destroy();
    res.status(204).end();
  })
);

module.exports = router;
