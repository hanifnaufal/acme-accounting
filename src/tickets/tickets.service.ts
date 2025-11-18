import {
  ConflictException,
  UnprocessableEntityException,
  Injectable,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { UniqueConstraintError, Op } from 'sequelize';
import { Company } from '../../db/models/Company';
import {
  Ticket,
  TicketCategory,
  TicketStatus,
  TicketType,
} from '../../db/models/Ticket';
import { User, UserRole } from '../../db/models/User';
import { NewTicketDto, TicketDto } from './tickets.dto';

@Injectable()
export class TicketsService {
  private readonly logger = new Logger(TicketsService.name);

  async findAll() {
    const tickets = await Ticket.findAll({ include: [Company, User] });
    return tickets;
  }

  async create(newTicketDto: NewTicketDto): Promise<TicketDto> {
    const { type, companyId } = newTicketDto;

    let category: TicketCategory;
    switch (type) {
      case TicketType.managementReport:
        category = TicketCategory.accounting;
        break;
      case TicketType.registrationAddressChange:
        category = TicketCategory.corporate;
        break;
      case TicketType.strikeOff:
        category = TicketCategory.management;
        break;
      default:
        throw new BadRequestException('Unsupported ticket type');
    }

    const assignee = await this.findAssignee(companyId, type);

    const transaction = await Ticket.sequelize!.transaction();

    let ticket: Ticket;
    try {
      ticket = await Ticket.create(
        {
          companyId,
          assigneeId: assignee.id,
          category,
          type,
          status: TicketStatus.open,
        },
        { transaction },
      );

      if (type === TicketType.strikeOff) {
        await Ticket.update(
          { status: TicketStatus.resolved },
          {
            where: {
              companyId,
              status: TicketStatus.open,
              id: { [Op.ne]: ticket.id },
            },
            transaction,
          },
        );
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      this.logger.error(
        `Failed to create ticket: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );

      if (error instanceof UniqueConstraintError) {
        this.logger.warn('Duplicate ticket constraint violation');
        throw new ConflictException(
          'An open ticket of this type already exists for this company',
        );
      }
      throw error;
    }

    const ticketDto: TicketDto = {
      id: ticket.id,
      type: ticket.type,
      assigneeId: ticket.assigneeId,
      status: ticket.status,
      category: ticket.category,
      companyId: ticket.companyId,
    };

    return ticketDto;
  }

  private async findUniqueUserByRole(
    companyId: number,
    role: UserRole,
  ): Promise<User | null> {
    const users = await User.findAll({
      where: { companyId, role },
      order: [['createdAt', 'DESC']],
    });

    if (users.length > 1) {
      this.logger.warn(
        `Multiple users found with role ${role}, cannot assign ticket`,
      );
      throw new ConflictException(
        `Multiple users with role ${role}. Cannot create a ticket`,
      );
    }

    return users.length === 1 ? users[0] : null;
  }

  private async findAssignee(
    companyId: number,
    type: TicketType,
  ): Promise<User> {
    if (type === TicketType.managementReport) {
      const accountants = await User.findAll({
        where: { companyId, role: UserRole.accountant },
        order: [['createdAt', 'DESC']],
      });

      if (!accountants.length) {
        throw new UnprocessableEntityException(
          `Cannot find user with role ${UserRole.accountant} to create a ticket`,
        );
      }

      return accountants[0];
    } else if (type === TicketType.registrationAddressChange) {
      const secretary = await this.findUniqueUserByRole(
        companyId,
        UserRole.corporateSecretary,
      );
      if (secretary) return secretary;

      const director = await this.findUniqueUserByRole(
        companyId,
        UserRole.director,
      );
      if (director) return director;

      throw new UnprocessableEntityException(
        `Cannot find user with role ${UserRole.corporateSecretary} or ${UserRole.director} to create a ticket`,
      );
    } else if (type === TicketType.strikeOff) {
      const director = await this.findUniqueUserByRole(
        companyId,
        UserRole.director,
      );
      if (director) return director;

      throw new UnprocessableEntityException(
        `Cannot find user with role ${UserRole.director} to create a ticket`,
      );
    } else {
      throw new BadRequestException('Unsupported ticket type');
    }
  }
}
