import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from '../../services/theme/theme.service';

@Component({
  selector: 'app-hub-landing',
  templateUrl: './hub-landing.component.html',
  styleUrls: ['./hub-landing.component.scss']
})
export class HubLandingComponent implements OnInit {

  sections = [
    {
      title: 'Smart Data Visualizer',
      description: 'Paste raw data — CSV, JSON, or text — and get instant interactive charts. Ask natural language questions to explore your data.',
      icon: 'auto_awesome',
      route: '/data-viz',
      color: '#3b82f6',
      tags: ['Chart.js', 'AI Parsing', 'NL Queries']
    },
    {
      title: 'Developer Portfolio',
      description: 'See iPlan, WorkHubHQ, ShopTK and more, with my skills and experience as a full-stack software engineer.',
      icon: 'person',
      route: '/portfolio',
      color: '#f59e0b',
      tags: ['Projects', 'Skills', 'Experience']
    },
    {
      title: 'Tech News',
      description: 'Stay up to date with the latest in technology, development, and innovation.',
      icon: 'newspaper',
      route: '/tech-news',
      color: '#22c55e',
      tags: ['Articles', 'Trending', 'Dev']
    }
  ];

  constructor(
    private router: Router,
    public themeService: ThemeService
  ) {}

  ngOnInit(): void {}

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  toggleTheme(): void {
    this.themeService.toggle();
  }

  get isDark(): boolean {
    return this.themeService.isDark;
  }
}
