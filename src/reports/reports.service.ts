import { Injectable, Logger } from '@nestjs/common';
import { performance } from 'perf_hooks';
import { DataProcessorService } from './data-processor.service';
import { FileWriterService } from './file-writer.service';
import { FinancialStatementBuilderService } from './financial-statement-builder.service';

enum ReportStatus {
  Idle = 'idle',
  Starting = 'starting',
  ReadingFile = 'reading file',
  WritingFile = 'writing file',
  Finished = 'finished',
  Failed = 'failed',
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);
  private status: ReportStatus = ReportStatus.Idle;
  private processingTime: string | null = null;

  constructor(
    private dataProcessorService: DataProcessorService,
    private fileWriterService: FileWriterService,
    private financialStatementBuilderService: FinancialStatementBuilderService,
  ) {}

  getState() {
    return {
      status: this.status as string,
      processingTime: this.processingTime,
    };
  }

  async generateReport() {
    this.status = ReportStatus.Starting;
    this.processingTime = null;
    const start = performance.now();

    try {
      this.status = ReportStatus.ReadingFile;
      const { accountBalances, cashByYear } =
        await this.dataProcessorService.readAndProcessCsvData();

      this.status = ReportStatus.WritingFile;
      const statement =
        this.financialStatementBuilderService.buildFinancialStatement(
          accountBalances,
        );
      await this.fileWriterService.writeFiles(
        accountBalances,
        cashByYear,
        statement,
      );

      this.status = ReportStatus.Finished;
      this.processingTime = ((performance.now() - start) / 1000).toFixed(2);
    } catch (error) {
      this.status = ReportStatus.Failed;
      this.logger.error(
        `Failed to generate report: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }
}
