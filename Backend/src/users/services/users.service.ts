import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateRoleInput,
  UpdateStatusInput,
  UpdateUserInput,
} from '../dto/user.dto.js';
import { SAFE_USER_SELECT, type SafeUser } from '../users.constants.js';
import { PasswordService } from './password.service.js';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async list(
    actor: SafeUser,
    query: ListUsersQuery,
  ): Promise<{
    data: SafeUser[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only ADMIN can list all users.');
    }

    const where: Record<string, unknown> = {};
    if (query.shopId) where.shopId = query.shopId;
    if (query.role) where.role = query.role;
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [total, data] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: SAFE_USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
    ]);

    return {
      data: data as SafeUser[],
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getById(actor: SafeUser, targetId: string): Promise<SafeUser> {
    const target = (await this.prisma.user.findUnique({
      where: { id: targetId },
      select: SAFE_USER_SELECT,
    })) as SafeUser | null;

    if (!target) {
      throw new NotFoundException('User not found.');
    }

    if (actor.role !== 'ADMIN' && actor.id !== target.id) {
      throw new ForbiddenException('You are not allowed to view this user.');
    }
    return target;
  }

  async create(actor: SafeUser, input: CreateUserInput): Promise<SafeUser> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only ADMIN can create users directly.');
    }

    const assignedShopId = input.shopId ?? null;
    if (assignedShopId) {
      const shop = await this.prisma.shop.findUnique({
        where: { id: assignedShopId },
        select: { id: true, owner: { select: { id: true } } },
      });
      if (!shop) {
        throw new BadRequestException('Referenced shopId does not exist.');
      }
      if (shop.owner) {
        throw new ConflictException(
          'This shop already has an owner dashboard account.',
        );
      }
    }

    const passwordHash = await this.passwordService.hash(input.password);

    try {
      return (await this.prisma.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          role: input.role,
          shopId: assignedShopId,
        },
        select: SAFE_USER_SELECT,
      })) as SafeUser;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A user with this email or shop assignment already exists.',
        );
      }
      throw error;
    }
  }

  async update(
    actor: SafeUser,
    targetId: string,
    input: UpdateUserInput,
  ): Promise<SafeUser> {
    const target = await this.getExistingUser(targetId);
    const data: Record<string, unknown> = {};

    if (actor.role === 'ADMIN') {
      if (input.name !== undefined) data.name = input.name;
      if (input.email !== undefined) data.email = input.email;
      if (input.shopId !== undefined) {
        if (input.shopId !== null) {
          const shop = await this.prisma.shop.findUnique({
            where: { id: input.shopId },
            select: { id: true, owner: { select: { id: true } } },
          });
          if (!shop) {
            throw new BadRequestException('Referenced shopId does not exist.');
          }
          if (shop.owner && shop.owner.id !== target.id) {
            throw new ConflictException(
              'This shop already has an owner dashboard account.',
            );
          }
        }
        data.shopId = input.shopId;
      }
    } else if (actor.id === target.id) {
      if (input.email !== undefined || input.shopId !== undefined) {
        throw new ForbiddenException(
          'You can only update your own name here.',
        );
      }
      if (input.name !== undefined) data.name = input.name;
    } else {
      throw new ForbiddenException('You are not allowed to update this user.');
    }

    try {
      return (await this.prisma.user.update({
        where: { id: targetId },
        data,
        select: SAFE_USER_SELECT,
      })) as SafeUser;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A user with this email already exists.');
      }
      throw error;
    }
  }

  async updateRole(
    actor: SafeUser,
    targetId: string,
    input: UpdateRoleInput,
  ): Promise<SafeUser> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only ADMIN can change user roles.');
    }

    const target = await this.getExistingUser(targetId);

    if (target.role === 'ADMIN' && input.role !== 'ADMIN') {
      if (actor.id === target.id) {
        throw new BadRequestException('You cannot remove your own ADMIN role.');
      }
      await this.assertNotLastActiveAdmin();
    }

    return (await this.prisma.user.update({
      where: { id: targetId },
      data: { role: input.role },
      select: SAFE_USER_SELECT,
    })) as SafeUser;
  }

  async updateStatus(
    actor: SafeUser,
    targetId: string,
    input: UpdateStatusInput,
  ): Promise<SafeUser> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only ADMIN can change account status.');
    }

    const target = await this.getExistingUser(targetId);

    if (actor.id === target.id && !input.isActive) {
      throw new BadRequestException('You cannot deactivate your own account.');
    }

    if (target.role === 'ADMIN' && !input.isActive) {
      await this.assertNotLastActiveAdmin();
    }

    return (await this.prisma.user.update({
      where: { id: targetId },
      data: { isActive: input.isActive },
      select: SAFE_USER_SELECT,
    })) as SafeUser;
  }

  async remove(
    actor: SafeUser,
    targetId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only ADMIN can delete users.');
    }

    const target = await this.getExistingUser(targetId);

    if (actor.id === target.id) {
      throw new BadRequestException('You cannot delete your own account.');
    }

    if (target.role === 'ADMIN') {
      await this.assertNotLastActiveAdmin();
    }

    await this.prisma.user.delete({ where: { id: targetId } });
    return { deleted: true, id: targetId };
  }

  private async getExistingUser(id: string): Promise<SafeUser> {
    const user = (await this.prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_SELECT,
    })) as SafeUser | null;

    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }

  private async assertNotLastActiveAdmin(): Promise<void> {
    const activeAdmins = await this.prisma.user.count({
      where: { role: 'ADMIN', isActive: true },
    });
    if (activeAdmins <= 1) {
      throw new BadRequestException(
        'Cannot remove or deactivate the last active ADMIN account.',
      );
    }
  }
}
