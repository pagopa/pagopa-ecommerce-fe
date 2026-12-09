/* eslint-disable 
    @typescript-eslint/no-var-requires,
    @typescript-eslint/no-empty-function,
    @typescript-eslint/no-unused-expressions
*/

import React from "react";
import { render, act, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import * as E from "fp-ts/Either";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

jest.mock("../../utils/config/config", () => ({
  getConfigOrThrow: () => ({
    ECOMMERCE_SHOW_CONTINUE_IO_BTN_DELAY_MILLIS: 100,
  }),
}));

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
}));

jest.mock;

const mockGetFragments = jest.fn();
const mockGetFragmentsOrSessionStorageValue = jest.fn();
const mockRedirect = jest.fn();
jest.mock("../../utils/urlUtilities", () => ({
  getFragments: mockGetFragments,
  getFragmentsOrSessionStorageValue: mockGetFragmentsOrSessionStorageValue,
  redirectToClient: mockRedirect,
}));

jest.mock("../../utils/storage/sessionStorage", () => ({
  SessionItems: {
    sessionToken: "sessionToken",
    correlationId: "correlationId",
    rptId: "rptId",
    errorReason: "errorReason",
  },
  getSessionItem: jest.fn(),
  removeSessionItem: jest.fn(),
}));

const mockIOGet = jest.fn();
const mockCheckoutGet = jest.fn();
jest.mock("../../utils/api/transactions/getTransactionInfo", () => ({
  ecommerceIOGetTransactionOutcomeInfo: mockIOGet,
  ecommerceCHECKOUTGetTransactionOutcomeInfo: mockCheckoutGet,
}));

const mockPollingConfig = jest.fn();
mockPollingConfig.mockImplementation(() => {});
jest.mock("../../utils/api/client", () => ({
  pollingConfig: {
    retries: 2,
    delay: 1000,
    timeout: 1000 as Millisecond,
    counter: mockPollingConfig,
  },
}));

import { Millisecond } from "@pagopa/ts-commons/lib/units";
import PaymentResponsePage from "../PaymentResponsePage";
import { ViewOutcomeEnum } from "../../utils/api/transactions/types";
import { ErrorReason } from "../../models/errorReason";
import { AmountEuroCents } from "../../../generated/definitions/payment-ecommerce-v2/AmountEuroCents";
import { pollingConfig } from "../../utils/api/client";

