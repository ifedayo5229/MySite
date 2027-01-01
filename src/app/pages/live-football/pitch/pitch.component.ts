import { Component, Input, OnChanges } from '@angular/core';
import { Lineup, MatchEvent, Player } from '../../../models/live-football.model';
import { formationRows } from '../../../services/football/formation';

interface Side { lineup: Lineup; home: boolean; rows: Player[][]; }

/** Both teams on a football pitch. The home team attacks down the page and the away team attacks up. */
@Component({ selector: 'app-pitch', templateUrl: './pitch.component.html', styleUrls: ['./pitch.component.scss'] })
export class PitchComponent implements OnChanges {
  @Input() lineups: Lineup[] = [];
  @Input() events: MatchEvent[] = [];
  sides: Side[] = [];

  ngOnChanges(): void {
    this.sides = this.lineups.map((lineup, i) => {
      const rows = formationRows(lineup)!;
      // A team that faces the reader has its right side on the reader's left.
      return { lineup, home: !i, rows: i ? [...rows].reverse() : rows.map(r => [...r].reverse()) };
    });
  }

  goals(p: Player): number { return this.events.filter(e => e.score && e.playerId && e.playerId === p.id).length; }
  sentOff(p: Player): boolean { return this.events.some(e => e.redCard && e.playerId && e.playerId === p.id); }

  describe(p: Player): string {
    const goals = this.goals(p);
    return [`${p.number} ${p.name}`, p.position, goals && `${goals} ${goals === 1 ? 'goal' : 'goals'}`, this.sentOff(p) && 'sent off', p.wentOff && 'substituted'].filter(Boolean).join(', ');
  }

  trackSide(index: number): number { return index; }
}
