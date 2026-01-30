'use strict';

const chai = require('chai');

const expect = chai.expect;
const Support = require('../support');
const { DataTypes } = require('@sequelize/core');

const current = Support.sequelize;

describe(Support.getTestDialectTeaser('Model'), () => {
  describe('exists', () => {
    beforeEach(async function () {
      this.User = this.sequelize.define('User', {
        username: DataTypes.STRING,
        age: DataTypes.INTEGER,
      });
      this.Project = this.sequelize.define('Project', {
        name: DataTypes.STRING,
      });

      this.User.hasMany(this.Project);
      this.Project.belongsTo(this.User);

      await this.sequelize.sync({ force: true });
    });

    it('should return true when a matching record exists', async function () {
      await this.User.create({ username: 'foo' });

      const exists = await this.User.exists({ where: { username: 'foo' } });
      expect(exists).to.be.true;
    });

    it('should return false when no matching record exists', async function () {
      const exists = await this.User.exists({
        where: { username: 'nonexistent' },
      });
      expect(exists).to.be.false;
    });

    it('should return true when called without options on a non-empty table', async function () {
      await this.User.create({ username: 'foo' });

      const exists = await this.User.exists();
      expect(exists).to.be.true;
    });

    it('should return false when called without options on an empty table', async function () {
      const exists = await this.User.exists();
      expect(exists).to.be.false;
    });

    it('should work with multiple where conditions', async function () {
      await this.User.bulkCreate([
        { username: 'foo', age: 25 },
        { username: 'bar', age: 30 },
      ]);

      const exists1 = await this.User.exists({
        where: { username: 'foo', age: 25 },
      });
      expect(exists1).to.be.true;

      const exists2 = await this.User.exists({
        where: { username: 'foo', age: 30 },
      });
      expect(exists2).to.be.false;
    });

    it('should support include', async function () {
      await this.User.bulkCreate([{ username: 'foo' }, { username: 'bar' }]);

      const user = await this.User.findOne({ where: { username: 'foo' } });
      await user.createProject({ name: 'project1' });

      const exists1 = await this.User.exists({
        include: [
          {
            model: this.Project,
            where: { name: 'project1' },
          },
        ],
      });
      expect(exists1).to.be.true;

      const exists2 = await this.User.exists({
        include: [
          {
            model: this.Project,
            where: { name: 'nonexistent' },
          },
        ],
      });
      expect(exists2).to.be.false;
    });

    it('should be able to use where clause on included models', async function () {
      await this.User.bulkCreate([{ username: 'foo' }, { username: 'bar' }]);

      const user = await this.User.findOne({ where: { username: 'foo' } });
      await user.createProject({ name: 'project1' });

      const exists1 = await this.User.exists({
        include: [this.Project],
        where: {
          '$Projects.name$': 'project1',
        },
      });
      expect(exists1).to.be.true;

      const exists2 = await this.User.exists({
        include: [this.Project],
        where: {
          '$Projects.name$': 'nonexistent',
        },
      });
      expect(exists2).to.be.false;
    });

    if (current.dialect.supports.transactions) {
      it('supports transactions', async function () {
        const sequelize = await Support.prepareTransactionTest(this.sequelize);
        const TransactionUser = sequelize.define('TransactionUser', { username: DataTypes.STRING });

        await TransactionUser.sync({ force: true });
        const t = await sequelize.startUnmanagedTransaction();
        await TransactionUser.create({ username: 'foo' }, { transaction: t });

        // Without transaction, record should not be visible
        const exists1 = await TransactionUser.exists({ where: { username: 'foo' } });
        expect(exists1).to.be.false;

        // With transaction, record should be visible
        const exists2 = await TransactionUser.exists({
          where: { username: 'foo' },
          transaction: t,
        });
        expect(exists2).to.be.true;

        await t.rollback();
      });
    }

    describe('paranoid', () => {
      beforeEach(async function () {
        this.ParanoidUser = this.sequelize.define(
          'ParanoidUser',
          {
            username: DataTypes.STRING,
          },
          {
            paranoid: true,
          },
        );

        await this.ParanoidUser.sync({ force: true });
      });

      it('should not find soft-deleted records by default', async function () {
        const user = await this.ParanoidUser.create({ username: 'foo' });
        await user.destroy();

        const exists = await this.ParanoidUser.exists({
          where: { username: 'foo' },
        });
        expect(exists).to.be.false;
      });

      it('should find soft-deleted records when paranoid is false', async function () {
        const user = await this.ParanoidUser.create({ username: 'foo' });
        await user.destroy();

        const exists = await this.ParanoidUser.exists({
          where: { username: 'foo' },
          paranoid: false,
        });
        expect(exists).to.be.true;
      });

      it('should find non-deleted records when paranoid is true', async function () {
        await this.ParanoidUser.create({ username: 'foo' });

        const exists = await this.ParanoidUser.exists({
          where: { username: 'foo' },
          paranoid: true,
        });
        expect(exists).to.be.true;
      });
    });

    describe('scopes', () => {
      beforeEach(async function () {
        this.ScopedUser = this.sequelize.define(
          'ScopedUser',
          {
            username: DataTypes.STRING,
            active: DataTypes.BOOLEAN,
          },
          {
            defaultScope: {
              where: { active: true },
            },
            scopes: {
              inactive: {
                where: { active: false },
              },
            },
          },
        );

        await this.ScopedUser.sync({ force: true });
      });

      it('should apply default scope', async function () {
        await this.ScopedUser.bulkCreate([
          { username: 'active', active: true },
          { username: 'inactive', active: false },
        ]);

        const exists1 = await this.ScopedUser.exists({
          where: { username: 'active' },
        });
        expect(exists1).to.be.true;

        const exists2 = await this.ScopedUser.exists({
          where: { username: 'inactive' },
        });
        expect(exists2).to.be.false;
      });

      it('should apply named scope', async function () {
        await this.ScopedUser.bulkCreate([
          { username: 'active', active: true },
          { username: 'inactive', active: false },
        ]);

        const exists1 = await this.ScopedUser.scope('inactive').exists({
          where: { username: 'inactive' },
        });
        expect(exists1).to.be.true;

        const exists2 = await this.ScopedUser.scope('inactive').exists({
          where: { username: 'active' },
        });
        expect(exists2).to.be.false;
      });

      it('should work with unscoped', async function () {
        await this.ScopedUser.bulkCreate([
          { username: 'active', active: true },
          { username: 'inactive', active: false },
        ]);

        const exists = await this.ScopedUser.unscoped().exists({
          where: { username: 'inactive' },
        });
        expect(exists).to.be.true;
      });
    });
  });
});
