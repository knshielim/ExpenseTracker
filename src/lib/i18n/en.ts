/** All user-facing navigation and common strings live here so translation is easy later. */
export const en = {
  app: { name: 'Saku', tagline: 'Money, calmly kept.' },
  nav: {
    overview: 'Overview',
    transactions: 'Transactions',
    accounts: 'Accounts',
    budget: 'Budget',
    goals: 'Goals',
    recurring: 'Bills & recurring',
    reports: 'Reports',
    insights: 'Insights',
    planner: 'Planner',
    challenges: 'Challenges',
    splits: 'Split bills',
    wrap: 'Money wrap',
    settings: 'Settings',
    design: 'Design system',
  },
  actions: {
    addTransaction: 'Add transaction',
    quickAdd: 'Quick add',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    undo: 'Undo',
    edit: 'Edit',
    viewAll: 'View all',
    ask: 'Ask',
  },
  assistant: {
    title: 'AI Financial Assistant',
    blurb: 'Get personalised insights to improve your finances.',
    disclaimer:
      'Saku’s assistant gives general information based on your own data. It isn’t financial advice.',
  },
  privacy: {
    on: 'Amounts hidden',
    off: 'Amounts visible',
  },
  empty: {
    transactions: 'No transactions yet',
    transactionsBody: 'Add your first one — or type something like “12.50 lunch yesterday” into Quick add.',
    filtered: 'Nothing matches those filters',
    filteredBody: 'Try widening the date range or clearing a filter.',
  },
} as const;

export const t = en;
