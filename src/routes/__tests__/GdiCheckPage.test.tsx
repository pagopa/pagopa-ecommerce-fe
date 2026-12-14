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
jest.mock("../../utils/storage/sessionStorage", () => ({
  SessionItems: {
    sessionToken: "sessionToken",
    correlationId: "correlationId",
    rptId: "rptId",
  },
  setSessionItem: mockSetSessionItem,
  getSessionItem: mockGetSessionItem,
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

  describe("SDK_LOAD_ERROR", () => {
    const renderWith = (fragments: Record<string, string>) => {
      // eslint-disable-next-line functional/no-let
      let capturedCfg: any;
      mockGetFragments.mockReturnValue(fragments);
      jest
        .spyOn(require("../../hooks/useNpgSdk"), "useNpgSdk")
        .mockImplementation((cfg: any) => {
          capturedCfg = cfg;
          return { buildSdk, sdkReady: false };
        });
      render(<GdiCheckPage />);
      act(() => {
        capturedCfg.onBuildError(ErrorReason.SDK_LOAD_ERROR);
      });
    };

    afterEach(() => {
      mockGetFragments.mockReturnValue({
        sessionToken: "tok123",
        clientId: "IO",
        transactionId: "tx123",
      });
    });

    it("redirects with SDK_LOAD_ERROR for IO payments", () => {
      renderWith({ sessionToken: "tok", clientId: "IO", transactionId: "tx1" });
      expect(redirectToClient).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: ViewOutcomeEnum.GENERIC_ERROR,
          clientId: "IO",
          errorDetails: expect.objectContaining({
            reason: ErrorReason.SDK_LOAD_ERROR,
          }),
        })
      );
    });

    it("redirects with SDK_LOAD_ERROR for checkout wallet payments", () => {
      renderWith({
        sessionToken: "tok",
        clientId: "CHECKOUT",
        transactionId: "tx2",
        isCheckoutWalletPayment: "true",
      });
      expect(redirectToClient).toHaveBeenCalledWith(
        expect.objectContaining({
          clientId: "CHECKOUT",
          errorDetails: expect.objectContaining({
            reason: ErrorReason.SDK_LOAD_ERROR,
          }),
        })
      );
    });

    it("is ignored for checkout payments that do not use the SDK", () => {
      jest.useFakeTimers();
      renderWith({
        sessionToken: "tok",
        clientId: "CHECKOUT",
        transactionId: "tx3",
      });
      expect(redirectToClient).not.toHaveBeenCalled();
      // the GDI check still completes through the timeout
      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(mockNavigate).toHaveBeenCalledWith(
        `/${EcommerceRoutes.ESITO}#${ROUTE_FRAGMENT.CLIENT_ID}=CHECKOUT&${ROUTE_FRAGMENT.TRANSACTION_ID}=tx3`,
        { replace: true }
      );
      jest.useRealTimers();
    });
  });
});
