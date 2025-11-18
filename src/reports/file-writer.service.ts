import { Injectable, Logger } from '@nestjs/common';
import fs from 'fs/promises';
import path from 'path';

@Injectable()
export class FileWriterService {
  private readonly logger = new Logger(FileWriterService.name);
  private readonly outputDir: string = 'out';
  private readonly accountsFile: string = 'accounts.csv';
  private readonly yearlyFile: string = 'yearly.csv';
  private readonly fsFile: string = 'fs.csv';

  async writeFiles(
    accountBalances: Record<string, number>,
    cashByYear: Record<string, number>,
    statement: string[],
  ) {
    await Promise.all([
      this.writeAccountFile(accountBalances),
      this.writeYearlyFile(cashByYear),
      this.writeFSFile(statement),
    ]);
  }

  private async writeAccountFile(accountBalances: Record<string, number>) {
    const outputFile = path.join(this.outputDir, this.accountsFile);
    const output = ['Account,Balance'];
    for (const [account, balance] of Object.entries(accountBalances)) {
      output.push(`${account},${balance.toFixed(2)}`);
    }

    await fs.writeFile(outputFile, output.join('\n'));
  }

  private async writeYearlyFile(cashByYear: Record<string, number>) {
    const outputFile = path.join(this.outputDir, this.yearlyFile);
    const output = ['Financial Year,Cash Balance'];
    Object.keys(cashByYear)
      .sort()
      .forEach((year) => {
        output.push(`${year},${cashByYear[year].toFixed(2)}`);
      });
    await fs.writeFile(outputFile, output.join('\n'));
  }

  private async writeFSFile(statement: string[]) {
    const outputFile = path.join(this.outputDir, this.fsFile);
    await this.writeStatementToFile(outputFile, statement);
  }

  private async writeStatementToFile(
    outputFile: string,
    content: string[],
  ): Promise<void> {
    try {
      await fs.writeFile(outputFile, content.join('\n'));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Failed to write financial statement: ${errorMessage}`);
      throw new Error(`Failed to write financial statement: ${errorMessage}`);
    }
  }
}
