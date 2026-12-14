export type BoothStatus = "ACTIVE" | "PAUSED" | "CLOSED";

export interface Booth {
  id: string;
  centerId: string;
  serviceId: string;
  boothNumber: number;
  status: BoothStatus;
}
