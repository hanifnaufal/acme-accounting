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

interface FinancialCategories {
  'Income Statement': {
    Revenues: string[];
    Expenses: string[];
  };
  'Balance Sheet': {
    Assets: string[];
    Liabilities: string[];
    Equity: string[];
  };
}

interface FinancialStatementSection {
  title: string;
  lines: string[];
  total?: number;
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

  private readonly financialCategories: FinancialCategories = {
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
    try {
      const outputFile = path.join(this.outputDir, this.fsFile);
      const statement = this.buildFinancialStatement(accountBalances);
      await this.writeStatementToFile(outputFile, statement);
    } catch (error) {
      this.status = ReportStatus.Failed;
      throw error;
    }
  }

  private buildFinancialStatement(
    accountBalances: Record<string, number>,
  ): string[] {
    const output: string[] = [];
    output.push('Basic Financial Statement');
    output.push('');

    const incomeStatement = this.buildIncomeStatementSection(accountBalances);
    output.push(incomeStatement.title);
    output.push(...incomeStatement.lines);
    output.push('');

    const balanceSheet = this.buildBalanceSheetSection(
      accountBalances,
      incomeStatement.total || 0,
    );
    output.push(balanceSheet.title);
    output.push(...balanceSheet.lines);

    return output;
  }

  private async writeStatementToFile(
    outputFile: string,
    content: string[],
  ): Promise<void> {
    try {
      await fs.writeFile(outputFile, content.join('\n'));
    } catch (error) {
      this.status = ReportStatus.Failed;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to write financial statement: ${errorMessage}`);
    }
  }

  private calculateSectionTotal(
    accountBalances: Record<string, number>,
    accounts: string[],
  ): number {
    return accounts.reduce(
      (total, account) => total + (accountBalances[account] || 0),
      0,
    );
  }

  private formatFinancialLine(label: string, value: number): string {
    return `${label},${value.toFixed(2)}`;
  }

  private buildIncomeStatementSection(
    accountBalances: Record<string, number>,
  ): FinancialStatementSection {
    const categories = this.financialCategories['Income Statement'];
    const lines: string[] = [];

    const totalRevenue = this.calculateSectionTotal(
      accountBalances,
      categories.Revenues,
    );
    categories.Revenues.forEach((account) => {
      const value = accountBalances[account] || 0;
      lines.push(this.formatFinancialLine(account, value));
    });

    const totalExpenses = this.calculateSectionTotal(
      accountBalances,
      categories.Expenses,
    );
    categories.Expenses.forEach((account) => {
      const value = accountBalances[account] || 0;
      lines.push(this.formatFinancialLine(account, value));
    });

    const netIncome = totalRevenue - totalExpenses;
    lines.push(this.formatFinancialLine('Net Income', netIncome));

    return {
      title: 'Income Statement',
      lines,
      total: netIncome,
    };
  }

  private buildBalanceSheetSection(
    accountBalances: Record<string, number>,
    netIncome: number,
  ): FinancialStatementSection {
    const categories = this.financialCategories['Balance Sheet'];
    const lines: string[] = [];

    lines.push('Assets');
    const totalAssets = this.calculateSectionTotal(
      accountBalances,
      categories.Assets,
    );
    categories.Assets.forEach((account) => {
      const value = accountBalances[account] || 0;
      lines.push(this.formatFinancialLine(account, value));
    });
    lines.push(this.formatFinancialLine('Total Assets', totalAssets));
    lines.push('');

    lines.push('Liabilities');
    const totalLiabilities = this.calculateSectionTotal(
      accountBalances,
      categories.Liabilities,
    );
    categories.Liabilities.forEach((account) => {
      const value = accountBalances[account] || 0;
      lines.push(this.formatFinancialLine(account, value));
    });
    lines.push(this.formatFinancialLine('Total Liabilities', totalLiabilities));
    lines.push('');

    lines.push('Equity');
    let totalEquity = this.calculateSectionTotal(
      accountBalances,
      categories.Equity,
    );
    categories.Equity.forEach((account) => {
      const value = accountBalances[account] || 0;
      lines.push(this.formatFinancialLine(account, value));
    });
    lines.push(
      this.formatFinancialLine('Retained Earnings (Net Income)', netIncome),
    );
    totalEquity += netIncome;
    lines.push(this.formatFinancialLine('Total Equity', totalEquity));
    lines.push('');

    const equation = `Assets = Liabilities + Equity, ${totalAssets.toFixed(2)} = ${(totalLiabilities + totalEquity).toFixed(2)}`;
    lines.push(equation);

    return {
      title: 'Balance Sheet',
      lines,
      total: totalAssets,
    };
  }
}
