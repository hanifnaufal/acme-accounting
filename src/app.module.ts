import { Module } from '@nestjs/common';
import { DbModule } from './db.module';
import { TicketsController } from './tickets/tickets.controller';
import { TicketsService } from './tickets/tickets.service';
import { ReportsController } from './reports/reports.controller';
import { HealthcheckController } from './healthcheck/healthcheck.controller';
import { ReportsService } from './reports/reports.service';
import { DataProcessorService } from './reports/data-processor.service';
import { FileWriterService } from './reports/file-writer.service';
import { FinancialStatementBuilderService } from './reports/financial-statement-builder.service';

@Module({
  imports: [DbModule],
  controllers: [TicketsController, ReportsController, HealthcheckController],
  providers: [
    TicketsService,
    ReportsService,
    DataProcessorService,
    FileWriterService,
    FinancialStatementBuilderService,
  ],
})
export class AppModule {}
