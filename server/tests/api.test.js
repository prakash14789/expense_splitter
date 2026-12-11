const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');

// Database tests run only when MONGO_TEST_URI is set. Use a throwaway database.
const uri = process.env.MONGO_TEST_URI;

test('unknown route returns 404', async () => {
  await request(app).get('/api/nope').expect(404);
});

test('group and expense workflow', { skip: !uri && 'set MONGO_TEST_URI to run' }, async (t) => {
  await mongoose.connect(uri);
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  const { body: auth } = await request(app)
    .post('/api/auth/register')
    .send({ name: 'A', email: 'a@example.com', password: 'password123' })
    .expect(201);
  const bearer = `Bearer ${auth.token}`;

  await request(app).get('/api/groups').expect(401);
  await request(app).post('/api/groups').set('Authorization', bearer).send({ name: 'Flat', members: [] }).expect(201);
  await request(app).get('/api/groups/abc').set('Authorization', bearer).expect(400);

  const { body: group } = await request(app)
    .post('/api/groups')
    .set('Authorization', bearer)
    .send({ name: 'Flat', members: ['A', 'B'] })
    .expect(201);
  const url = `/api/groups/${group._id}`;
  const rent = { description: 'Rent', amount: 1000, paidBy: 'A', splitAmong: ['A', 'B'] };

  await request(app).post(`${url}/expenses`).set('Authorization', bearer).send({ ...rent, paidBy: 'Z' }).expect(400);
  await request(app).post(`${url}/expenses`).set('Authorization', bearer).send({ ...rent, amount: -5 }).expect(400);
  const { body: expense } = await request(app)
    .post(`${url}/expenses`)
    .set('Authorization', bearer)
    .send(rent)
    .expect(201);

  await request(app)
    .put(`${url}/expenses/${expense._id}`)
    .set('Authorization', bearer)
    .send({ ...rent, amount: 2000 })
    .expect(200);
  const { body } = await request(app).get(url).set('Authorization', bearer).expect(200);
  assert.deepStrictEqual(body.settlements, [{ from: 'B', to: 'A', amount: 1000 }]);

  await request(app).delete(`${url}/expenses/${expense._id}`).set('Authorization', bearer).expect(204);
  await request(app).delete(url).set('Authorization', bearer).expect(204);
});
