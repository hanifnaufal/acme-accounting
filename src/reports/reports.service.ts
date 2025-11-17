import { Injectable } from '@nestjs/common';
import fs from 'fs/promises';
import path from 'path';
import { performance } from 'perf_hooks';

export enum ReportStatus {
  Idle = 'idle',
  Starting = 'starting',
  ReadingFile = 'reading file',
  WritingFile = 'writing file',
  Finished = 'finished',
  Failed = 'failed',
}

@Injectable()
export class ReportsService {
  private status: ReportStatus = ReportStatus.Idle;
  private processingTime: string | null = null;

  private readonly inputDir: string = 'tmp';
  private readonly outputDir: string = 'out';
  private readonly accountsFile: string = 'accounts.csv';
  private readonly yearlyFile: string = 'yearly.csv';
  private readonly fsFile: string = 'fs.csv';

  getState() {
    return {
      status: this.status,
      processingTime: this.processingTime,
    };
  }

  private async readAndProcessCsvData(): Promise<{
    accountBalances: Record<string, number>;
    cashByYear: Record<string, number>;
  }> {
    const accountBalances: Record<string, number> = {};
    const cashByYear: Record<string, number> = {};

    const files = await fs.readdir(this.inputDir);
    const csvFiles = files.filter((file) => file.endsWith('.csv'));

    const fileReadPromises = csvFiles.map((file) =>
      fs.readFile(path.join(this.inputDir, file), 'utf-8'),
    );

    const fileContents = await Promise.all(fileReadPromises);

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

  async generateReport() {
    this.status = ReportStatus.Starting;
    this.processingTime = null;
    const start = performance.now();

    this.status = ReportStatus.ReadingFile;
    const { accountBalances, cashByYear } = await this.readAndProcessCsvData();

    this.status = ReportStatus.WritingFile;
    await this.writeFiles(accountBalances, cashByYear);

    this.status = ReportStatus.Finished;
    this.processingTime = ((performance.now() - start) / 1000).toFixed(2);
  }

  private async writeFiles(
    accountBalances: Record<string, number>,
    cashByYear: Record<string, number>,
  ) {
    await Promise.all([
      this.writeAccountFile(accountBalances),
      this.writeYearlyFile(cashByYear),
      this.writeFSFile(accountBalances),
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

  private async writeFSFile(accountBalances: Record<string, number>) {
    const outputFile = path.join(this.outputDir, this.fsFile);
    const categories = {
      'Income Statement': {
        Revenues: ['Sales Revenue'],
        Expenses: [
          'Cost of Goods Sold',
          'Salaries Expense',
          'Rent Expense',
          'Utilities Expense',
          'Interest Expense',
          'Tax Expense',
        ],
      },
      'Balance Sheet': {
        Assets: [
          'Cash',
          'Accounts Receivable',
          'Inventory',
          'Fixed Assets',
          'Prepaid Expenses',
        ],
        Liabilities: [
          'Accounts Payable',
          'Loan Payable',
          'Sales Tax Payable',
          'Accrued Liabilities',
          'Unearned Revenue',
          'Dividends Payable',
        ],
        Equity: ['Common Stock', 'Retained Earnings'],
      },
    };
    const output: string[] = [];
    output.push('Basic Financial Statement');
    output.push('');
    output.push('Income Statement');
    let totalRevenue = 0;
    let totalExpenses = 0;
    for (const account of categories['Income Statement']['Revenues']) {
      const value = accountBalances[account] || 0;
      output.push(`${account},${value.toFixed(2)}`);
      totalRevenue += value;
    }
    for (const account of categories['Income Statement']['Expenses']) {
      const value = accountBalances[account] || 0;
      output.push(`${account},${value.toFixed(2)}`);
      totalExpenses += value;
    }
    output.push(`Net Income,${(totalRevenue - totalExpenses).toFixed(2)}`);
    output.push('');
    output.push('Balance Sheet');
    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;
    output.push('Assets');
    for (const account of categories['Balance Sheet']['Assets']) {
      const value = accountBalances[account] || 0;
      output.push(`${account},${value.toFixed(2)}`);
      totalAssets += value;
    }
    output.push(`Total Assets,${totalAssets.toFixed(2)}`);
    output.push('');
    output.push('Liabilities');
    for (const account of categories['Balance Sheet']['Liabilities']) {
      const value = accountBalances[account] || 0;
      output.push(`${account},${value.toFixed(2)}`);
      totalLiabilities += value;
    }
    output.push(`Total Liabilities,${totalLiabilities.toFixed(2)}`);
    output.push('');
    output.push('Equity');
    for (const account of categories['Balance Sheet']['Equity']) {
      const value = accountBalances[account] || 0;
      output.push(`${account},${value.toFixed(2)}`);
      totalEquity += value;
    }
    output.push(
      `Retained Earnings (Net Income),${(totalRevenue - totalExpenses).toFixed(2)}`,
    );
    totalEquity += totalRevenue - totalExpenses;
    output.push(`Total Equity,${totalEquity.toFixed(2)}`);
    output.push('');
    output.push(
      `Assets = Liabilities + Equity, ${totalAssets.toFixed(2)} = ${(totalLiabilities + totalEquity).toFixed(2)}`,
    );
    await fs.writeFile(outputFile, output.join('\n'));
  }
}
