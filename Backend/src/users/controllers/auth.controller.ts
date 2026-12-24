import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { Public } from '../decorators/public.decorator.js';
import {
  parseChangePasswordInput,
  parseLoginInput,
  parseRegisterInput,
  parseRegisterShopInput,
  parseResendOtpInput,
  parseSelfProfileUpdate,
  parseUpgradeToShopInput,
  parseVerifyEmailInput,
} from '../dto/user.dto.js';
import { AuthService } from '../services/auth.service.js';
import type { SafeUser } from '../users.constants.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() body: unknown) {
    return this.authService.register(parseRegisterInput(body));
  }

  @Public()
  @Post('register-shop')
  registerShop(@Body() body: unknown) {
    return this.authService.registerShop(parseRegisterShopInput(body));
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() body: unknown) {
    return this.authService.verifyEmail(parseVerifyEmailInput(body));
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(200)
  resendOtp(@Body() body: unknown) {
    return this.authService.resendOtp(parseResendOtpInput(body));
  }

  @Post('upgrade-to-shop')
  upgradeToShop(@CurrentUser() user: SafeUser, @Body() body: unknown) {
    return this.authService.upgradeToShop(
      user.id,
      parseUpgradeToShopInput(body),
    );
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) {
    return this.authService.login(parseLoginInput(body));
  }

  @Post('shop-login')
  @HttpCode(200)
  shopLogin(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.username !== 'string' || !obj.username.trim()) {
      throw new BadRequestException('Shop username is required.');
    }
    if (typeof obj.password !== 'string' || !obj.password) {
      throw new BadRequestException('Shop password is required.');
    }
    return this.authService.shopLogin(obj.username, obj.password, actor);
  }

  @Get('me')
  getMe(@CurrentUser() user: SafeUser) {
    return this.authService.getMe(user.id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: SafeUser, @Body() body: unknown) {
    const { name } = parseSelfProfileUpdate(body);
    return this.authService.updateMe(user.id, name);
  }

  @Patch('change-password')
  changePassword(@CurrentUser() user: SafeUser, @Body() body: unknown) {
    return this.authService.changePassword(
      user.id,
      parseChangePasswordInput(body),
    );
  }
}
