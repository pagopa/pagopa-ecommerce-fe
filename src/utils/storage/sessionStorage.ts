export enum SessionItems {
  sessionToken = "sessionToken",
  outcomeInfo = "outcomeInfo",
  counterPolling = "counterPolling",
  orderId = "orderId",
  correlationId = "correlationId",
  paymentMethodId = "paymentMethodId",
  clientId = "clientId",
  rptId = "rptId",
  amount = "amount",
  transactionId = "transactionId",
  // error reason detected before the outcome page (e.g. NPG SDK not loaded)
  errorReason = "errorReason",
}

export const getSessionItem = (item: SessionItems) => {
  try {
    const serializedState = sessionStorage.getItem(item);

    if (!serializedState) {
      return undefined;
    }

    return serializedState;
  } catch (e) {
    return undefined;
  }
};

export function setSessionItem(name: SessionItems, item: string) {
  sessionStorage.setItem(
    name,
    typeof item === "string" ? item : JSON.stringify(item)
  );
}

export const removeSessionItem = (name: SessionItems) => {
  sessionStorage.removeItem(name);
};

export const clearStorage = () => {
  sessionStorage.clear();
};
