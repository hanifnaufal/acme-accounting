import { Injectable, Logger } from '@nestjs/common';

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
export class FinancialStatementBuilderService {
  private readonly logger = new Logger(FinancialStatementBuilderService.name);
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

  buildFinancialStatement(accountBalances: Record<string, number>): string[] {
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
