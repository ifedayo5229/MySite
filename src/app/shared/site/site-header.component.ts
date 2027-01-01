import { Component } from '@angular/core';
import { InstallService } from '../../services/install/install.service';
import { ThemeService } from '../../services/theme/theme.service';

@Component({
  selector: 'app-site-header',
  template: `
    <div class="wrap row">
      <a class="me" [class.alone]="app.footballOnly" [routerLink]="app.footballOnly ? '/football' : '/'" [attr.aria-label]="app.footballOnly ? 'M Live Football, home' : 'Modilabs, home'">
        <img [src]="app.football ? '/assets/app/football-192.png' : '/assets/app/site-192.png'" alt="" width="40" height="40">
        <span>{{ app.footballOnly ? 'M LIVE FOOTBALL' : 'MODILABS' }}</span>
      </a>
      <nav *ngIf="!app.footballOnly" id="site-nav" [class.open]="open" (click)="open = false" aria-label="Main">
        <a routerLink="/" fragment="projects">Work</a>
        <a routerLink="/" fragment="about">About</a>
        <a routerLink="/" fragment="experience">Experience</a>
        <a routerLink="/data-viz" routerLinkActive="on" ariaCurrentWhenActive="page">Data Viz</a>
        <a routerLink="/tech-news" routerLinkActive="on" ariaCurrentWhenActive="page">Tech News</a>
        <a routerLink="/football" routerLinkActive="on" ariaCurrentWhenActive="page">Football</a>
        <a class="phone-only" routerLink="/" fragment="contact">Contact me</a>
      </nav>
      <button class="icon" (click)="theme.toggle()" [attr.aria-label]="theme.isDark ? 'Switch to light mode' : 'Switch to dark mode'">
        <mat-icon>{{ theme.isDark ? 'light_mode' : 'dark_mode' }}</mat-icon>
      </button>
      <a *ngIf="!app.footballOnly" class="btn primary" routerLink="/" fragment="contact">Contact me</a>
      <button *ngIf="!app.footballOnly" class="icon menu" (click)="open = !open" [attr.aria-expanded]="open" aria-controls="site-nav" [attr.aria-label]="open ? 'Close menu' : 'Open menu'">
        <mat-icon>{{ open ? 'close' : 'menu' }}</mat-icon>
      </button>
    </div>
  `,
  styleUrls: ['./site-header.component.scss']
})
export class SiteHeaderComponent {
  open = false;
  constructor(public theme: ThemeService, public app: InstallService) {}
}
