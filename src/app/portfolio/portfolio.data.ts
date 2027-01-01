import { ProductName } from './product-mock/product-mock.component';

export interface CaseStudy {
  slug: ProductName;
  title: string;
  kind: string;
  summary: string;
  problem: string;
  work: { title: string; text: string }[];
  flowTitle: string;
  flow: string[];
  technologies: string[];
  screens?: { src: string; alt: string; caption: string }[];
  note: string;
  /** The live site, where the public can visit it. */
  link?: string;
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'iplan',
    title: 'iPlan',
    kind: 'Integrated planning, at Petrodecision',
    summary: 'Planning software that links company strategy to projects, sub-projects and activities, with approvals for every change to an agreed plan.',
    problem: 'Large plans change all the time. Once a plan is agreed, people need to update it without losing the version everyone signed off, and leaders need to see who changed what and why.',
    work: [
      { title: 'Change management', text: 'Edits to a frozen plan are kept as drafts. They reach the live plan only after final approval, which publishes them together as a new baseline.' },
      { title: 'Premise approvals', text: 'Planning assumptions are written up with scenarios and deliverables, sent for approval, then passed on to the planners.' },
      { title: 'Editing windows', text: 'A plan cycle decides which activities are open for update, and which columns can be edited at each level.' },
      { title: 'Plan registers', text: 'Projects, sub-projects and activities with Excel import and export, and costs, dates and status that roll up from the level below.' },
      { title: 'Strategy views and reports', text: 'Strategic priorities traced down to the projects behind them, plus budget, performance and project maturity reports.' },
      { title: 'Access by role', text: 'People see the work in their own department or assigned to them, while leadership sees the whole plan.' }
    ],
    flowTitle: 'How a change reaches the plan',
    flow: ['Plan is frozen', 'Planner drafts a change', 'Reviewer checks it', 'Final approval', 'New baseline goes live'],
    technologies: ['C#', 'ASP.NET Core MVC', 'ASP.NET Zero', 'Entity Framework Core', 'SQL Server', 'JavaScript', 'jQuery', 'Hangfire'],
    note: 'Drawn from the real change request screen, with made-up data. Client plans and figures are confidential.'
  },
  {
    slug: 'workhubhq',
    title: 'WorkHubHQ',
    kind: 'HR and payroll for many companies',
    summary: 'An HR system that looks after people from the first interview to the last day: recruitment, records, payroll, moves and leaving.',
    problem: 'HR teams often run hiring, staff records and payroll in separate spreadsheets. WorkHubHQ keeps them in one place, and keeps each company’s data apart from the others.',
    work: [
      { title: 'Recruitment', text: 'Vacancies move through stages from open to hired. Hiring someone creates their employee record.' },
      { title: 'Nigerian payroll', text: 'Works out PAYE, pension and housing fund, locks the month once approved, and emails payslips as PDFs.' },
      { title: 'Leaving', text: 'An exit checklist across departments that the person leaving can follow from a link, without signing in.' },
      { title: 'Roles and approvals', text: 'Each company sets what its roles can see and change, with one list for everything waiting on a decision.' }
    ],
    flowTitle: 'From vacancy to payday',
    flow: ['Vacancy opens', 'Interviews', 'Shortlist', 'Hired', 'First payslip'],
    technologies: ['C#', 'ASP.NET Core', 'Angular', 'TypeScript', 'Entity Framework Core', 'SQL Server'],
    screens: [
      { src: 'assets/images/projects/workhubhq-recruitment.png', alt: 'WorkHubHQ recruitment board with vacancies in five stages', caption: 'Recruitment board' },
      { src: 'assets/images/projects/workhubhq-payroll.png', alt: 'WorkHubHQ payroll for one month, with take-home pay, tax and pension', caption: 'One month of payroll' }
    ],
    note: 'A real screen from the app. The company, people and figures are made up.'
  },
  {
    slug: 'shoptk',
    title: 'ShopTK',
    kind: 'Shop management by subscription',
    summary: 'Sales, stock and staff for businesses with one shop or many branches, paid for by subscription.',
    problem: 'Shop owners need to know what sold, what is running out and who sold it, in every branch. ShopTK gives each business its own space and each branch its own stock.',
    work: [
      { title: 'Point of sale', text: 'Cashiers sell from live branch stock, with tax set for each product.' },
      { title: 'Stock control', text: 'Restocking, transfers, product import and low stock alerts, with a history of every movement.' },
      { title: 'Subscriptions', text: 'Free trial, plans with limits, and online payment through Nigerian payment providers.' },
      { title: 'AI assistant', text: 'Owners can ask questions about their sales and stock in plain English, answered using Claude.' }
    ],
    flowTitle: 'From sign-up to selling',
    flow: ['Business registers', 'Trial starts', 'Branches and staff added', 'Products loaded', 'First sale'],
    technologies: ['C#', '.NET 8', 'Angular', 'TypeScript', 'SQL Server', 'Claude API', 'GitHub Actions', 'IIS'],
    note: 'Drawn from the ShopTK dashboard design, with made-up data.'
  },
  {
    slug: 'zeebee',
    title: 'Zeebee Foundation',
    kind: 'Website for a Nigerian charity',
    summary: 'The public website of a foundation that gives food relief, school support and maternal care in Lagos, Ogun and Oyo States.',
    problem: 'A charity needs people to understand its work quickly, trust it, and know how to help. Zeebee needed one place to tell its story, show its programmes and hear from supporters.',
    work: [
      { title: 'One clear page', text: 'The story, programmes, team and ways to help sit on a single page, and the menu moves straight to each part.' },
      { title: 'Ways to help', text: 'A Donate button stays in the menu and leads to the foundation’s PayPal details.' },
      { title: 'Supporter sign-up', text: 'A form for updates and messages checks what people enter, then sends it on through Formspree.' },
      { title: 'Works on phones', text: 'The layout and menu adjust to small screens.' }
    ],
    flowTitle: 'From visitor to supporter',
    flow: ['Reads the story', 'Sees the programmes', 'Chooses how to help', 'Donates or signs up'],
    technologies: ['Angular', 'TypeScript', 'SCSS', 'Angular Material', 'Formspree', 'Netlify'],
    screens: [
      { src: 'assets/images/projects/zeebee-get-involved.jpg', alt: 'Zeebee Foundation page with three ways to help: give, pray and stay connected', caption: 'Ways to get involved' },
      { src: 'assets/images/projects/zeebee-contact.jpg', alt: 'Zeebee Foundation contact details and a form to sign up for updates', caption: 'Contact and sign-up form' }
    ],
    note: 'The live website, as visitors see it.',
    link: 'https://zeebeefoundation.org/'
  }
];

