import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private isDarkSubject = new BehaviorSubject<boolean>(false);
  isDark$ = this.isDarkSubject.asObservable();

  constructor() {
    this.loadTheme();
  }

  get isDark(): boolean {
    return this.isDarkSubject.value;
  }

  toggle(): void {
    this.setTheme(!this.isDark);
  }

  private loadTheme(): void {
    const saved = localStorage.getItem('theme-preference');
    if (saved) {
      this.setTheme(saved === 'dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.setTheme(prefersDark);
    }
  }

  private setTheme(dark: boolean): void {
    this.isDarkSubject.next(dark);
    document.body.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('theme-preference', dark ? 'dark' : 'light');
  }
}
