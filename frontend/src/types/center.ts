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

export interface Office {
  id: string;
  name: string;
  code: string;
  location: string;
  timezone: string;
  isOpen: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface CreateOfficeRequest {
  name: string;
  code: string;
  location: string;
  timezone: string;
}
