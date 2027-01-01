import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout-full/layout.component';
import { ForgotPasswordComponent } from './authentication/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './authentication/reset-password/reset-password.component';
import { AuthGuard } from './interceptors/auth.guard';
import { AuthenticateComponent } from './authentication/authenticate/authenticate.component';
import { UserManagementComponent } from './pages/user-management/user-management.component';
import { LandingComponent } from './landing/landing.component';
import { TechNewsComponent } from './pages/tech-news/tech-news.component';
import { LiveFootballComponent } from './pages/live-football/live-football.component';
import { PrivacyComponent } from './pages/privacy/privacy.component';
import { PortfolioComponent } from './portfolio/portfolio.component';
import { CaseStudyComponent } from './portfolio/case-study/case-study.component';
import { SmartVisualizerComponent } from './data-viz/smart-visualizer/smart-visualizer.component';
import { StyleGuideComponent } from './style-guide/style-guide.component';

import { FOOTBALL_ONLY } from './site-mode';

const footballRoutes: Routes = [
  { path: "football", component: LiveFootballComponent, title: "M Live Football | Live scores, tables and goal alerts" },
  { path: "privacy", component: PrivacyComponent, title: "Privacy | M Live Football" },
  { path: "**", redirectTo: "football" }
];

const routes: Routes = [
  { path: "", pathMatch: "full", component: PortfolioComponent, title: "Modilabs | Ifedayo Ademodi, Software Engineer" },
  { path: "portfolio", redirectTo: "", pathMatch: "full" },
  { path: "projects/:slug", component: CaseStudyComponent },
  { path: "data-viz", component: SmartVisualizerComponent, title: "Data Visualizer | Modilabs" },
  { path: "style-guide", component: StyleGuideComponent },
  { path: "old-landing", component: LandingComponent },
  { path: "login", component: AuthenticateComponent },
  { path: "forgotPassword", component: ForgotPasswordComponent },
  { path: "resetPassword", component: ResetPasswordComponent },
  { path: "tech-news", component: TechNewsComponent, title: "Tech News | Modilabs" },
  { path: "football", component: LiveFootballComponent, title: "Live Football | Modilabs" },
  { path: "privacy", component: PrivacyComponent, title: "Privacy | Modilabs" },
  {
    path: "home",
    component: LayoutComponent,
    canActivate: [AuthGuard],
    children: [
      { path: 'user-management', component: UserManagementComponent }
    ]
  },
  { path: "**", redirectTo: "", pathMatch: "full" },

];

@NgModule({
  imports: [RouterModule.forRoot(FOOTBALL_ONLY ? footballRoutes : routes, { scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled', scrollOffset: [0, 72], onSameUrlNavigation: 'reload' })],
  exports: [RouterModule]
})
export class AppRoutingModule { }

