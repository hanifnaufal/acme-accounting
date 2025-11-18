import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Company } from '../../db/models/Company';
import {
  TicketCategory,
  TicketStatus,
  TicketType,
} from '../../db/models/Ticket';
import { User, UserRole } from '../../db/models/User';
import { DbModule } from '../db.module';
import { TicketsService } from './tickets.service';

describe('TicketsService', () => {
  let service: TicketsService;
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [TicketsService],
      imports: [DbModule],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
  });

  afterAll(async () => {
    await module.close();
  });

  it('findAll returns tickets with relations', async () => {
    const tickets = await service.findAll();

    expect(Array.isArray(tickets)).toBe(true);

    if (tickets.length > 0) {
      tickets.forEach((ticket) => {
        expect(ticket.company).toBeDefined();
        expect(ticket.assignee).toBeDefined();
      });
    }
  });

  describe('create', () => {
    describe('managementReport', () => {
      it('creates managementReport ticket', async () => {
        const company = await Company.create({ name: 'test' });
        const user = await User.create({
          name: 'Test User',
          role: UserRole.accountant,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.managementReport,
        });

        expect(ticket.category).toBe(TicketCategory.accounting);
        expect(ticket.assigneeId).toBe(user.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there are multiple accountants, assign the last one', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test User',
          role: UserRole.accountant,
          companyId: company.id,
        });
        const user2 = await User.create({
          name: 'Test User',
          role: UserRole.accountant,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.managementReport,
        });

        expect(ticket.category).toBe(TicketCategory.accounting);
        expect(ticket.assigneeId).toBe(user2.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there is no accountant, throw', async () => {
        const company = await Company.create({ name: 'test' });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.managementReport,
          }),
        ).rejects.toEqual(
          new UnprocessableEntityException(
            `Cannot find user with role accountant to create a ticket`,
          ),
        );
      });

      it('if company does not exist, throw', async () => {
        await expect(
          service.create({
            companyId: 99999,
            type: TicketType.managementReport,
          }),
        ).rejects.toEqual(
          new UnprocessableEntityException(
            `Cannot find user with role accountant to create a ticket`,
          ),
        );
      });
    });

    describe('registrationAddressChange', () => {
      it('creates registrationAddressChange ticket', async () => {
        const company = await Company.create({ name: 'test' });
        const user = await User.create({
          name: 'Test User',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        expect(ticket.category).toBe(TicketCategory.corporate);
        expect(ticket.assigneeId).toBe(user.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there are multiple secretaries, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test User',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test User',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new ConflictException(
            `Multiple users with role corporateSecretary. Cannot create a ticket`,
          ),
        );
      });

      it('if there is no secretary or director, throw', async () => {
        const company = await Company.create({ name: 'test' });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new UnprocessableEntityException(
            `Cannot find user with role corporateSecretary or director to create a ticket`,
          ),
        );
      });

      it('if there is already an open registrationAddressChange ticket, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test User',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });

        await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new ConflictException(
            'An open ticket of this type already exists for this company',
          ),
        );
      });

      it('if there is no secretary, but there is director, assign to director', async () => {
        const company = await Company.create({ name: 'test' });
        const director = await User.create({
          name: 'Test Director',
          role: UserRole.director,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        expect(ticket.category).toBe(TicketCategory.corporate);
        expect(ticket.assigneeId).toBe(director.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there is no secretary, but there are 2 directors, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test Director 1',
          role: UserRole.director,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 2',
          role: UserRole.director,
          companyId: company.id,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new ConflictException(
            `Multiple users with role director. Cannot create a ticket`,
          ),
        );
      });

      it('if there is 1 secretary, but there are 2 directors, assign to secretary', async () => {
        const company = await Company.create({ name: 'test' });
        const secretary = await User.create({
          name: 'Test Secretary',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 1',
          role: UserRole.director,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 2',
          role: UserRole.director,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        expect(ticket.category).toBe(TicketCategory.corporate);
        expect(ticket.assigneeId).toBe(secretary.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there is 1 secretary and 1 director, assign to secretary', async () => {
        const company = await Company.create({ name: 'test' });
        const secretary = await User.create({
          name: 'Test Secretary',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director',
          role: UserRole.director,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        expect(ticket.category).toBe(TicketCategory.corporate);
        expect(ticket.assigneeId).toBe(secretary.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there are multiple secretaries and 1 director, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test Secretary 1',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Secretary 2',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director',
          role: UserRole.director,
          companyId: company.id,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new ConflictException(
            `Multiple users with role corporateSecretary. Cannot create a ticket`,
          ),
        );
      });

      it('if there are multiple secretaries and multiple directors, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test Secretary 1',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Secretary 2',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 1',
          role: UserRole.director,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 2',
          role: UserRole.director,
          companyId: company.id,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ).rejects.toEqual(
          new ConflictException(
            `Multiple users with role corporateSecretary. Cannot create a ticket`,
          ),
        );
      });

      it('concurrent creation of multiple registrationAddressChange tickets should allow only one', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test User',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });

        const promises = [
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
          service.create({
            companyId: company.id,
            type: TicketType.registrationAddressChange,
          }),
        ];

        const results = await Promise.allSettled(promises);

        const fulfilled = results.filter(
          (r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled',
        );
        const rejected = results.filter(
          (r): r is PromiseRejectedResult => r.status === 'rejected',
        );

        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(2);

        rejected.forEach((r) => {
          expect(r.reason).toEqual(
            new ConflictException(
              'An open ticket of this type already exists for this company',
            ),
          );
        });
      });
    });

    describe('strikeOff', () => {
      it('creates strikeOff ticket', async () => {
        const company = await Company.create({ name: 'test' });
        const director = await User.create({
          name: 'Test Director',
          role: UserRole.director,
          companyId: company.id,
        });

        const ticket = await service.create({
          companyId: company.id,
          type: TicketType.strikeOff,
        });

        expect(ticket.category).toBe(TicketCategory.management);
        expect(ticket.assigneeId).toBe(director.id);
        expect(ticket.status).toBe(TicketStatus.open);
      });

      it('if there are multiple directors, throw', async () => {
        const company = await Company.create({ name: 'test' });
        await User.create({
          name: 'Test Director 1',
          role: UserRole.director,
          companyId: company.id,
        });
        await User.create({
          name: 'Test Director 2',
          role: UserRole.director,
          companyId: company.id,
        });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.strikeOff,
          }),
        ).rejects.toEqual(
          new ConflictException(
            `Multiple users with role director. Cannot create a ticket`,
          ),
        );
      });

      it('if there is no director, throw', async () => {
        const company = await Company.create({ name: 'test' });

        await expect(
          service.create({
            companyId: company.id,
            type: TicketType.strikeOff,
          }),
        ).rejects.toEqual(
          new UnprocessableEntityException(
            `Cannot find user with role director to create a ticket`,
          ),
        );
      });

      it('resolves all open tickets when strikeOff is created', async () => {
        const company = await Company.create({ name: 'test' });

        await User.create({
          name: 'Accountant',
          role: UserRole.accountant,
          companyId: company.id,
        });

        await User.create({
          name: 'Secretary',
          role: UserRole.corporateSecretary,
          companyId: company.id,
        });

        await User.create({
          name: 'Director',
          role: UserRole.director,
          companyId: company.id,
        });

        const managementTicket = await service.create({
          companyId: company.id,
          type: TicketType.managementReport,
        });

        const addressTicket = await service.create({
          companyId: company.id,
          type: TicketType.registrationAddressChange,
        });

        expect(managementTicket.status).toBe(TicketStatus.open);
        expect(addressTicket.status).toBe(TicketStatus.open);

        const strikeOffTicket = await service.create({
          companyId: company.id,
          type: TicketType.strikeOff,
        });

        expect(strikeOffTicket.status).toBe(TicketStatus.open);

        const allTickets = await service.findAll();
        const management = allTickets.find((t) => t.id === managementTicket.id);
        const address = allTickets.find((t) => t.id === addressTicket.id);
        const strikeoff = allTickets.find((t) => t.id === strikeOffTicket.id);

        expect(management?.status).toBe(TicketStatus.resolved);
        expect(address?.status).toBe(TicketStatus.resolved);
        expect(strikeoff?.status).toBe(TicketStatus.open);
      });
    });

    describe('unsupported ticket type', () => {
      it('throws BadRequestException for unsupported ticket type', async () => {
        const company = await Company.create({ name: 'test' });

        await expect(
          service.create({
            companyId: company.id,
            type: 'invalid' as TicketType,
          }),
        ).rejects.toEqual(new BadRequestException('Unsupported ticket type'));
      });
    });

    it('allows different ticket types for same company', async () => {
      const company = await Company.create({ name: 'test' });

      await User.create({
        name: 'Accountant',
        role: UserRole.accountant,
        companyId: company.id,
      });

      await User.create({
        name: 'Secretary',
        role: UserRole.corporateSecretary,
        companyId: company.id,
      });

      await User.create({
        name: 'Director',
        role: UserRole.director,
        companyId: company.id,
      });

      const managementTicket = await service.create({
        companyId: company.id,
        type: TicketType.managementReport,
      });

      expect(managementTicket.type).toBe(TicketType.managementReport);

      const addressTicket = await service.create({
        companyId: company.id,
        type: TicketType.registrationAddressChange,
      });

      expect(addressTicket.type).toBe(TicketType.registrationAddressChange);

      const strikeOffTicket = await service.create({
        companyId: company.id,
        type: TicketType.strikeOff,
      });

      expect(strikeOffTicket.type).toBe(TicketType.strikeOff);
    });
  });
});
