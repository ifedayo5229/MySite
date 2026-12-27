import { Component } from '@angular/core';
import { ThemeService } from './services/theme/theme.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  // Created here so the saved light or dark theme applies on every page.
  constructor(_theme: ThemeService) {}

  title = 'AppManagementUI';
  showSidebar = true;

  toggleSidebar() {
    this.showSidebar = !this.showSidebar;
  }
  
}
