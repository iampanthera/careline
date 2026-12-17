import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ListPatientsDto, PatientDto, sortFields } from './patients.dto';

// Only these columns belong in the public patient representation.
export const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phoneNumber: true,
  dob: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  version: true,
} satisfies Prisma.PatientSelect;

export function patientFields({ firstName, lastName, email, phoneNumber, dob }: PatientDto) {
  return {
    firstName,
    lastName,
    email,
    phoneNumber: phoneNumber.replace(/[ ().-]/g, ''),
    dob: new Date(dob),
  };
}

const phonePattern = /^[\d ().+-]+$/;

export function patientQuery({ page, limit, search, sortBy, sortOrder }: ListPatientsDto) {
  if (!sortFields.includes(sortBy)) throw new BadRequestException('Unsupported sort field');
  const where: Prisma.PatientWhereInput = { deletedAt: null };
  const input = search.trim();
  // A formatted number is a single search, even with spaces between groups.
  const terms = phonePattern.test(input) ? [input] : input.split(/[\s,]+/).filter(Boolean);
  if (terms.length) {
    where.AND = terms.map((term) => {
      // Prisma uses LIKE. Escape metacharacters so each term stays literal.
      const literal = term.replace(/[\\%_]/g, '\\$&');
      const text = { contains: literal, mode: Prisma.QueryMode.insensitive };
      const phone = phonePattern.test(term) ? term.replace(/\D/g, '') : '';
      return {
        OR: [
          { firstName: text },
          { lastName: text },
          { email: text },
          { phoneNumber: { ...text, contains: phone || literal } },
        ],
      };
    });
  }
  return {
    select: patientSelect,
    where,
    skip: (page - 1) * limit,
    take: limit,
    orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
  } satisfies Prisma.PatientFindManyArgs;
}
