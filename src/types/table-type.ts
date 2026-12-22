export type User = {
  name: string;
  email: string;
  walletBalance: number;
  address: string;
  savings: number;
  status: "active" | "inactive" | "suspended"; // Example statuses
};

export interface AssetType {
  id: number;
  name: string;
  amount: number;
  assetCategory: string;
  created_by: string;
  updated_by: string;
  created_on: string;
  updated_on: string;
  description: string;
  maxTenor: number;
  availableUnits: number;
  initialAmount: number | null;
  imagePath: string | null;
  imageUrl: string |  null;

}
export interface RateType {
  id: string;
  savingsType: string;
  // 0 = any tenor; a rate with a band stores the band's top end here; older rates: the exact tenor in days.
  durationDays?: number | null;
  minTenorDays?: number | null;
  maxTenorDays?: number | null;
  annualRate: number;
  createdBy: string;
  createdOn: string;
  updatedOn: string;
  active: boolean;
}

/** One rate in a requested set: a range of days (or neither day for "any tenor") and its rate. */
export interface RateRequestItem {
  minTenorDays: number | null;
  maxTenorDays: number | null;
  annualRate: number;
}

/** A new rate set for one product, waiting for approval (or already decided). Nothing in it is live until it is approved. */
export interface RateRequestType {
  id: string;
  savingsType: string;
  mode: "ANY" | "RANGES";
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  items: RateRequestItem[];
  requestedById: string | null;
  requestedByName: string | null;
  requestedByEmail: string | null;
  requestedByRole: string | null;
  requestedOn: string;
  decidedByName: string | null;
  decidedByEmail: string | null;
  decidedByRole: string | null;
  decidedOn: string | null;
  decisionReason: string | null;
}

/** One change to an interest rate: who made it, when, and the rate and status before and after. */
export interface RateHistoryType {
  id: string;
  rateId: string;
  savingsType: string;
  tenorLabel: string;
  previousTenorLabel: string | null;
  action: "CREATED" | "RATE_CHANGED" | "ACTIVATED" | "DEACTIVATED" | "UPDATED";
  oldRate: number | null;
  newRate: number | null;
  oldActive: boolean | null;
  newActive: boolean | null;
  changedByName: string | null;
  changedByEmail: string | null;
  changedByRole: string | null;
  // set when the change came from an approved request: changedBy is then the approver
  requestedByName?: string | null;
  changedOn: string;
}

export interface AssetCategory {
  id: string;
  name: string;
  created_by: string;
  updated_by: string | null;
  // assets: any;
  created_on: string;
  updated_on: string;
}
export type Transaction = {
  id: string;
  userId: string;
  savingsId: string | null;

  bankCode: string | null;
  bankName: string | null;
  accountNumber: string | null;

  userFullName: string | null;
  beneficiaryName: string | null;
  beneficiaryAccountNumber: string | null;

  amount: number;
  transactionReference: string;
  transactionStatus: string;
  transactionType: string;
  transactionReason: string;
  transactionDate: string;
  productType?: string | null;

  // who the money came from and who it went to (credit: sender -> customer, debit: customer -> beneficiary)
  senderName?: string | null;
  senderBank?: string | null;
  senderAccountNumber?: string | null;
  receiverName?: string | null;
  receiverBank?: string | null;
  receiverAccountNumber?: string | null;

  created_on: string;
  updated_on: string;
};

export type SavingsType = {
  id: string;
  user: string;
  name: string;
  product: {
    id: string;
    productName: string;
    productCode: string;
    created_on: string;
    updated_on: string;
  };
  tenor: string | null;
  amount: number;
  status: string;
};
export type LogEntry = {
  id: string;
  userId: string | null;
  username: string | null;

  action: string;
  requestPayload: string | null;
  responsePayload: string | null;

  endpointResource: string | null;
  httpMethod: string | null;
  responseStatus: number | null;
  executionTimeMs: number | null;

  ipAddress: string | null;
  userAgent: string | null;
  device: string | null;
  channel: string | null;

  correlationId: string | null;
  success: boolean;
  errorMessage: string | null;

  createdOn: string;
};

export interface Savings {
  id: string;
  name: string;
  amount: number;
  newBalance: number;
  savingsType: string;
  status: string;
  createdDate: string;
  processedBy: string;
  userId: string;
  bvn: string | null;
  /** The customer's staff number (IPPIS). */
  staffId?: string | null;
}

export type EmployeeRecord = {
  id: string;
  ippisNumber: string;
  staffId: string;
  fullName: string;
  employerOrganization: string;
  employmentStatus: "Active" | "Inactive" | string;
  assignmentStatus: string;
  hireDate: string; // Excel serial date
  birthDate: string; // Excel serial date
  jobTitle: string;
  command: string;
  phoneNumber: string;
  bankName: string;
  accountNumber: string;
  staffCategory: string;
  employeeType: string;
  netPay: number;
  period: string; // Excel serial date
  uploadedOn: string; // ISO date
};

export type LmsRecordStatus = "PENDING" | "TREATED";
export type LmsTransferStatus = "PENDING" | "SUCCESSFUL" | "FAILED";
export type LmsPaymentProvider = "PROVIDUS" | "BANKONE";

export interface LmsTransferInstruction {
  id: string;
  lmsReferenceId: string;
  customerName: string;
  amount: number;
  upfrontFees: number | null;
  transferableAmount: number | null;
  providusBankCode: string | null;
  bankoneBankCode: string | null;
  bankName: string | null;
  accountNumber: string;
  loanAccountNumber: string | null;
  bankOneCustomerId: string | null;
  ippisNumber: string | null;
  narration: string | null;
  transactionReference: string | null;
  providerUsed: LmsPaymentProvider | null;
  status: LmsRecordStatus;
  transferStatus: LmsTransferStatus;
  failureReason: string | null;
  webhookSent: boolean;
  webhookSentAt: string | null;
  webhookResponse: string | null;
  treatedOn: string | null;
  createdOn: string | null;
  updatedOn: string | null;
}

// One row per provider; exactly one row is active at a time.
export interface LmsTransferConfig {
  id?: string;
  provider: LmsPaymentProvider;
  sourceAccount: string | null;
  active: boolean;
  createdOn?: string | null;
  updatedOn?: string | null;
}

export interface LmsTransferConfigHistory {
  id?: string;
  provider: LmsPaymentProvider;
  sourceAccount: string | null;
  active: boolean;
  changeDescription: string | null;
  changedBy: string | null;
  changedOn: string | null;
}

export interface LmsTransferReport {
  from: string | null;
  to: string | null;
  totalTransfers: number;
  successful: number;
  failed: number;
  byProvider: Record<string, number>;
  transfers: LmsTransferInstruction[];
}
