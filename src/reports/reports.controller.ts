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
  @HttpCode(201)
  generate() {
    this.reportsService.generateReport();
    return { message: 'finished' };
  }
}
