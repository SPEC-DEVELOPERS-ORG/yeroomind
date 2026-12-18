export type ServiceStatus = "OPEN" | "PAUSED" | "CLOSED";

export interface Service {
  id: string;
  centerId: string;
  name: string;
  prefix: string;
  requiredDocs: string[];
  dailyCap: number;
  defaultDurationMins: number;
  status: ServiceStatus;
  activeBooths?: number;
  waitingCount?: number;
  ewtMinutes?: number | "unavailable";
}

export interface CreateServiceRequest {
  name: string;
  prefix: string;
  dailyCap: number;
  defaultDurationMins: number;
  requiredDocs: string[];
  status?: ServiceStatus;
}

export type ServiceUpdate = Partial<
  Pick<
    Service,
    | "name"
    | "prefix"
    | "dailyCap"
    | "defaultDurationMins"
    | "requiredDocs"
    | "status"
  >
>;
