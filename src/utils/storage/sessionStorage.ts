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
  try {
    sessionStorage.setItem(
      name,
      typeof item === "string" ? item : JSON.stringify(item)
    );
  } catch (e) {
    // storage not available (e.g. blocked by the browser): the value is not saved
  }
}

export const removeSessionItem = (name: SessionItems) => {
  try {
    sessionStorage.removeItem(name);
  } catch (e) {
    // storage not available (e.g. blocked by the browser): nothing to remove
  }
};

export const clearStorage = () => {
  sessionStorage.clear();
};
