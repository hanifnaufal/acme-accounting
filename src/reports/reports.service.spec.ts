import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { DataProcessorService } from './data-processor.service';
import { FileWriterService } from './file-writer.service';
import { FinancialStatementBuilderService } from './financial-statement-builder.service';

describe('ReportsService', () => {
  let service: ReportsService;

  beforeEach(async () => {
    const mockDataProcessorService = {
      readAndProcessCsvData: jest.fn(),
    };
    const mockFileWriterService = {
      writeFiles: jest.fn(),
    };
    const mockFinancialStatementBuilderService = {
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
});
