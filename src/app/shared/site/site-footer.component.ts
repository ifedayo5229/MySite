import { HttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { InstallService } from '../../services/install/install.service';
import { VisitsService } from '../../services/visits/visits.service';

/** The same inbox as the contact form. */
const INBOX = 'https://formspree.io/f/mykzweyb';

@Component({
  selector: 'app-site-footer',
  templateUrl: './site-footer.component.html',
  styleUrls: ['./site-footer.component.scss']
})
export class SiteFooterComponent {
  open = false;
  state: 'ready' | 'sending' | 'sent' | 'failed' = 'ready';
  /** Shown when the browser has no install question of its own. */
  howTo = false;

  constructor(public app: InstallService, private http: HttpClient, private visits: VisitsService) {}

  async install(): Promise<void> { this.howTo = !await this.app.ask() && !this.howTo; }

  toggle(): void {
    this.open = !this.open;
    if (this.state === 'sent') this.state = 'ready';
  }

  send(event: Event): void {
    event.preventDefault();
    if (this.state === 'sending') return;
    const form = new FormData(event.target as HTMLFormElement);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    if (!text('message')) return;
    this.state = 'sending';
    const email = text('email');
    this.http.post(INBOX, {
      subject: 'Suggestion for the site', page: location.pathname, message: text('message'), name: text('name') || 'Not given', ...(email && { email })
    }).subscribe({
      next: () => { this.state = 'sent'; this.visits.event('suggestion sent'); },
      error: () => this.state = 'failed'
    });
  }
}
