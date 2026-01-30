'use strict';

const chai = require('chai');

const expect = chai.expect;
const Support = require('../../support');

const current = Support.sequelize;
const sinon = require('sinon');
const { DataTypes } = require('@sequelize/core');

const expectsql = Support.expectsql;
const sql = current.dialect.queryGenerator;

describe(Support.getTestDialectTeaser('Model'), () => {
  describe('method exists', () => {
    beforeEach(function () {
      this.stub = sinon.stub(current.queryInterface, 'rawExists');
    });

    afterEach(function () {
      this.stub.restore();
    });

    it('should call queryInterface.rawExists', async function () {
      const Model = current.define('ExistsModel1', {
        username: DataTypes.STRING,
      });
      this.stub.resolves(false);

      await Model.exists({ where: { id: 42 } });
      expect(this.stub.called).to.be.true;
    });

    it('should return false when no record exists', async function () {
      const Model = current.define('ExistsModel2', {
        username: DataTypes.STRING,
      });
      this.stub.resolves(false);

      const exists = await Model.exists({ where: { id: 42 } });
      expect(exists).to.be.false;
    });

    it('should return true when a record exists', async function () {
      const Model = current.define('ExistsModel3', {
        username: DataTypes.STRING,
      });
      this.stub.resolves(true);

      const exists = await Model.exists({ where: { id: 42 } });
      expect(exists).to.be.true;
    });

    it('should work without any options', async function () {
      const Model = current.define('ExistsModel4', {
        username: DataTypes.STRING,
      });
      this.stub.resolves(true);

      const exists = await Model.exists();
      expect(exists).to.be.true;
      expect(this.stub.called).to.be.true;
    });

    it('should pass where clause to rawExists', async function () {
      const Model = current.define('ExistsModel5', {
        username: DataTypes.STRING,
      });
      this.stub.resolves(false);

      await Model.exists({ where: { username: 'test' } });
      const callArgs = this.stub.getCall(0).args[1];
      expect(callArgs).to.be.an('object').to.have.property('where');
      expect(callArgs.where).to.deep.equal({ username: 'test' });
    });

    describe('generated SQL', () => {
      it('should generate SELECT EXISTS with WHERE clause', () => {
        const User = current.define('User', {
          username: DataTypes.STRING,
        });

        // Use selectExistsQuery which is the new method
        const generatedSql = sql.selectExistsQuery(
          User.getTableName(),
          {
            where: { username: 'test' },
            model: User,
          },
          User,
        );

        expectsql(generatedSql, {
          default:
            `SELECT EXISTS(SELECT 1 AS [_] FROM [Users] AS [User] WHERE [User].[username] = 'test') AS [exists];`,
          postgres:
            `SELECT EXISTS(SELECT 1 AS "_" FROM "Users" AS "User" WHERE "User"."username" = 'test') AS "exists";`,
          mssql:
            `SELECT EXISTS(SELECT 1 AS [_] FROM [Users] AS [User] WHERE [User].[username] = N'test') AS [exists];`,
          db2: `SELECT EXISTS(SELECT 1 AS "_" FROM "Users" AS "User" WHERE "User"."username" = 'test') AS "exists";`,
          ibmi: `SELECT EXISTS(SELECT 1 AS "_" FROM "Users" AS "User" WHERE "User"."username" = 'test') AS "exists";`,
        });
      });

      it('should generate SELECT EXISTS without WHERE when no conditions', () => {
        const User = current.define('User2', {
          username: DataTypes.STRING,
        });

        const generatedSql = sql.selectExistsQuery(
          User.getTableName(),
          {
            model: User,
          },
          User,
        );

        expectsql(generatedSql, {
          default: `SELECT EXISTS(SELECT 1 AS [_] FROM [User2s] AS [User2]) AS [exists];`,
          postgres: `SELECT EXISTS(SELECT 1 AS "_" FROM "User2s" AS "User2") AS "exists";`,
          mssql: `SELECT EXISTS(SELECT 1 AS [_] FROM [User2s] AS [User2]) AS [exists];`,
          db2: `SELECT EXISTS(SELECT 1 AS "_" FROM "User2s" AS "User2") AS "exists";`,
          ibmi: `SELECT EXISTS(SELECT 1 AS "_" FROM "User2s" AS "User2") AS "exists";`,
        });
      });

      it('should generate SELECT EXISTS with multiple WHERE conditions', () => {
        const User = current.define('User3', {
          username: DataTypes.STRING,
          age: DataTypes.INTEGER,
        });

        const generatedSql = sql.selectExistsQuery(
          User.getTableName(),
          {
            where: { username: 'test', age: 25 },
            model: User,
          },
          User,
        );

        expectsql(generatedSql, {
          default:
            `SELECT EXISTS(SELECT 1 AS [_] FROM [User3s] AS [User3] WHERE [User3].[username] = 'test' AND [User3].[age] = 25) AS [exists];`,
          postgres:
            `SELECT EXISTS(SELECT 1 AS "_" FROM "User3s" AS "User3" WHERE "User3"."username" = 'test' AND "User3"."age" = 25) AS "exists";`,
          mssql:
            `SELECT EXISTS(SELECT 1 AS [_] FROM [User3s] AS [User3] WHERE [User3].[username] = N'test' AND [User3].[age] = 25) AS [exists];`,
          db2: `SELECT EXISTS(SELECT 1 AS "_" FROM "User3s" AS "User3" WHERE "User3"."username" = 'test' AND "User3"."age" = 25) AS "exists";`,
          ibmi: `SELECT EXISTS(SELECT 1 AS "_" FROM "User3s" AS "User3" WHERE "User3"."username" = 'test' AND "User3"."age" = 25) AS "exists";`,
        });
      });

      it('should use SELECT EXISTS(...) syntax for all dialects', () => {
        const User = current.define('User4', {
          username: DataTypes.STRING,
        });

        const generatedSql = sql.selectExistsQuery(
          User.getTableName(),
          {
            where: { username: 'john' },
            model: User,
          },
          User,
        );

        // Verify it uses EXISTS keyword for all dialects
        expect(generatedSql).to.include('SELECT EXISTS(');
        expect(generatedSql).to.match(/\) AS .exists.;$/);
        // Verify the inner query structure
        expect(generatedSql).to.include('SELECT 1 AS');
      });
    });
  });
});
