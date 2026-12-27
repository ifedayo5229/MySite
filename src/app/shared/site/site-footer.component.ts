import { Component } from '@angular/core';

@Component({
  selector: 'app-site-footer',
  template: `
    <div class="wrap row">
      <p>Ifedayo Ademodi, full stack software engineer</p>
      <nav aria-label="Footer">
        <a href="https://github.com/ifedayo5229?tab=repositories" target="_blank" rel="noopener">GitHub</a>
        <a href="https://www.linkedin.com/in/oluwaseun-ifedayo-ademodi-6268a6146/" target="_blank" rel="noopener">LinkedIn</a>
        <a href="mailto:ademodiseun@gmail.com">Email</a>
        <a href="assets/resume/Ifedayo-Ademodi's-cv.pdf" target="_blank" rel="noopener">CV</a>
      </nav>
    </div>
  `,
  styles: [`
    :host { display: block; margin-top: auto; background: var(--deep); color: var(--deep-muted); font-family: var(--mono); font-size: 14px; }
    .row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px 32px; padding-block: 24px; }
    nav { display: flex; flex-wrap: wrap; gap: 4px 20px; }
    a { padding: 10px 0; color: var(--deep-ink); }
    a:hover { text-decoration: underline; text-underline-offset: 4px; }
  `]
})
export class SiteFooterComponent {}
