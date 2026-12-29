import { Component } from '@angular/core';
import { ThemeService } from './services/theme/theme.service';
import { InstallService } from './services/install/install.service';
import { VisitsService } from './services/visits/visits.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  // Created here so the saved light or dark theme applies on every page.
  constructor(_theme: ThemeService, visits: VisitsService, install: InstallService) {
    visits.start();
    install.start();
  }

  title = 'AppManagementUI';
  showSidebar = true;

  toggleSidebar() {
    this.showSidebar = !this.showSidebar;
  }
  
}
