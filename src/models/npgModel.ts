export type FormStatus = Record<FieldId, FieldStatus>;

export interface FieldStatus {
  isValid?: boolean;
  errorCode: null | string;
  errorMessage: null | string;
}

export enum IdFields {
  CARD_NUMBER = "CARD_NUMBER",
  EXPIRATION_DATE = "EXPIRATION_DATE",
  SECURITY_CODE = "SECURITY_CODE",
  CARDHOLDER_NAME = "CARDHOLDER_NAME",
}

export type FieldId = keyof typeof IdFields;

export enum NpgEvtDataErroCode {
  HF0001 = "HF0001",
  HF0002 = "HF0002",
  HF0003 = "HF0003",
  HF0004 = "HF0004",
  HF0005 = "HF0005",
  HF0006 = "HF0006",
  HF0007 = "HF0007",
  HF0009 = "HF0009",
}
export interface NpgEvtData {
  id: FieldId;
  errorCode: NpgEvtDataErroCode;
  errorMessage: string;
}

export interface NpgFlowStateEvtData {
  data: {
    url: string;
  };
}

export enum NpgFlowState {
  REDIRECTED_TO_EXTERNAL_DOMAIN = "REDIRECTED_TO_EXTERNAL_DOMAIN",
  PAYMENT_COMPLETE = "PAYMENT_COMPLETE",
  READY_FOR_PAYMENT = "READY_FOR_PAYMENT",
  PAYMENT_METHOD_SELECTION = "PAYMENT_METHOD_SELECTION",
  CARD_DATA_COLLECTION = "CARD_DATA_COLLECTION",
  GDI_VERIFICATION = "GDI_VERIFICATION",
}

export enum NpgErrorReason {
  SESSION_HTTP_ERROR = "SESSION_HTTP_ERROR",
  SESSION_TIMEOUT_OR_NETWORK = "SESSION_TIMEOUT_OR_NETWORK",
  SESSION_DECODE_ERROR = "SESSION_DECODE_ERROR",
  SDK_BUILD_ERROR = "SDK_BUILD_ERROR",
  SDK_LOAD_ERROR = "SDK_LOAD_ERROR",
  SDK_CONFIRM_ERROR = "SDK_CONFIRM_ERROR",
  SDK_UNEXPECTED_FLOW_STATE = "SDK_UNEXPECTED_FLOW_STATE",
  SDK_UNEXPECTED_REDIRECT = "SDK_UNEXPECTED_REDIRECT",
  MISSING_ORDER_DATA = "MISSING_ORDER_DATA",
}
