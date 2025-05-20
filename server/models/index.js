const { Sequelize } = require('sequelize');
const config = require('../config');

const sequelize = new Sequelize({
  dialect: config.DATABASE.dialect,
  storage: config.DATABASE.storage,
});

const User = require('./user')(sequelize);
const Item = require('./item')(sequelize);

User.hasMany(Item);
Item.belongsTo(User);

module.exports = { sequelize, User, Item };
