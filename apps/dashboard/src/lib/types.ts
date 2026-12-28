export type Role = "owner" | "admin" | "staff";

export interface OrgMembership {
  organizationId: string;
  organizationName: string;
  role: Role;
}

export interface MemberRow {
  userId: string;
  role: Role;
  status: "invited" | "active" | "removed";
}
