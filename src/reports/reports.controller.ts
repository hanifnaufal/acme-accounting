import { Controller, Get, Post, HttpCode } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('api/v1/reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get()
  report() {
    return this.reportsService.getState();
  }

  @Post()
  @HttpCode(202)
  generate() {
    void this.reportsService.generateReport();
    return { message: 'Report generation started' };
  }
}
