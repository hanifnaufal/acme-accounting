import { Injectable, Logger } from '@nestjs/common';
import fs from 'fs/promises';
import path from 'path';
import { FileIOError } from './errors';

@Injectable()
export class DataProcessorService {
  private readonly logger = new Logger(DataProcessorService.name);
  private readonly inputDir: string = 'tmp';

  async readAndProcessCsvData(): Promise<{
    accountBalances: Record<string, number>;
    cashByYear: Record<string, number>;
  }> {
    const accountBalances: Record<string, number> = {};
    const cashByYear: Record<string, number> = {};

    let files: string[];
    try {
      files = await fs.readdir(this.inputDir);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const fullMessage = `Failed to read input directory: ${errorMessage}`;
      this.logger.error(fullMessage);
      throw new FileIOError(fullMessage, error as Error);
    }

    const csvFiles = files.filter((file) => file.endsWith('.csv'));

    const fileReadPromises = csvFiles.map((file) =>
      fs.readFile(path.join(this.inputDir, file), 'utf-8'),
    );

    let fileContents: string[];
    try {
      fileContents = await Promise.all(fileReadPromises);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const fullMessage = `Failed to read CSV files: ${errorMessage}`;
      this.logger.error(fullMessage);
      throw new FileIOError(fullMessage, error as Error);
    }

    for (const content of fileContents) {
      const lines = content.trim().split('\n');
      for (const line of lines) {
        const [date, account, , debit, credit] = line.split(',');

        const currentBalance =
          parseFloat(String(debit || 0)) - parseFloat(String(credit || 0));
        accountBalances[account] =
          (accountBalances[account] ?? 0) + currentBalance;

        if (account === 'Cash') {
          const year = new Date(date).getFullYear();
          cashByYear[year] = (cashByYear[year] ?? 0) + currentBalance;
        }
      }
    }

    return { accountBalances, cashByYear };
  }
}
