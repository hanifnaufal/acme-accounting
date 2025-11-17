import { Test, TestingModule } from '@nestjs/testing';
import { FinancialStatementBuilderService } from './financial-statement-builder.service';

describe('FinancialStatementBuilderService', () => {
  let service: FinancialStatementBuilderService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FinancialStatementBuilderService],
    }).compile();

    service = module.get<FinancialStatementBuilderService>(
      FinancialStatementBuilderService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('buildFinancialStatement', () => {
    it('should build complete financial statement with all sections', () => {
      const accountBalances: Record<string, number> = {
        'Sales Revenue': 12000,
        'Cost of Goods Sold': 6000,
        'Salaries Expense': 2000,
        'Rent Expense': 1000,
        'Utilities Expense': 500,
        'Interest Expense': 200,
        'Tax Expense': 300,
        Cash: 5000,
        'Accounts Receivable': 2000,
        Inventory: 3000,
        'Fixed Assets': 10000,
        'Prepaid Expenses': 500,
        'Accounts Payable': 1500,
        'Loan Payable': 2000,
        'Sales Tax Payable': 100,
        'Accrued Liabilities': 300,
        'Unearned Revenue': 400,
        'Dividends Payable': 200,
        'Common Stock': 5000,
        'Retained Earnings': 2000,
      };

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Basic Financial Statement');
      expect(result).toContain('Income Statement');
      expect(result).toContain('Balance Sheet');

      // Check income statement lines
      expect(result).toContain('Sales Revenue,12000.00');
      expect(result).toContain('Cost of Goods Sold,6000.00');
      expect(result).toContain('Salaries Expense,2000.00');
      expect(result).toContain('Rent Expense,1000.00');
      expect(result).toContain('Utilities Expense,500.00');
      expect(result).toContain('Interest Expense,200.00');
      expect(result).toContain('Tax Expense,300.00');
      expect(result).toContain('Net Income,2000.00');

      // Check balance sheet assets
      expect(result).toContain('Cash,5000.00');
      expect(result).toContain('Accounts Receivable,2000.00');
      expect(result).toContain('Inventory,3000.00');
      expect(result).toContain('Fixed Assets,10000.00');
      expect(result).toContain('Prepaid Expenses,500.00');
      expect(result).toContain('Total Assets,20500.00');

      // Check balance sheet liabilities
      expect(result).toContain('Accounts Payable,1500.00');
      expect(result).toContain('Loan Payable,2000.00');
      expect(result).toContain('Sales Tax Payable,100.00');
      expect(result).toContain('Accrued Liabilities,300.00');
      expect(result).toContain('Unearned Revenue,400.00');
      expect(result).toContain('Dividends Payable,200.00');
      expect(result).toContain('Total Liabilities,4500.00');

      // Check balance sheet equity
      expect(result).toContain('Common Stock,5000.00');
      expect(result).toContain('Retained Earnings,2000.00');
      expect(result).toContain('Retained Earnings (Net Income),2000.00');
      expect(result).toContain('Total Equity,9000.00');

      // Check balance sheet equation
      expect(result).toContain(
        'Assets = Liabilities + Equity, 20500.00 = 13500.00',
      );
    });

    it('should handle missing accounts as zero', () => {
      const accountBalances: Record<string, number> = {
        'Sales Revenue': 5000,
        'Cost of Goods Sold': 3000,
        Cash: 1000,
        'Accounts Payable': 500,
        'Common Stock': 2000,
      };

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Net Income,2000.00');
      expect(result).toContain('Total Assets,1000.00');
      expect(result).toContain('Total Liabilities,500.00');
      expect(result).toContain('Total Equity,4000.00');
      expect(result).toContain(
        'Assets = Liabilities + Equity, 1000.00 = 4500.00',
      );
    });

    it('should handle empty account balances', () => {
      const accountBalances: Record<string, number> = {};

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Net Income,0.00');
      expect(result).toContain('Total Assets,0.00');
      expect(result).toContain('Total Liabilities,0.00');
      expect(result).toContain('Total Equity,0.00');
      expect(result).toContain('Assets = Liabilities + Equity, 0.00 = 0.00');
    });

    it('should format numbers with two decimal places', () => {
      const accountBalances: Record<string, number> = {
        'Sales Revenue': 1234.567,
        'Cost of Goods Sold': 567.89,
        Cash: 100.1,
      };

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Sales Revenue,1234.57');
      expect(result).toContain('Cost of Goods Sold,567.89');
      expect(result).toContain('Cash,100.10');
      expect(result).toContain('Net Income,666.68');
    });

    it('should calculate net income correctly', () => {
      const accountBalances: Record<string, number> = {
        'Sales Revenue': 10000,
        'Cost of Goods Sold': 4000,
        'Salaries Expense': 3000,
        'Rent Expense': 1000,
      };

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Net Income,2000.00');
    });

    it('should include net income in retained earnings', () => {
      const accountBalances: Record<string, number> = {
        'Sales Revenue': 10000,
        'Cost of Goods Sold': 6000,
        'Common Stock': 5000,
        'Retained Earnings': 1000,
      };

      const result = service.buildFinancialStatement(accountBalances);

      expect(result).toContain('Retained Earnings,1000.00');
      expect(result).toContain('Retained Earnings (Net Income),4000.00');
      expect(result).toContain('Total Equity,10000.00');
    });
  });
});
