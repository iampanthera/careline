import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configure } from '../src/common/http';
import { Database } from '../src/database/database.module';

let app: INestApplication, db: Database, admin: string, viewer: string;
const schema = 'test_' + randomUUID().replaceAll('-', '');
const record = {
  firstName: 'Asha',
  lastName: 'Smith',
  email: 'asha@example.com',
  phoneNumber: '+12125550100',
  dob: '2000-02-29',
};
const http = () => request(app.getHttpServer());
const login = (email: string, password = 'Demo123!') =>
  http().post('/auth/login').send({ email, password });
const auth = (token: string) => ({ Authorization: 'Bearer ' + token, 'x-no-chaos': 'true' });
beforeAll(async () => {
  // Use the local Compose service by default. Production DATABASE_URL is deliberately ignored.
  config({ path: '../../.env', quiet: true });
  const password = encodeURIComponent(process.env.POSTGRES_PASSWORD || 'clinic');
  const url = new URL(
    process.env.TEST_DATABASE_URL ??
      `postgresql://clinic:${password}@127.0.0.1:${process.env.DB_PORT || 5432}/clinic`,
  );

  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.href;
  process.env.JWT_SECRET = 'test-only-ephemeral-secret-' + randomUUID();
  execFileSync('prisma', ['migrate', 'deploy'], { env: process.env });
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configure(module.createNestApplication());
  await app.init();
  db = app.get(Database);
  const passwordHash = await hash('Demo123!', 4);
  await db.user.createMany({
    data: [
      { email: 'admin@clinic.io', passwordHash, role: 'ADMIN' },
      { email: 'user@clinic.io', passwordHash, role: 'USER' },
    ],
  });
  admin = (await login('admin@clinic.io').expect(200)).body.token;
  viewer = (await login('user@clinic.io').expect(200)).body.token;
}, 60000);

afterAll(async () => {
  // The schema identifier is a local UUID, never supplied by an environment variable or request.
  try {
    await db?.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  } finally {
    await app?.close();
  }
});

it('exposes health, authenticates, and returns traceable errors', async () => {
  await http().get('/health').expect(200, { ok: true });
  const result = await login('ADMIN@clinic.io').expect(200);
  expect(result.body).toEqual({
    token: expect.any(String),
    user: { email: 'admin@clinic.io', role: 'admin' },
  });
  await login('invalid').expect(400);
  await http()
    .get('/auth/session')
    .set(auth(viewer))
    .expect(200)
    .expect(({ body }) => {
      expect(body).toEqual({
        email: 'user@clinic.io',
        role: 'user',
        exp: expect.any(Number),
        permissions: [],
      });
    });
  await login('user@clinic.io', 'wrong').expect(401);
  await http().get('/patients').set(auth('invalid')).expect(401);
  const { body, headers } = await http().get('/patients?search=sensitive').expect(401);
  expect(body).toEqual({
    statusCode: 401,
    message: expect.any(String),
    timestamp: expect.any(String),
    error: 'Unauthorized',
    path: '/patients',
    requestId: headers['x-request-id'],
  });
});
it.each(['admin@clinic.io', 'user@clinic.io'])(
  'rejects uppercase role claims for %s',
  async (email) => {
    const { id, role } = await db.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, role: true },
    });
    const token = await app.get(JwtService).signAsync({ sub: id, email, role }, { expiresIn: 60 });
    await http().get('/auth/session').set(auth(token)).expect(401);
  },
);

it('denies every write to viewers and requires authentication', async () => {
  for (const token of [viewer, '']) {
    const id = randomUUID();
    for (const operation of [
      http().post('/patients'),
      http().put('/patients/' + id),
      http().delete('/patients/' + id),
    ]) {
      await operation
        .set(auth(token))
        .send(record)
        .expect(token ? 403 : 401);
    }
  }
});
it('applies role policy changes to the session and each action with the same token', async () => {
  const where = { role: 'ADMIN' as const };
  const original = await db.rolePolicy.findUniqueOrThrow({ where });
  const session = () => http().get('/auth/session').set(auth(admin)).expect(200);
  expect((await session()).body.permissions).toEqual([
    'patients.create',
    'patients.edit',
    'patients.delete',
  ]);

  const dto = { ...record, email: 'policy@example.com' };
  const { body } = await http().post('/patients').set(auth(admin)).send(dto).expect(201);
  const path = '/patients/' + body.id;
  try {
    await db.rolePolicy.update({ where, data: { permissions: ['patients.edit'] } });
    expect((await session()).body.permissions).toEqual(['patients.edit']);
    await http().post('/patients').set(auth(admin)).send(record).expect(403);
    await http().delete(path).set(auth(admin)).expect(403);
    await http()
      .put(path)
      .set(auth(admin))
      .send({ ...dto, firstName: 'Sam' })
      .expect(200);
  } finally {
    await db.rolePolicy.update({ where, data: { permissions: original.permissions } });
    await http().delete(path).set(auth(admin)).expect(200);
  }
});

