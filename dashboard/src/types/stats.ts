export interface DailyStats {
  date: string;
  tokensIssued: number;
  completed: number;
  noShowRate: number;
  missingDocsRate: number;
  averageWaitMinutes: number;
  averageCaptureMinutes: number;
}
