import { Test, TestingModule } from '@nestjs/testing';
import { FileWriterService } from './file-writer.service';
import fs from 'fs/promises';
import path from 'path';

jest.mock('fs/promises');

const mockWriteFile = fs.writeFile as jest.MockedFunction<typeof fs.writeFile>;

describe('FileWriterService', () => {
  let service: FileWriterService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [FileWriterService],
    }).compile();

    service = module.get<FileWriterService>(FileWriterService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('writeFiles', () => {
    const mockAccountBalances = {
      Revenue: 1500.5,
      Expenses: -750.25,
      'Cash & Equivalents': 2500.0,
    };
    const mockCashByYear = {
      '2024': 2500.0,
      '2023': 1800.75,
      '2025': -200.5,
    };
    const mockStatement = [
      'Financial Statement',
      '==================',
      'Total Revenue: 1500.50',
      'Total Expenses: -750.25',
      'Net Cash: 2500.00',
    ];

    it('should write all three files successfully', async () => {
      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles(
        mockAccountBalances,
        mockCashByYear,
        mockStatement,
      );

      expect(mockWriteFile).toHaveBeenCalledTimes(3);

      // Verify accounts file
      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance\nRevenue,1500.50\nExpenses,-750.25\nCash & Equivalents,2500.00',
      );

      // Verify yearly file (years should be sorted)
      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance\n2023,1800.75\n2024,2500.00\n2025,-200.50',
      );

      // Verify financial statement file
      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'fs.csv'),
        'Financial Statement\n==================\nTotal Revenue: 1500.50\nTotal Expenses: -750.25\nNet Cash: 2500.00',
      );
    });

    it('should handle empty data gracefully', async () => {
      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles({}, {}, []);

      expect(mockWriteFile).toHaveBeenCalledTimes(3);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'fs.csv'),
        '',
      );
    });

    it('should handle single account and year', async () => {
      const singleAccount = { Revenue: 1000.0 };
      const singleYear = { '2023': 1000.0 };
      const singleStatement = ['Single line'];

      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles(singleAccount, singleYear, singleStatement);

      expect(mockWriteFile).toHaveBeenCalledTimes(3);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance\nRevenue,1000.00',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance\n2023,1000.00',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'fs.csv'),
        'Single line',
      );
    });

    it('should format large numbers correctly', async () => {
      const largeBalances = {
        'Large Revenue': 1234567.89,
        'Large Expense': -9876543.21,
      };
      const largeYears = {
        '2023': 999999.99,
      };

      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles(largeBalances, largeYears, []);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance\nLarge Revenue,1234567.89\nLarge Expense,-9876543.21',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance\n2023,999999.99',
      );
    });

    it('should handle account names with special characters', async () => {
      const specialAccounts = {
        'Account,with,commas': 100.0,
        'Account "with quotes"': 200.0,
        'Account\nwith\nlines': 300.0,
      };

      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles(specialAccounts, {}, []);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance\nAccount,with,commas,100.00\nAccount "with quotes",200.00\nAccount\nwith\nlines,300.00',
      );
    });

    it('should sort years correctly', async () => {
      const unsortedYears = {
        '2020': 100.0,
        '2022': 200.0,
        '2019': 50.0,
        '2021': 150.0,
      };

      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles({}, unsortedYears, []);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance\n2019,50.00\n2020,100.00\n2021,150.00\n2022,200.00',
      );
    });

    it('should handle zero balances', async () => {
      const zeroBalances = {
        'Zero Account': 0,
        'Negative Zero': -0,
      };
      const zeroYears = {
        '2023': 0,
      };

      mockWriteFile.mockResolvedValue(undefined);

      await service.writeFiles(zeroBalances, zeroYears, []);

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'accounts.csv'),
        'Account,Balance\nZero Account,0.00\nNegative Zero,0.00',
      );

      expect(mockWriteFile).toHaveBeenCalledWith(
        path.join('out', 'yearly.csv'),
        'Financial Year,Cash Balance\n2023,0.00',
      );
    });

    it('should propagate file system errors', async () => {
      const error = new Error('Disk write failed');
      // Make first two calls succeed, third (fs.csv) fail to trigger error handling
      mockWriteFile
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(error);

      await expect(
        service.writeFiles(mockAccountBalances, mockCashByYear, mockStatement),
      ).rejects.toThrow(
        'Failed to write financial statement: Disk write failed',
      );

      expect(mockWriteFile).toHaveBeenCalledTimes(3);
    });

    it('should handle partial write failures', async () => {
      // First two calls succeed, third fails
      mockWriteFile
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Third write failed'));

      await expect(
        service.writeFiles(mockAccountBalances, mockCashByYear, mockStatement),
      ).rejects.toThrow(
        'Failed to write financial statement: Third write failed',
      );

      expect(mockWriteFile).toHaveBeenCalledTimes(3);
    });
  });
});
