import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule, ReactiveFormsModule } from '@angular/forms'; 
// Duplicate import removed
import { MatFormFieldModule } from '@angular/material/form-field'; 
import { MatInputModule } from '@angular/material/input'; 
import { MatCheckboxModule } from '@angular/material/checkbox'; 
import { MatRadioModule } from '@angular/material/radio';
import { MatIconModule } from '@angular/material/icon'; 
import { MatButtonModule } from '@angular/material/button'; 
import { MatCardModule } from '@angular/material/card';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthenticateComponent } from './authentication/authenticate/authenticate.component';
import { LayoutComponent } from './layout/layout-full/layout.component';
import { HeaderComponent } from './layout/header/header.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { FooterComponent } from './layout/footer/footer.component';
import { ForgotPasswordComponent } from './authentication/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './authentication/reset-password/reset-password.component';
// Duplicate import removed
import { HttpClientModule } from '@angular/common/http';
import { FlexLayoutModule } from '@angular/flex-layout';
import { MatSelectModule } from '@angular/material/select';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { LoadingBarModule } from '@ngx-loading-bar/core';
import { LoadingBarHttpClientModule } from '@ngx-loading-bar/http-client';
import { LoadingBarRouterModule } from '@ngx-loading-bar/router';
import { MatDialogModule } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NgxMatSelectSearchModule } from 'ngx-mat-select-search';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ToastrModule } from 'ngx-toastr';
import { UserManagementComponent } from './pages/user-management/user-management.component';
import { AssignRoleDialogComponent } from './pages/user-management/assign-role-dialog/assign-role-dialog.component';
import { UserDetailsDialogComponent } from './pages/user-management/user-details-dialog/user-details-dialog.component';
import { LandingComponent } from './landing/landing.component';
import { TechNewsComponent } from './pages/tech-news/tech-news.component';
import { LiveFootballComponent } from './pages/live-football/live-football.component';
import { ReviewsComponent } from './pages/reviews/reviews.component';
import { LatestReviewComponent } from './pages/live-football/latest-review/latest-review.component';
import { PrivacyComponent } from './pages/privacy/privacy.component';
import { MyClubComponent } from './pages/live-football/my-club/my-club.component';
import { LiveNowComponent } from './pages/live-football/live-now/live-now.component';
import { LeaderboardComponent } from './pages/live-football/leaderboard/leaderboard.component';
import { FanMoodComponent } from './pages/live-football/fan-mood/fan-mood.component';
import { FlierPanelComponent } from './pages/live-football/flier-panel/flier-panel.component';
import { FlierPicturesComponent } from './pages/live-football/flier-pictures/flier-pictures.component';
import { FollowLinksComponent } from './pages/live-football/follow-links/follow-links.component';
import { ShareAnalysisComponent } from './pages/live-football/share-analysis/share-analysis.component';
import { ShareGamesComponent } from './pages/live-football/share-games/share-games.component';
import { ShareVideoComponent } from './pages/live-football/share-video/share-video.component';
import { SharePickComponent } from './pages/live-football/share-pick/share-pick.component';
import { PitchComponent } from './pages/live-football/pitch/pitch.component';
import { InstallCardComponent } from './pages/live-football/install-card/install-card.component';
import { MatchHubComponent } from './pages/live-football/match-hub/match-hub.component';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatAutocompleteModule } from '@angular/material/autocomplete';

// Hub components
import { CodeRainComponent } from './hub/code-rain/code-rain.component';
import { BootSequenceComponent } from './hub/boot-sequence/boot-sequence.component';
import { TerminalInputComponent } from './hub/terminal-input/terminal-input.component';
import { HubLandingComponent } from './hub/hub-landing/hub-landing.component';

// Data Visualizer components
import { SmartVisualizerComponent } from './data-viz/smart-visualizer/smart-visualizer.component';
import { DataInputComponent } from './data-viz/data-input/data-input.component';
import { ChartDisplayComponent } from './data-viz/chart-display/chart-display.component';
import { NlQueryComponent } from './data-viz/nl-query/nl-query.component';

// Portfolio components
import { SkillBarComponent } from './portfolio/skill-bar/skill-bar.component';
import { ProjectCardFlipComponent } from './portfolio/project-card-flip/project-card-flip.component';
import { GithubHeatmapComponent } from './portfolio/github-heatmap/github-heatmap.component';
import { TerminalTypingComponent } from './portfolio/terminal-typing/terminal-typing.component';
import { ProductMockComponent } from './portfolio/product-mock/product-mock.component';
import { CaseStudyComponent } from './portfolio/case-study/case-study.component';
import { PortfolioComponent } from './portfolio/portfolio.component';
import { SiteHeaderComponent } from './shared/site/site-header.component';
import { SiteFooterComponent } from './shared/site/site-footer.component';
import { UiButtonComponent } from './ui/button/ui-button.component';
import { UiCardComponent } from './ui/card/ui-card.component';
import { UiTagComponent } from './ui/tag/ui-tag.component';
import { StyleGuideComponent } from './style-guide/style-guide.component';




@NgModule({
  declarations: [
    AppComponent,
    AuthenticateComponent,
    LayoutComponent,
    HeaderComponent,
    SidebarComponent,
    FooterComponent,
    ForgotPasswordComponent,
    ResetPasswordComponent,
    LandingComponent,
    UserManagementComponent,
    AssignRoleDialogComponent,
    UserDetailsDialogComponent,
    TechNewsComponent,
    LiveFootballComponent,
    PrivacyComponent, ReviewsComponent, LatestReviewComponent,
    LiveNowComponent, MyClubComponent,
    LeaderboardComponent, MatchHubComponent, FanMoodComponent, InstallCardComponent, PitchComponent, FlierPanelComponent, FlierPicturesComponent, FollowLinksComponent, ShareAnalysisComponent, ShareGamesComponent, SharePickComponent, ShareVideoComponent,
    // Hub
    CodeRainComponent,
    BootSequenceComponent,
    TerminalInputComponent,
    HubLandingComponent,
    // Data Visualizer
    SmartVisualizerComponent,
    DataInputComponent,
    ChartDisplayComponent,
    NlQueryComponent,
    // Portfolio
    SkillBarComponent,
    ProjectCardFlipComponent,
    GithubHeatmapComponent,
    TerminalTypingComponent,
    ProductMockComponent,
    CaseStudyComponent,
    PortfolioComponent,
    SiteHeaderComponent,
    SiteFooterComponent,
    UiButtonComponent,
    UiCardComponent,
    UiTagComponent,
    StyleGuideComponent,
  ],
  imports: [
    BrowserModule,
    FormsModule,
    BrowserAnimationsModule,
    AppRoutingModule, 
    ReactiveFormsModule, 
    MatFormFieldModule, 
    MatInputModule, 
    MatCheckboxModule,
    MatRadioModule, 
    MatIconModule, 
    MatButtonModule,
    MatCardModule,
    HttpClientModule,
    FlexLayoutModule,
    MatSelectModule,
    MatPaginatorModule,
    MatTableModule,
    MatDatepickerModule,
    MatNativeDateModule,
    ToastrModule.forRoot(),
    LoadingBarModule,
    LoadingBarHttpClientModule,
    LoadingBarRouterModule,
    MatDialogModule,
    MatListModule,
    MatMenuModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    NgxMatSelectSearchModule,
    MatTabsModule,
    MatChipsModule,
    MatAutocompleteModule,
    
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }
