// These match the JSON the .NET API sends back.

export type Role = 'Requester' | 'Admin'
export type RequestStatus = 'Submitted' | 'Accepted' | 'Rejected'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface LookupItem {
  id: number
  name: string
}

export interface RequestSummary {
  id: number
  reference: string
  requesterName: string
  regionName: string
  siteName: string
  buildingName: string
  costCode: string
  startLocal: string
  endLocal: string
  status: RequestStatus
  createdAtUtc: string
}

export interface RequestDetail {
  id: number
  reference: string
  requesterId: number
  requesterName: string
  requesterEmail: string
  costCode: string
  budgetHolderName: string
  budgetHolderEmail: string
  regionName: string
  siteName: string
  buildingName: string
  startLocal: string
  endLocal: string
  sinkRequired: boolean
  clinicalCouchRequired: boolean
  additionalRequirements: string | null
  termsAcceptedAtUtc: string
  status: RequestStatus
  decidedByName: string | null
  decidedAtUtc: string | null
  decisionComment: string | null
  createdAtUtc: string
  updatedAtUtc: string
}

export interface DecisionResponse {
  request: RequestDetail
  notificationSent: boolean
}
