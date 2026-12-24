import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { Roles } from '../decorators/roles.decorator.js';
import {
  parseCreateUserInput,
  parseListUsersQuery,
  parseUpdateRoleInput,
  parseUpdateStatusInput,
  parseUpdateUserInput,
} from '../dto/user.dto.js';
import { UsersService } from '../services/users.service.js';
import type { SafeUser } from '../users.constants.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles('ADMIN')
  list(
    @CurrentUser() actor: SafeUser,
    @Query() query: Record<string, unknown>,
  ) {
    return this.usersService.list(actor, parseListUsersQuery(query));
  }

  @Get(':id')
  @Roles('ADMIN', 'SHOP_OWNER', 'USER')
  getById(@CurrentUser() actor: SafeUser, @Param('id') id: string) {
    return this.usersService.getById(actor, id);
  }

  @Post()
  @Roles('ADMIN')
  create(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    return this.usersService.create(actor, parseCreateUserInput(body));
  }

  @Patch(':id')
  @Roles('ADMIN', 'SHOP_OWNER', 'USER')
  update(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.usersService.update(actor, id, parseUpdateUserInput(body));
  }

  @Patch(':id/role')
  @Roles('ADMIN')
  updateRole(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.usersService.updateRole(actor, id, parseUpdateRoleInput(body));
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  updateStatus(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.usersService.updateStatus(
      actor,
      id,
      parseUpdateStatusInput(body),
    );
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@CurrentUser() actor: SafeUser, @Param('id') id: string) {
    return this.usersService.remove(actor, id);
  }
}
