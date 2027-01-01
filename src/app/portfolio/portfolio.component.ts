import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { VisitsService } from '../services/visits/visits.service';
import { CASE_STUDIES, MORE_PROJECTS } from './portfolio.data';

@Component({
  selector: 'app-portfolio',
  templateUrl: './portfolio.component.html',
  styleUrls: ['./portfolio.component.scss']
})
export class PortfolioComponent {
  isSubmitting = false;
  formResult = '';
  private formspreeEndpoint = 'https://formspree.io/f/mykzweyb';

  constructor(private http: HttpClient, private visits: VisitsService) {}

  skills = [
    { name: 'Backend', items: ['C#', 'ASP.NET Core', 'ASP.NET MVC', 'ASP.NET Web Forms', 'ASP.NET Zero', 'Entity Framework', 'Hangfire', 'REST APIs'] },
    { name: 'Integrations', items: ['Kingdee ERP', 'Bank virtual accounts', 'Payment providers', 'Webhooks', 'Claude API'] },
    { name: 'Frontend', items: ['Angular', 'TypeScript', 'JavaScript', 'React', 'jQuery', 'HTML', 'CSS'] },
    { name: 'Data and delivery', items: ['SQL Server', 'MySQL', 'Stored procedures', 'Git', 'CI/CD', 'Azure DevOps', 'IIS', 'Postman', 'Agile/Scrum'] }
  ];

  experiences = [
    {
      company: 'Petrodecision',
      position: 'Software Engineer',
      period: '2026 - Present',
      description: 'Building iPlan, integrated planning software that links company strategy to projects, sub-projects and activities.',
      highlights: [
        'Built change management: drafts, approvals and new baselines for frozen plans',
        'Built premise approvals, with scenarios and deliverables',
        'Added plan cycles that control what can be edited, and when',
        'Delivered Excel import and export, roll-ups, and budget and performance reports',
        'Limited what people see by department, role and assignment'
      ]
    },
    {
      company: 'HBM Nigeria Plc (formerly Lafarge Africa Plc)',
      position: 'Application Developer & Application Support',
      period: '2024 - Present',
      description: 'Building and supporting business applications, from gathering requirements to deployment and support.',
      highlights: [
        'Integrating the company ERP with banks, payment providers and internal applications',
        'Building REST APIs for business-critical applications',
        'Full stack development with Angular and ASP.NET Core',
        'Database design and management with SQL Server and MySQL',
        'Application deployment using CI/CD pipelines',
        'Working with product managers and QA teams'
      ]
    },
    {
      company: 'Strategic Data for Software Development (SDSD)',
      position: 'Software Developer',
      period: '2022 - 2024',
      description: 'Worked on the Maritime Access Management System (MAMS), adding features and maintaining web applications.',
      highlights: [
        'Delivered new features and change requests for MAMS',
        'Found and fixed complex issues',
        'Wrote code for deployment and automation',
        'Worked in cross-functional Agile teams'
      ]
    },
    {
      company: 'Infosight Limited',
      position: 'Software Developer',
      period: '2022',
      description: 'Worked on the Prime Core Banking Application and its major upgrades.',
      highlights: [
        'Built background services with the .NET Framework',
        'Carried out upgrades of the banking application',
        'Used stored procedures to speed up the database',
        'Provided technical support and training to team members'
      ]
    },
    {
      company: 'Software Business Solutions Consulting (SBSC)',
      position: 'Software Developer (Intern)',
      period: '2021',
      description: 'Built an e-commerce platform with a team as a capstone project.',
      highlights: [
        'Developed parts of the e-commerce platform',
        'Presented prototypes to team leads'
      ]
    }
  ];

  readonly caseStudies = CASE_STUDIES;
  readonly projects = MORE_PROJECTS.filter(p => !p.hidden);

  onSubmitContactForm(form: any): void {
    if (form.valid && !this.isSubmitting) {
      this.isSubmitting = true;
      this.formResult = '';
      const formData = {
        name: form.value.name,
        email: form.value.email,
        subject: form.value.subject,
        message: form.value.message
      };

      this.http.post(this.formspreeEndpoint, formData).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.formResult = 'Your message was sent. Thank you.';
          form.reset();
          this.visits.event('contact form sent');
        },
        error: () => {
          this.isSubmitting = false;
          this.formResult = 'Your message was not sent. Please email me at ademodiseun@gmail.com.';
        }
      });
    }
  }

}