it('uses the current account role when an issued token still names the previous role', async () => {
  const where = { email: 'admin@clinic.io' };
  try {
    await db.user.update({ where, data: { role: 'USER' } });
    const { body } = await http().get('/auth/session').set(auth(admin)).expect(200);
    expect(body).toMatchObject({ role: 'user', permissions: [] });
    await http().post('/patients').set(auth(admin)).send(record).expect(403);
    await http().get('/patients').set(auth(admin)).expect(200);
  } finally {
    await db.user.update({ where, data: { role: 'ADMIN' } });
  }
});

it('rejects malformed queries, unknown properties, invalid ids and dates', async () => {
  for (const query of [
    'limit=101',
    'limit=0',
    'page=1.5',
    'sortBy=email',
    'sortOrder=random',
    'unexpected=true',
  ])
    await http()
      .get('/patients?' + query)
      .set(auth(viewer))
      .expect(400);
  await http().get('/patients/bad').set(auth(viewer)).expect(400);
  for (const invalid of [
    { role: 'ADMIN' },
    { dob: '1999-02-29' },
    { dob: '3000-12-31' },
    { phoneNumber: 'abc' },
    { email: 'oops' },
    { firstName: '  ' },
  ]) {
    await http()
      .post('/patients')
      .set(auth(admin))
      .send({ ...record, ...invalid })
      .expect(400);
  }
});
it('rejects null bytes in names and search before PostgreSQL sees them', async () => {
  for (const field of ['firstName', 'lastName']) {
    const { body } = await http()
      .post('/patients')
      .set(auth(admin))
      .send({ ...record, [field]: 'A\0da' })
      .expect(400);
    expect(body.message).toContain(field + ' cannot contain a null character');
  }
  const { body } = await http()
    .get('/patients')
    .set(auth(viewer))
    .query({ search: 'Ada\0' })
    .expect(400);
  expect(body.message).toContain('search cannot contain a null character');
});

it('rejects unpaired surrogates and preserves valid characters outside the BMP', async () => {
  const dto = { ...record, email: 'unicode@example.org', lastName: '𠮷田' };
  const { body } = await http().post('/patients').set(auth(admin)).send(dto).expect(201);
  expect(body.lastName).toBe(dto.lastName);
  const path = '/patients/' + body.id;
  await http()
    .put(path)
    .set(auth(admin))
    .send({ ...dto, firstName: 'A\ud800da' })
    .expect(400);
  await http()
    .post('/patients')
    .set(auth(admin))
    .send({ ...dto, lastName: 'A\udc00' })
    .expect(400);
  await http().delete(path).set(auth(admin)).expect(200);
});

it('returns a traceable 413 for oversized JSON without echoing the request', async () => {
  const { body, headers } = await http()
    .post('/patients')
    .set(auth(admin))
    .send({ ...record, firstName: 'x'.repeat(101 * 1024) })
    .expect(413);
  expect(headers['x-request-id']).toBeTruthy();
  expect(body).toEqual({
    statusCode: 413,
    error: 'Payload Too Large',
    message: 'Payload Too Large',
    path: '/patients',
    requestId: headers['x-request-id'],
    timestamp: expect.any(String),
  });
});

