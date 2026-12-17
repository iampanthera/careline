import { Body, Controller, Get, Req, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService, type Principal } from './auth.service';
import { LoginDto } from './login.dto';
import { Public } from './access';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('session')
  session(@Req() req: { user: Principal }) {
    const { email, role, exp, permissions } = req.user;
    return { email, role, exp, permissions };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto, @Headers('x-short-lived') short?: string) {
    return this.auth.login(dto, short === 'true');
  }
}
