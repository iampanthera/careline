import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../common/normalize-email';

export class LoginDto {
  @NormalizeEmail() @IsEmail() @MaxLength(254) email!: string;
  @IsString() @Length(1, 72) password!: string;
}
