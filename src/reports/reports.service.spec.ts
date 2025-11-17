import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { DataProcessorService } from './data-processor.service';
import { FileWriterService } from './file-writer.service';
import { FinancialStatementBuilderService } from './financial-statement-builder.service';

describe('ReportsService', () => {
  let service: ReportsService;
  let mockDataProcessorService: {
    readAndProcessCsvData: jest.MockedFunction<
      DataProcessorService['readAndProcessCsvData']
    >;
  };
  let mockFileWriterService: {
    writeFiles: jest.MockedFunction<FileWriterService['writeFiles']>;
  };
  let mockFinancialStatementBuilderService: {
    buildFinancialStatement: jest.MockedFunction<
      FinancialStatementBuilderService['buildFinancialStatement']
    >;
  };

  beforeEach(async () => {
    mockDataProcessorService = {
      readAndProcessCsvData: jest.fn(),
    };
    mockFileWriterService = {
      writeFiles: jest.fn(),
    };
    mockFinancialStatementBuilderService = {
      buildFinancialStatement: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: DataProcessorService,
          useValue: mockDataProcessorService,
        },
        {
          provide: FileWriterService,
          useValue: mockFileWriterService,
        },
        {
          provide: FinancialStatementBuilderService,
          useValue: mockFinancialStatementBuilderService,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return initial state', () => {
    const state = service.getState();
    expect(state).toEqual({
      status: 'idle',
      processingTime: null,
    });
  });

  describe('generateReport', () => {
    const mockAccountBalances = { account1: 1000, account2: 2000 };
    const mockCashByYear = { '2023': 5000, '2024': 6000 };
    const mockStatement: string[] = ['Mock Financial Statement'];

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should generate report successfully', async () => {
      mockDataProcessorService.readAndProcessCsvData.mockResolvedValue({
        accountBalances: mockAccountBalances,
        cashByYear: mockCashByYear,
      });
      mockFinancialStatementBuilderService.buildFinancialStatement.mockReturnValue(
        mockStatement,
      );
      mockFileWriterService.writeFiles.mockResolvedValue(undefined);

      await service.generateReport();

      expect(service.getState()).toEqual({
        status: 'finished',
        processingTime: expect.any(String),
      });
      expect(
        mockDataProcessorService.readAndProcessCsvData,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockFinancialStatementBuilderService.buildFinancialStatement,
      ).toHaveBeenCalledWith(mockAccountBalances);
      expect(mockFileWriterService.writeFiles).toHaveBeenCalledWith(
        mockAccountBalances,
        mockCashByYear,
        mockStatement,
      );
    });

    it('should handle error in data processing', async () => {
      const error = new Error('Data processing failed');
      mockDataProcessorService.readAndProcessCsvData.mockRejectedValue(error);

      await expect(service.generateReport()).rejects.toThrow(error);

      expect(service.getState()).toEqual({
        status: 'failed',
        processingTime: null,
      });
      expect(
        mockFinancialStatementBuilderService.buildFinancialStatement,
      ).not.toHaveBeenCalled();
      expect(mockFileWriterService.writeFiles).not.toHaveBeenCalled();
    });

    it('should handle error in file writing', async () => {
      const error = new Error('File writing failed');
      mockDataProcessorService.readAndProcessCsvData.mockResolvedValue({
        accountBalances: mockAccountBalances,
        cashByYear: mockCashByYear,
      });
      mockFinancialStatementBuilderService.buildFinancialStatement.mockReturnValue(
        mockStatement,
      );
      mockFileWriterService.writeFiles.mockRejectedValue(error);

      await expect(service.generateReport()).rejects.toThrow(error);

      expect(service.getState()).toEqual({
        status: 'failed',
        processingTime: null,
      });
      expect(
        mockFinancialStatementBuilderService.buildFinancialStatement,
      ).toHaveBeenCalledWith(mockAccountBalances);
      expect(mockFileWriterService.writeFiles).toHaveBeenCalledWith(
        mockAccountBalances,
        mockCashByYear,
        mockStatement,
      );
    });

    it('should calculate processing time correctly', async () => {
      mockDataProcessorService.readAndProcessCsvData.mockResolvedValue({
        accountBalances: mockAccountBalances,
        cashByYear: mockCashByYear,
      });
      mockFinancialStatementBuilderService.buildFinancialStatement.mockReturnValue(
        mockStatement,
      );
      mockFileWriterService.writeFiles.mockResolvedValue(undefined);

      await service.generateReport();

      const state = service.getState();
      expect(state.processingTime).not.toBeNull();
      expect(state.processingTime).toMatch(/^\d+\.\d{2}$/);
      expect(parseFloat(state.processingTime!)).toBeGreaterThanOrEqual(0);
    });

    it('should reset state on multiple calls', async () => {
      // First call - success
      mockDataProcessorService.readAndProcessCsvData.mockResolvedValue({
        accountBalances: mockAccountBalances,
        cashByYear: mockCashByYear,
      });
      mockFinancialStatementBuilderService.buildFinancialStatement.mockReturnValue(
        mockStatement,
      );
      mockFileWriterService.writeFiles.mockResolvedValue(undefined);

      await service.generateReport();
      expect(service.getState().status).toBe('finished');

      // Second call - failure
      const error = new Error('Second call failed');
      mockDataProcessorService.readAndProcessCsvData.mockRejectedValue(error);

      await expect(service.generateReport()).rejects.toThrow(error);
      expect(service.getState()).toEqual({
        status: 'failed',
        processingTime: null,
      });
    });
  });
});
