/* eslint-disable 
    @typescript-eslint/no-var-requires
*/

import React from "react";
import { render, act } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

jest.mock("../../utils/config/config", () => ({
  getConfigOrThrow: () => ({
    ECOMMERCE_GDI_CHECK_TIMEOUT: 100,
  }),
}));

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

const mockGetFragments = jest.fn().mockReturnValue({
  sessionToken: "tok123",
  clientId: "IO",
  transactionId: "tx123",
});
const mockGetBase64Fragment = jest.fn().mockReturnValue("https://iframe.url");
jest.mock("../../utils/urlUtilities", () => ({
  getFragments: mockGetFragments,
  getBase64Fragment: mockGetBase64Fragment,
  redirectToClient: jest.fn(),
  getRootPath: jest.fn().mockReturnValue("/"),
}));

const mockSetSessionItem = jest.fn();
const mockGetSessionItem = jest.fn();
const mockRemoveSessionItem = jest.fn();
jest.mock("../../utils/storage/sessionStorage", () => ({
  SessionItems: {
    sessionToken: "sessionToken",
    correlationId: "correlationId",
    rptId: "rptId",
    errorReason: "errorReason",
  },
  setSessionItem: mockSetSessionItem,
  getSessionItem: mockGetSessionItem,
  removeSessionItem: mockRemoveSessionItem,
}));

const buildSdk = jest.fn();
jest.mock("../../hooks/useNpgSdk", () => ({
  useNpgSdk: () => ({
    buildSdk,
    sdkReady: false,
  }),
}));

import GdiCheckPage from "../GdiCheckPage";
import {
  EcommerceRoutes,
  ROUTE_FRAGMENT,
} from "../../routes/models/routeModel";
import { ErrorReason } from "../../models/errorReason";
import { ViewOutcomeEnum } from "../../utils/api/transactions/types";
import { redirectToClient } from "../../utils/urlUtilities";

describe("GdiCheckPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("navigates to the correct route after the configured timeout", () => {
    jest.useFakeTimers();
    jest
      .spyOn(require("../../hooks/useNpgSdk"), "useNpgSdk")
      .mockReturnValue({ buildSdk, sdkReady: true });

    render(<GdiCheckPage />);

    act(() => {
      jest.advanceTimersByTime(100);
    });

    const expectedPath = `/${EcommerceRoutes.ESITO}#${ROUTE_FRAGMENT.CLIENT_ID}=IO&${ROUTE_FRAGMENT.TRANSACTION_ID}=tx123`;
    expect(mockNavigate).toHaveBeenCalledWith(expectedPath, { replace: true });

    jest.useRealTimers();
  });

  it("on mount removes an error reason left by a previous attempt", () => {
    jest
      .spyOn(require("../../hooks/useNpgSdk"), "useNpgSdk")
      .mockReturnValue({ buildSdk, sdkReady: false, sdkError: false });

    render(<GdiCheckPage />);

    expect(mockRemoveSessionItem).toHaveBeenCalledWith("errorReason");
    expect(mockSetSessionItem).not.toHaveBeenCalledWith(
      "errorReason",
      expect.anything()
    );
  });

  it("if the SDK fails to load stores SDK_LOAD_ERROR and still navigates to outcome on timeout", () => {
    jest.useFakeTimers();
    jest
      .spyOn(require("../../hooks/useNpgSdk"), "useNpgSdk")
      .mockReturnValue({ buildSdk, sdkReady: false, sdkError: true });

    render(<GdiCheckPage />);

    expect(mockSetSessionItem).toHaveBeenCalledWith(
      "errorReason",
      ErrorReason.SDK_LOAD_ERROR
    );
    expect(buildSdk).not.toHaveBeenCalled();
    expect(redirectToClient).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(100);
    });

    const expectedPath = `/${EcommerceRoutes.ESITO}#${ROUTE_FRAGMENT.CLIENT_ID}=IO&${ROUTE_FRAGMENT.TRANSACTION_ID}=tx123`;
    expect(mockNavigate).toHaveBeenCalledWith(expectedPath, { replace: true });

    jest.useRealTimers();
  });

  it("on NPG build error redirects to client with GENERIC_ERROR and error details", () => {
    // eslint-disable-next-line functional/no-let
    let capturedCfg: any;
    jest
      .spyOn(require("../../hooks/useNpgSdk"), "useNpgSdk")
      .mockImplementation((cfg: any) => {
        capturedCfg = cfg;
        return { buildSdk, sdkReady: false };
      });
    mockGetSessionItem.mockImplementation((key: string) =>
      key === "correlationId" ? "corr-1" : key === "rptId" ? "rpt-1" : undefined
    );

    render(<GdiCheckPage />);

    act(() => {
      capturedCfg.onBuildError(ErrorReason.SDK_CONFIRM_ERROR);
    });

    expect(redirectToClient).toHaveBeenCalledWith({
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      transactionId: "tx123",
      clientId: "IO",
      errorDetails: {
        reason: ErrorReason.SDK_CONFIRM_ERROR,
        correlationId: "corr-1",
        rptId: "rpt-1",
      },
    });
  });
});
