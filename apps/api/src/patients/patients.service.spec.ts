import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Database } from '../database/database.module';
import { PatientsService } from './patients.service';
import { ListPatientsDto } from './patients.dto';

const patient = {
  findMany: jest.fn(),
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  count: jest.fn(),
};
const service = new PatientsService({
  patient,
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
} as unknown as Database);
const dto = {
  firstName: 'Ada',
  lastName: 'King',
  email: 'ada@example.com',
  dob: '1980-10-02',
  phoneNumber: '5551234567',
};
const dbError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('db error', { code, clientVersion: 'test' });
beforeEach(() => {
  jest.resetAllMocks();
});

it('uses a stable ordering and the same search predicate for rows and count', async () => {
  patient.findMany.mockResolvedValue([dto]);
  patient.count.mockResolvedValue(11);
  const query = { ...new ListPatientsDto(), page: 2, search: ' Ada   King ' };
  expect(await service.list(query)).toEqual({ page: 2, limit: 10, total: 11, data: [dto] });
  const where = {
    deletedAt: null,
    AND: ['Ada', 'King'].map((term) => ({
      OR: ['firstName', 'lastName', 'email', 'phoneNumber'].map((field) => ({
        [field]: { contains: term, mode: 'insensitive' },
      })),
    })),
  };
  expect(patient.findMany).toHaveBeenCalledWith({
    select: expect.objectContaining({ version: true }),
    where,
    skip: 10,
    take: 10,
    orderBy: [{ lastName: 'asc' }, { id: 'asc' }],
  });
  expect(patient.count).toHaveBeenCalledWith({ where });
});
it('rejects unlisted sorts before querying', async () => {
  await expect(
    service.list({ ...new ListPatientsDto(), sortBy: 'email' as never }),
  ).rejects.toThrow(BadRequestException);
  expect(patient.findMany).not.toHaveBeenCalled();
});
it('maps uniqueness violations on both write paths', async () => {
  patient.create.mockRejectedValue(dbError('P2002'));
  patient.update.mockRejectedValue(dbError('P2002'));
  await expect(service.create(dto)).rejects.toThrow(ConflictException);
  await expect(service.update('id', dto)).rejects.toThrow(ConflictException);
});
it('sets deletedAt once, conditionally on an active id', async () => {
  await expect(service.remove('id')).resolves.toEqual({ ok: true });
  expect(patient.update).toHaveBeenCalledWith({
    select: expect.objectContaining({ version: true }),
    where: { id: 'id', deletedAt: null },
    data: { deletedAt: expect.any(Date), version: { increment: 1 } },
  });
});
it('reports missing or deleted records consistently', async () => {
  patient.update.mockRejectedValue(dbError('P2025'));
  await expect(service.detail('id')).rejects.toThrow(NotFoundException);
  await expect(service.update('id', dto)).rejects.toThrow(NotFoundException);
  await expect(service.remove('id')).rejects.toThrow(NotFoundException);
});
