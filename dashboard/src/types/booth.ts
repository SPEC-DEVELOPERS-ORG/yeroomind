export type BoothStatus = "ACTIVE" | "PAUSED" | "CLOSED";

export interface Booth {
  id: string;
  centerId: string;
  serviceId: string;
  boothNumber: number;
  label?: string;
  assignedOfficerId?: string | null;
  status: BoothStatus;
}

export interface CreateBoothRequest {
  label: string;
  boothNumber?: number;
  serviceId: string;
  assignedOfficerId?: string | null;
  status?: BoothStatus;
}

export type BoothUpdate = Partial<
  Pick<
    Booth,
    "label" | "boothNumber" | "serviceId" | "assignedOfficerId" | "status"
  >
>;
