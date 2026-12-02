const { Sequelize } = require('sequelize');
const config = require('../config');

const logging = config.NODE_ENV === 'test' ? false : console.log;

const sequelize =
  config.DATABASE.dialect === 'sqlite'
    ? new Sequelize({
        dialect: 'sqlite',
        storage: config.DATABASE.storage,
        logging,
      })
    : new Sequelize(config.DATABASE.name, config.DATABASE.user, config.DATABASE.pass, {
        host: config.DATABASE.host,
        port: config.DATABASE.port,
        dialect: config.DATABASE.dialect,
        logging,
      });

const User = require('./user')(sequelize);
const Item = require('./item')(sequelize);

User.hasMany(Item, { onDelete: 'CASCADE' });
Item.belongsTo(User);

module.exports = { sequelize, User, Item };
