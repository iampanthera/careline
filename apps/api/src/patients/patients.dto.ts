import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  NotContains,
  ValidateBy,
  isISO8601,
} from 'class-validator';
import { NormalizeEmail } from '../common/normalize-email';

function NoNullByte() {
  return NotContains('\0', { message: '$property cannot contain a null character' });
}

function ValidUnicode() {
  // Unicode mode treats a valid surrogate pair as a single code point.
  return Matches(/^\P{Surrogate}*$/u, { message: '$property must contain valid Unicode' });
}

export const sortFields = ['lastName', 'dob', 'createdAt'] as const;
export class ListPatientsDto {
  @IsString() @NoNullByte() @MaxLength(120) search = '';
  @IsIn(sortFields) sortBy: (typeof sortFields)[number] = 'lastName';
  @IsIn(['asc', 'desc']) sortOrder: 'asc' | 'desc' = 'asc';
  @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 10;
}

function Trim() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

export class PatientDto {
  @Trim()
  @IsString()
  @NoNullByte()
  @ValidUnicode()
  @Length(1, 80)
  @Matches(/\p{L}/u)
  firstName!: string;
  @Trim()
  @IsString()
  @NoNullByte()
  @ValidUnicode()
  @Length(1, 80)
  @Matches(/\p{L}/u)
  lastName!: string;
  @NormalizeEmail() @IsEmail() @MaxLength(254) email!: string;
  @Trim()
  @MaxLength(32)
  @Matches(/^(?=(?:\D*\d){7,15}\D*$)\+?[\d ().-]+$/, {
    message: 'Enter a phone number with 7 to 15 digits',
  })
  phoneNumber!: string;
  @ValidateBy({
    name: 'birthday',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        isISO8601(value, { strict: true }) &&
        value >= '0001-01-01' &&
        value <= new Date().toISOString().slice(0, 10),
      defaultMessage: () => 'dob must be a valid YYYY-MM-DD date, today or earlier',
    },
  })
  dob!: string;
}