describe("PaymentResponsePage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // eslint-disable-next-line functional/immutable-data
    pollingConfig.counter = {
      getValue: jest.fn(() => 0),
      increment: jest.fn(),
      decrement: jest.fn(),
      isZero: jest.fn(() => false),
      reset: jest.fn(),
    };
  });

  it("redirects immediately to GENERIC_ERROR if no fragments and no sessionStorage", () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "",
      transactionId: "",
      sessionToken: "",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue("X");

    render(<PaymentResponsePage />);
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "",
      transactionId: "",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason:
          "MISSING_SESSION_TOKEN,MISSING_CLIENT_ID,MISSING_TRANSACTION_ID",
        correlationId: "X",
        rptId: "X",
      },
    });
  });

  it("reports only the params that are actually missing", () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(undefined);

    render(<PaymentResponsePage />);
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.MISSING_SESSION_TOKEN,
        correlationId: undefined,
        rptId: undefined,
      },
    });
    expect(mockIOGet).not.toHaveBeenCalled();
  });

  it("calls IO-get + redirects to GENERIC_ERROR with reason when API yields Left", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(null);

    mockIOGet.mockResolvedValue(E.left(ErrorReason.OUTCOME_TIMEOUT_OR_NETWORK));
    render(<PaymentResponsePage />);

    await act(async () => {});

    expect(mockIOGet).toHaveBeenCalledWith("tx1", "tok1");
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.OUTCOME_TIMEOUT_OR_NETWORK,
        correlationId: null,
        rptId: null,
      },
    });
    expect(pollingConfig.counter.reset).toHaveBeenCalled();
  });

  it("on SUCCESS shows continue button only after the delay (IO)", async () => {
    jest.useFakeTimers();

    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx42",
      sessionToken: "",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue("tok42");

    mockIOGet.mockResolvedValue(
      E.right({
        outcome: 0,
        totalAmount: 12000 as AmountEuroCents,
        fees: 15 as AmountEuroCents,
      })
    );

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(document.getElementById("continueToIOBtn")).toBeNull();

    act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(document.getElementById("continueToIOBtn")).toBeInTheDocument();

    jest.useRealTimers();
    expect(pollingConfig.counter.reset).toHaveBeenCalled();
  });

  it("calls CHECKOUT-get + redirects to GENERIC_ERROR with reason when API yields Left (CHECKOUT)", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "CHECKOUT",
      transactionId: "txC1",
      sessionToken: "ftok",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(null);

    mockCheckoutGet.mockResolvedValue(E.left(ErrorReason.OUTCOME_HTTP_ERROR));
    render(<PaymentResponsePage />);

    await act(async () => {});

    expect(mockCheckoutGet).toHaveBeenCalledWith("txC1", "ftok");
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "CHECKOUT",
      transactionId: "txC1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.OUTCOME_HTTP_ERROR,
        correlationId: null,
        rptId: null,
      },
    });
    expect(pollingConfig.counter.reset).toHaveBeenCalled();
  });

  it("calls CHECKOUT-get + redirects to SUCCESS when API yields some (CHECKOUT)", async () => {
    jest.useFakeTimers();

    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "CHECKOUT",
      transactionId: "txC2",
      sessionToken: "ftok2",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(null);

    mockCheckoutGet.mockResolvedValue(
      E.right({
        outcome: 0,
        totalAmount: 12000 as AmountEuroCents,
        fees: 15 as AmountEuroCents,
      })
    );

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(mockCheckoutGet).toHaveBeenCalledWith("txC2", "ftok2");
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "CHECKOUT",
      transactionId: "txC2",
      outcome: ViewOutcomeEnum.SUCCESS,
      totalAmount: 12000,
      fees: 15,
    });
    expect(document.getElementById("continueToIOBtn")).toBeNull();

    jest.useRealTimers();
    expect(pollingConfig.counter.reset).toHaveBeenCalled();
  });
  it("redirects with MAX_RETRIES_REACHED when polling counter is exhausted", () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(undefined);
    (pollingConfig.counter.getValue as jest.Mock).mockReturnValue(1);

    render(<PaymentResponsePage />);

    expect(mockIOGet).not.toHaveBeenCalled();
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.MAX_RETRIES_REACHED,
      },
    });
  });

  it("redirects with UNKNOWN_CLIENT_ID when clientId is neither IO nor CHECKOUT", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "OTHER",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(undefined);

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(mockIOGet).not.toHaveBeenCalled();
    expect(mockCheckoutGet).not.toHaveBeenCalled();
    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "OTHER",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.UNKNOWN_CLIENT_ID,
      },
    });
  });

  it("does not add errorDetails when the KO outcome comes from the backend", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockReturnValue(undefined);
    mockIOGet.mockResolvedValue(E.right({ outcome: 2 }));

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(mockRedirect).toHaveBeenCalledTimes(1);
    expect(mockRedirect.mock.calls[0][0].outcome).toBe(
      ViewOutcomeEnum.AUTH_ERROR
    );
    expect(mockRedirect.mock.calls[0][0].errorDetails).toBeUndefined();
  });

  it("adds the reason stored by a previous page when the backend outcome is KO, and removes it", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    const sessionStorageMock = require("../../utils/storage/sessionStorage");
    (sessionStorageMock.getSessionItem as jest.Mock).mockImplementation(
      (key: string) =>
        ({
          errorReason: ErrorReason.SDK_LOAD_ERROR,
          correlationId: "corr-1",
          rptId: "rpt-1",
        }[key])
    );
    mockIOGet.mockResolvedValue(E.right({ outcome: 1 }));

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(mockRedirect).toHaveBeenCalledWith({
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.SDK_LOAD_ERROR,
        correlationId: "corr-1",
        rptId: "rpt-1",
      },
    });
    expect(sessionStorageMock.removeSessionItem).toHaveBeenCalledWith(
      "errorReason"
    );
  });

  it("ignores (and removes) the stored reason when the backend outcome is SUCCESS", async () => {
    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    const sessionStorageMock = require("../../utils/storage/sessionStorage");
    (sessionStorageMock.getSessionItem as jest.Mock).mockImplementation(
      (key: string) =>
        key === "errorReason" ? ErrorReason.SDK_LOAD_ERROR : undefined
    );
    mockIOGet.mockResolvedValue(E.right({ outcome: 0 }));

    render(<PaymentResponsePage />);
    await act(async () => {});

    expect(mockRedirect).toHaveBeenCalledTimes(1);
    expect(mockRedirect.mock.calls[0][0].outcome).toBe(ViewOutcomeEnum.SUCCESS);
    expect(mockRedirect.mock.calls[0][0].errorDetails).toBeUndefined();
    expect(sessionStorageMock.removeSessionItem).toHaveBeenCalledWith(
      "errorReason"
    );
  });

  it("keeps errorDetails on the second redirect done by the continue to IO button", async () => {
    jest.useFakeTimers();

    mockGetFragmentsOrSessionStorageValue.mockReturnValue({
      clientId: "IO",
      transactionId: "tx1",
      sessionToken: "tok1",
    });
    (
      require("../../utils/storage/sessionStorage").getSessionItem as jest.Mock
    ).mockImplementation((key: string) =>
      key === "correlationId" ? "corr-1" : key === "rptId" ? "rpt-1" : undefined
    );
    mockIOGet.mockResolvedValue(E.left(ErrorReason.OUTCOME_DECODE_ERROR));

    render(<PaymentResponsePage />);
    await act(async () => {});

    act(() => {
      jest.advanceTimersByTime(100);
    });

    fireEvent.click(document.getElementById("continueToIOBtn") as HTMLElement);

    const expectedCall = {
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      errorDetails: {
        reason: ErrorReason.OUTCOME_DECODE_ERROR,
        correlationId: "corr-1",
        rptId: "rpt-1",
      },
    };
    expect(mockRedirect).toHaveBeenCalledTimes(2);
    expect(mockRedirect).toHaveBeenNthCalledWith(1, expectedCall);
    expect(mockRedirect).toHaveBeenNthCalledWith(2, expectedCall);

    jest.useRealTimers();
  });
});