export interface MoreProject {
  title: string;
  description: string;
  details: string;
  icon: string;
  technologies: string[];
  link?: string;
  hidden?: boolean;
}

export const MORE_PROJECTS: MoreProject[] = [
  {
    title: 'Finance Operations Portal',
    description: 'Customer payments from banks, posted into the company ERP.',
    details: 'An internal portal and API that brings balances, statements and virtual accounts from several banks together.',
    icon: 'account_balance_wallet',
    technologies: ['.NET 8', 'Angular', 'SQL Server']
  },
  {
    title: 'Inventory and Stores',
    description: 'Item requests, approvals and stock movement across store locations.',
    details: 'An internal system that follows an item from the request to leaving the store.',
    icon: 'inventory_2',
    technologies: ['ASP.NET Core', 'C#', 'SQL Server']
  },
  {
    title: 'Maritime Access Management System (MAMS)',
    description: 'A system for managing maritime assets and operations.',
    details: 'It covers access by role, live asset tracking and reports.',
    icon: 'directions_boat',
    technologies: ['Angular', 'ASP.NET Core', 'SQL Server']
  },
  {
    title: 'Prime Core Banking Application',
    description: 'Background services and database work on a core banking application.',
    details: 'I also supported users and ran training for the team.',
    icon: 'account_balance',
    technologies: ['.NET Framework', 'SQL', 'Stored Procedures']
  },
  {
    title: 'Sonru-Isele Charity Website',
    description: 'A website for the Sonru-Isele charity foundation in Nigeria.',
    details: 'It explains the organisation’s work and programmes, and how to get involved.',
    icon: 'volunteer_activism',
    technologies: ['Angular', 'TypeScript', 'SCSS']
  },
  {
    title: 'CarReview',
    description: 'Car reviews with photos, checked by an admin before they are published.',
    details: 'Visitors search and submit reviews, and an admin approves or removes them.',
    icon: 'directions_car',
    technologies: ['.NET 8', 'Razor Pages', 'SQL Server']
  },
  {
    title: 'Data Visualizer',
    description: 'Upload Excel, CSV or JSON, or paste it in, and get charts. It runs on this site.',
    details: 'It reads the data in the browser, picks a chart, and answers simple questions about it.',
    icon: 'insights',
    technologies: ['Angular', 'TypeScript', 'Chart.js'],
    link: '/data-viz',
    hidden: true
  },
  {
    title: 'Staff Timesheet',
    description: 'A clock-in and clock-out application for staff.',
    details: 'An early project: staff sign in and record when they start and finish.',
    icon: 'schedule',
    technologies: ['ASP.NET MVC', 'C#', 'SQL Server']
  },
  {
    title: 'E-Commerce Platform',
    description: 'A full e-commerce capstone project, built with a team during an internship.',
    details: 'It has a product catalogue, cart, checkout and admin panel.',
    icon: 'shopping_cart',
    technologies: ['ASP.NET MVC', 'JavaScript', 'Bootstrap']
  }
];
