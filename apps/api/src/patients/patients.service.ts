import {
  ConflictException,
  Injectable,
  NotFoundException,
  PreconditionFailedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Database } from '../database/database.module';
import { ListPatientsDto, PatientDto } from './patients.dto';
import { patientFields, patientQuery, patientSelect } from './patient.query';

@Injectable()
export class PatientsService {
  constructor(private readonly db: Database) {}

  async list(filters: ListPatientsDto) {
    const query = patientQuery(filters);
    const [data, total] = await this.db.$transaction(
      [this.db.patient.findMany(query), this.db.patient.count({ where: query.where })],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { data, total, page: filters.page, limit: filters.limit };
  }

  async detail(id: string) {
    const patient = await this.db.patient.findUnique({
      where: { id, deletedAt: null },
      select: patientSelect,
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  create(dto: PatientDto) {
    return this.write(() =>
      this.db.patient.create({ data: patientFields(dto), select: patientSelect }),
    );
  }

  update(id: string, dto: PatientDto, version?: number) {
    return this.change(id, patientFields(dto), version);
  }

  async remove(id: string, version?: number) {
    await this.change(id, { deletedAt: new Date() }, version);
    return { ok: true };
  }

  private change(id: string, fields: Prisma.PatientUpdateInput, version?: number) {
    // Check and increment in the same SQL update. A preflight read would race.
    return this.write(
      () =>
        this.db.patient.update({
          where: { id, deletedAt: null, ...(version === undefined ? {} : { version }) },
          data: { ...fields, version: { increment: 1 } },
          select: patientSelect,
        }),
      version === undefined ? undefined : id,
    );
  }

  private async write<T>(run: () => Promise<T>, conditionalId?: string) {
    try {
      return await run();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException('A patient with this email already exists');
        if (error.code === 'P2025') {
          // Only classify after a failed conditional write. Archived records remain 404.
          if (
            conditionalId &&
            (await this.db.patient.findUnique({
              where: { id: conditionalId, deletedAt: null },
              select: { id: true },
            }))
          ) {
            throw new PreconditionFailedException(
              'This patient was changed by another user. Review the latest record.',
            );
          }
          throw new NotFoundException('Patient not found');
        }
      }
      throw error;
    }
  }
}
