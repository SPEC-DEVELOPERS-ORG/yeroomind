export interface CenterAnnouncement {
  id: string;
  message: string;
  updatedAt: string;
}

export interface Center {
  id: string;
  name: string;
  code: string;
  city?: string;
  timezone: string;
  isOpen: boolean;
  activeBooths?: number;
  waitingCount?: number;
  announcement?: CenterAnnouncement | null;
}