it('maintains the contract across create, list, detail, update and soft delete', async () => {
  const add = (email: string) =>
    http()
      .post('/patients')
      .set(auth(admin))
      .send({ ...record, email });
  const { body } = await add(record.email.toUpperCase()).expect(201);
  expect(body.email).toBe(record.email);
  await add(record.email).expect(409);
  const other = 'other@example.com';
  await add(other).expect(201);
  const path = '/patients/' + body.id;
  await http().get(path).set(auth(viewer)).expect(200, body);
  for (const search of [
    'aSHA',
    'sMIth',
    'Asha Smith',
    '  SMITH  asha ',
    'Smith, Asha',
    '  ,SMITH,,asha, ',
    'Example',
    '5550100',
    '(212) 555-0100',
  ]) {
    const list = await http()
      .get('/patients')
      .query({ page: 2, limit: 1, sortBy: 'dob', sortOrder: 'desc', search })
      .set(auth(viewer))
      .expect(200);
    expect(list.body).toEqual({
      data: [expect.objectContaining({ lastName: 'Smith' })],
      total: 2,
      page: 2,
      limit: 1,
    });
  }
  for (const [search, total] of [
    ['Smith other@example.com', 1],
    ['Asha Missing', 0],
    ['Smith,Missing', 0],
    ['Smith %', 0],
    ['212 0100', 0],
  ] as const) {
    const list = await http().get('/patients').query({ search }).set(auth(viewer)).expect(200);
    expect(list.body.total).toBe(total);
  }
  const edit = (email: string) =>
    http()
      .put(path)
      .set(auth(admin))
      .send({ ...record, email, lastName: 'Lee' });
  await edit(other).expect(409);
  expect((await edit(record.email).expect(200)).body.lastName).toBe('Lee');
  await http().delete(path).set(auth(admin)).expect(200, { ok: true });
  await http().get(path).set(auth(admin)).expect(404);
  await edit(record.email).expect(404);
  await http().delete(path).set(auth(admin)).expect(404);
  await add(record.email).expect(409);
  const list = await http().get('/patients?search=Lee').set(auth(admin)).expect(200);
  expect(list.body.total).toBe(0);
  expect((await db.patient.findUniqueOrThrow({ where: { id: body.id } })).deletedAt).toBeInstanceOf(
    Date,
  );
});

it('accepts only one writer with the same version and distinguishes stale deletes from missing IDs', async () => {
  const dto = { ...record, email: 'concurrent@example.com' };
  const created = await http().post('/patients').set(auth(admin)).send(dto).expect(201);
  const path = '/patients/' + created.body.id;
  expect(created.headers.etag).toBe('"1"');
  const edit = (tag: string, firstName: string) =>
    http()
      .put(path)
      .set(auth(admin))
      .set('If-Match', tag)
      .send({ ...dto, firstName });
  await edit('invalid', 'Sam').expect(400);
  const writes = await Promise.all([edit('"1"', 'Sam'), edit('"1"', 'Kim')]);
  expect(writes.map((r) => r.status).sort()).toEqual([200, 412]);
  const saved = writes.find((r) => r.status === 200)!;
  expect(saved.headers.etag).toBe('"2"');
  expect(saved.body.version).toBe(2);
  const read = await http().get(path).set(auth(viewer)).expect(200, saved.body);
  expect(read.headers.etag).toBe(saved.headers.etag);
  const remove = (tag: string) => http().delete(path).set(auth(admin)).set('If-Match', tag);
  await remove('"1"').expect(412);
  await remove('"2"').expect(200);
  await edit('"2"', 'Sam').expect(404);
  await remove('"2"').expect(404);
});

it('sorts distinct dates and uses ID to break ties across page boundaries', async () => {
  const rows = await Promise.all(
    ['2000-01-01', '1980-01-01', '2000-01-01'].map(async (dob, i) => {
      const response = await http()
        .post('/patients')
        .set(auth(admin))
        .send({
          ...record,
          dob,
          email: 'sort' + i + '@example.org',
          lastName: 'Sortcheck',
          phoneNumber: '(212) 555-0123',
        })
        .expect(201);
      expect(response.body.phoneNumber).toBe('2125550123');
      return response.body as { id: string; dob: string };
    }),
  );
  const expected = rows.sort((a, b) => b.dob.localeCompare(a.dob) || a.id.localeCompare(b.id));
  for (const [index, row] of expected.entries()) {
    const response = await http()
      .get('/patients')
      .query({ search: 'Sortcheck', sortBy: 'dob', sortOrder: 'desc', limit: 1, page: index + 1 })
      .set(auth(viewer))
      .expect(200);
    expect(response.body).toMatchObject({ total: 3, data: [{ id: row.id }] });
  }
});
