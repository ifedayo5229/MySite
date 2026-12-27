import { Component, OnDestroy, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CASE_STUDIES, CaseStudy } from '../portfolio.data';

@Component({
  selector: 'app-case-study',
  templateUrl: './case-study.component.html',
  styleUrls: ['./case-study.component.scss']
})
export class CaseStudyComponent implements OnInit, OnDestroy {
  study?: CaseStudy;
  next?: CaseStudy;
  private sub?: Subscription;

  constructor(private route: ActivatedRoute, private router: Router, private title: Title) {}

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe(params => {
      const index = CASE_STUDIES.findIndex(s => s.slug === params.get('slug'));
      if (index < 0) {
        this.router.navigate(['/'], { replaceUrl: true });
        return;
      }
      this.study = CASE_STUDIES[index];
      this.next = CASE_STUDIES[(index + 1) % CASE_STUDIES.length];
      this.title.setTitle(`${this.study.title} | Ifedayo Ademodi`);
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
