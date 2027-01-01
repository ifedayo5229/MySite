import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout-full/layout.component';
import { ForgotPasswordComponent } from './authentication/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './authentication/reset-password/reset-password.component';
import { AuthGuard } from './interceptors/auth.guard';
import { AuthenticateComponent } from './authentication/authenticate/authenticate.component';
import { UserManagementComponent } from './pages/user-management/user-management.component';
import { LandingComponent } from './landing/landing.component';
import { LiveFootballComponent } from './pages/live-football/live-football.component';
import { ReviewsComponent } from './pages/reviews/reviews.component';
import { PrivacyComponent } from './pages/privacy/privacy.component';
import { PortfolioComponent } from './portfolio/portfolio.component';
import { CaseStudyComponent } from './portfolio/case-study/case-study.component';
import { StyleGuideComponent } from './style-guide/style-guide.component';


const routes: Routes = [
  { path: "", pathMatch: "full", component: PortfolioComponent, title: "Modilabs | Ifedayo Ademodi, Software Engineer" },
  { path: "portfolio", redirectTo: "", pathMatch: "full" },
  { path: "projects/:slug", component: CaseStudyComponent },
  // Hidden for now. To bring it back, use component: SmartVisualizerComponent here, add its link to the site header, and show its card in portfolio.data.ts.
  { path: "data-viz", redirectTo: "", pathMatch: "full" },
  { path: "style-guide", component: StyleGuideComponent },
  { path: "old-landing", component: LandingComponent },
  { path: "login", component: AuthenticateComponent },
  { path: "forgotPassword", component: ForgotPasswordComponent },
  { path: "resetPassword", component: ResetPasswordComponent },
  // Hidden for now. To bring it back, use component: TechNewsComponent here and add its link to the site header.
  { path: "tech-news", redirectTo: "", pathMatch: "full" },
  { path: "football", component: LiveFootballComponent, title: "M Live Football | Live scores, tables and goal alerts" },
  { path: "football/reviews", component: ReviewsComponent },
  { path: "football/reviews/:slug", component: ReviewsComponent },
  // A short link for sharing. Its preview comes from netlify/edge-functions/football-preview.ts.
  { path: "live", redirectTo: "football", pathMatch: "full" },
  { path: "privacy", component: PrivacyComponent, title: "Privacy" },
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
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled', scrollOffset: [0, 72], onSameUrlNavigation: 'reload' })],
  exports: [RouterModule]
})
export class AppRoutingModule { }

