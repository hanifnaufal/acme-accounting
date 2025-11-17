import { Test, TestingModule } from '@nestjs/testing';
import { DataProcessorService } from './data-processor.service';
import fs from 'fs/promises';

jest.mock('fs/promises');

const mockReaddir = fs.readdir as unknown as jest.MockedFunction<
  (path: string) => Promise<string[]>
>;
const mockReadFile = fs.readFile as jest.MockedFunction<typeof fs.readFile>;

describe('DataProcessorService', () => {
  let service: DataProcessorService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [DataProcessorService],
    }).compile();

    service = module.get<DataProcessorService>(DataProcessorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('readAndProcessCsvData', () => {
    it('should return empty objects when no CSV files exist', async () => {
      mockReaddir.mockResolvedValue(['file1.txt', 'file2.json']);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {},
        cashByYear: {},
      });
      expect(mockReaddir).toHaveBeenCalledWith('tmp');
      expect(mockReadFile).not.toHaveBeenCalled();
    });

    it('should process a single CSV file with valid data', async () => {
      const csvContent = `2023-01-01,Revenue,,1000,0
2023-02-01,Expense,,0,500
2023-03-01,Cash,,200,0`;

      mockReaddir.mockResolvedValue(['data.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Revenue: 1000,
          Expense: -500,
          Cash: 200,
        },
        cashByYear: {
          2023: 200,
        },
      });
    });

    it('should process multiple CSV files and aggregate results', async () => {
      const csv1 = `2023-01-01,Revenue,,1000,0
2023-01-01,Cash,,500,0`;
      const csv2 = `2023-02-01,Revenue,,2000,0
2023-02-01,Cash,,300,0`;

      mockReaddir.mockResolvedValue(['file1.csv', 'file2.csv']);
      mockReadFile.mockImplementation((filePath) => {
        if (filePath === 'tmp/file1.csv') return Promise.resolve(csv1);
        if (filePath === 'tmp/file2.csv') return Promise.resolve(csv2);
        return Promise.reject(new Error('File not found'));
      });

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Revenue: 3000,
          Cash: 800,
        },
        cashByYear: {
          2023: 800,
        },
      });
    });

    it('should handle empty CSV files', async () => {
      mockReaddir.mockResolvedValue(['empty.csv']);
      mockReadFile.mockResolvedValue('');

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          undefined: 0,
        },
        cashByYear: {},
      });
    });

    it('should handle CSV files with only whitespace', async () => {
      mockReaddir.mockResolvedValue(['whitespace.csv']);
      mockReadFile.mockResolvedValue('   \n\n   \n');

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          undefined: 0,
        },
        cashByYear: {},
      });
    });

    it('should handle invalid number values resulting in NaN balances', async () => {
      const csvContent = `2023-01-01,Revenue,,invalid,0
2023-01-01,Expense,,0,notanumber
2023-01-01,Cash,,100,0`;

      mockReaddir.mockResolvedValue(['invalid-numbers.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Revenue: NaN,
          Expense: NaN,
          Cash: 100,
        },
        cashByYear: {
          2023: 100,
        },
      });
    });

    it('should handle missing debit/credit values', async () => {
      const csvContent = `2023-01-01,Revenue,,
2023-01-01,Cash,,,200`;

      mockReaddir.mockResolvedValue(['missing-values.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Revenue: 0,
          Cash: -200,
        },
        cashByYear: {
          2023: -200,
        },
      });
    });

    it('should handle malformed lines with insufficient columns', async () => {
      const csvContent = `2023-01-01,Revenue,1000
2023-01-01,Cash,,200,0`;

      mockReaddir.mockResolvedValue(['malformed.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      // First line: ['2023-01-01', 'Revenue', '1000'] -> account='Revenue', debit=undefined, credit=undefined -> balance 0
      // Second line: valid -> account='Cash', balance 200
      expect(result).toEqual({
        accountBalances: {
          Revenue: 0,
          Cash: 200,
        },
        cashByYear: {
          2023: 200,
        },
      });
    });

    it('should calculate cash by year correctly across multiple years', async () => {
      const csvContent = `2023-12-31,Cash,,1000,0
2024-01-01,Cash,,500,200
2024-06-01,Cash,,0,300`;

      mockReaddir.mockResolvedValue(['multi-year.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Cash: 1000, // 1000 + 300 - 300 = 1000
        },
        cashByYear: {
          2023: 1000,
          2024: 0, // 300 - 300 = 0
        },
      });
    });

    it('should accumulate balances for same account across multiple lines', async () => {
      const csvContent = `2023-01-01,Revenue,,1000,0
2023-02-01,Revenue,,500,200
2023-03-01,Revenue,,0,300`;

      mockReaddir.mockResolvedValue(['same-account.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Revenue: 1000, // 1000 + (500-200) + (0-300) = 1000
        },
        cashByYear: {},
      });
    });

    it('should handle dates with different formats if valid', async () => {
      // Note: Date parsing might be lenient, but we test with valid ISO dates
      const csvContent = `2023-01-01T00:00:00Z,Cash,,100,0`;

      mockReaddir.mockResolvedValue(['iso-date.csv']);
      mockReadFile.mockResolvedValue(csvContent);

      const result = await service.readAndProcessCsvData();

      expect(result.cashByYear).toEqual({
        2023: 100,
      });
    });

    it('should ignore non-CSV files in the directory', async () => {
      mockReaddir.mockResolvedValue([
        'data.csv',
        'notes.txt',
        'config.json',
        'report.csv',
      ]);
      mockReadFile.mockImplementation((filePath) => {
        if (filePath === 'tmp/data.csv')
          return Promise.resolve('2023-01-01,Cash,,100,0');
        if (filePath === 'tmp/report.csv')
          return Promise.resolve('2023-01-01,Revenue,,200,0');
        return Promise.reject(new Error('Unexpected file'));
      });

      const result = await service.readAndProcessCsvData();

      expect(result).toEqual({
        accountBalances: {
          Cash: 100,
          Revenue: 200,
        },
        cashByYear: {
          2023: 100,
        },
      });
      expect(mockReadFile).toHaveBeenCalledTimes(2);
    });
  });
});
