import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MailModule } from '../mail/mail.module.js';
import { AuthController } from './controllers/auth.controller.js';
import { UsersController } from './controllers/users.controller.js';
import { AuthGuard } from './guards/auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { AuthService } from './services/auth.service.js';
import { OtpService } from './services/otp.service.js';
import { PasswordService } from './services/password.service.js';
import { TokenService } from './services/token.service.js';
import { UsersService } from './services/users.service.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController, UsersController],
  providers: [
    PasswordService,
    TokenService,
    OtpService,
    AuthService,
    UsersService,
    AuthGuard,
    RolesGuard,
    // Registered globally in order: authenticate first, then enforce @Roles().
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [
    PasswordService,
    TokenService,
    OtpService,
    AuthService,
    UsersService,
    AuthGuard,
    RolesGuard,
  ],
})
export class UsersModule {}
