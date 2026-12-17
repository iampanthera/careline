import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { RequirePermission } from '../auth/access';
import { PatientsService } from './patients.service';
import { ListPatientsDto, PatientDto } from './patients.dto';
import { ChaosInterceptor } from './chaos.interceptor';

// A single strong, quoted integer tag. Older API clients may omit the header.
function expectedVersion(tag?: string) {
  if (tag === undefined) return undefined;
  const version = Number(/^"([1-9]\d{0,9})"$/.exec(tag)?.[1]);
  if (!Number.isInteger(version) || version > 2147483647)
    throw new BadRequestException('Expected a quoted patient version in If-Match');
  return version;
}

function tagged<T extends { version: number }>(res: Response, patient: T) {
  res.setHeader('ETag', '"' + patient.version + '"');
  return patient;
}

@Controller('patients')
@UseInterceptors(ChaosInterceptor)
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  list(@Query() query: ListPatientsDto) {
    return this.patients.list(query);
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    return tagged(res, await this.patients.detail(id));
  }

  @RequirePermission('patients.create')
  @Post()
  async create(@Body() body: PatientDto, @Res({ passthrough: true }) res: Response) {
    return tagged(res, await this.patients.create(body));
  }

  @RequirePermission('patients.edit')
  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatientDto,
    @Headers('if-match') tag: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    return tagged(res, await this.patients.update(id, body, expectedVersion(tag)));
  }

  @RequirePermission('patients.delete')
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @Headers('if-match') tag?: string) {
    return this.patients.remove(id, expectedVersion(tag));
  }
}
