import { Component } from '@angular/core';
import { InstallService } from '../../services/install/install.service';

/** What the site and the football app keep. The Play Store links here, so keep it true when either one changes. */
@Component({ selector: 'app-privacy', templateUrl: './privacy.component.html', styleUrls: ['./privacy.component.scss'] })
export class PrivacyComponent { constructor(public app: InstallService) {} }
