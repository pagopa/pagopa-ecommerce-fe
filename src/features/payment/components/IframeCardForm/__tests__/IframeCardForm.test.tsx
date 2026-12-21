/* eslint-disable functional/immutable-data */
/* eslint-disable sonarjs/no-identical-functions */
import React from "react";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import * as E from "fp-ts/Either";
import IframeCardForm from "../IframeCardForm";
import { IdFields } from "../../../../../models/npgModel";
import { ErrorReason } from "../../../../../models/errorReason";
import { npgSessionsFields } from "../../../../../utils/api/methods/paymentMethodHelper";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k: string) => k,
  }),
}));

// MOCK: MUI <Box> per evitare warning su props Style/SX
jest.mock("@mui/material", () => ({
  Box: ({ children, ...props }: any) => (
    <div data-testid="box" {...props}>
      {children}
    </div>
  ),
}));

jest.mock("../../../../../components/FormButtons/FormButtons", () => ({
  FormButtons: ({
    handleSubmit,
    handleCancel,
    disabledSubmit,
    loadingSubmit,
  }: any) => (
    <div data-testid="form-buttons">
      <button
        data-testid="submit-button"
        onClick={handleSubmit}
        disabled={disabledSubmit}
        data-loading={loadingSubmit}
      >
        Submit
      </button>
      <button data-testid="cancel-button" onClick={handleCancel}>
        Cancel
      </button>
    </div>
  ),
}));

jest.mock(
  "../../../../../features/payment/components/IframeCardForm/IframeCardField",
  () => ({
    IframeCardField: ({
      id,
      isAllFieldsLoaded,
      activeField,
      isValid,
      errorMessage,
    }: any) => (
      <div
        data-testid={`iframe-field-${id}`}
        data-loaded={isAllFieldsLoaded}
        data-active={activeField === id}
        data-valid={String(isValid)}
      >
        {errorMessage}
      </div>
    ),
  })
);

jest.mock("react-google-recaptcha", () => ({
  __esModule: true,
  default: React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({
      reset: jest.fn(),
      execute: jest.fn(),
      executeAsync: jest.fn().mockResolvedValue("recaptcha-token"),
    }));
    return <div data-testid="recaptcha" />;
  }),
}));

jest.mock("../../../../../utils/config/config", () => ({
  getConfigOrThrow: () => ({
    ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH: "/done",
  }),
}));

const memoryStore: Record<string, string> = {};
jest.mock("../../../../../utils/storage/sessionStorage", () => {
  const SessionItems = {
    orderId: "orderId",
    correlationId: "correlationId",
    rptId: "rptId",
  };
  return {
    SessionItems,
    getSessionItem: (k: string) => memoryStore[k],
    // eslint-disable-next-line functional/immutable-data
    setSessionItem: (k: string, v: string) => (memoryStore[k] = v),
    // eslint-disable-next-line functional/immutable-data
    removeSessionItem: (k: string) => delete memoryStore[k],
  };
});

const clearNavigationEvents = jest.fn();
jest.mock("../../../../../utils/eventListeners", () => ({
  clearNavigationEvents: jest.fn(() => clearNavigationEvents()),
}));

jest.mock("../../../../../utils/api/methods/paymentMethodHelper", () => ({
  npgSessionsFields: jest.fn(),
}));

// eslint-disable-next-line functional/no-let
let capturedCfg: any = {};
// Hook state returned by the useNpgSdk mock, reset before each test.
// eslint-disable-next-line functional/no-let
let mockSdkState = { sdkReady: true, sdkError: false };
const buildSdkMock = jest.fn(() => ({
  confirmData: jest.fn((cb?: () => void) => {
    if (cb) {
      cb();
    } // setLoading(true)
    if (capturedCfg.onReadyForPayment) {
      capturedCfg.onReadyForPayment();
    }
  }),
}));

jest.mock("../../../../../hooks/useNpgSdk", () => ({
  useNpgSdk: (cfg: any) => {
    capturedCfg = cfg;
    setTimeout(() => cfg.onAllFieldsLoaded && cfg.onAllFieldsLoaded(), 0);
    return { ...mockSdkState, buildSdk: buildSdkMock };
  },
}));

const originalLocation = window.location;
beforeAll(() => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, replace: jest.fn() },
  });
});
afterAll(() => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

const fullSession = {
  orderId: "order123",
  correlationId: "corr123",
  paymentMethodData: {
    paymentMethod: "CARDS",
    form: [
      { id: "CARD_NUMBER" },
      { id: "EXPIRATION_DATE" },
      { id: "SECURITY_CODE" },
      { id: "CARDHOLDER_NAME" },
    ],
  },
};
const simpleSession = {
  orderId: "order123",
  correlationId: "corr123",
  paymentMethodData: {
    paymentMethod: "CARDS",
    form: [{ id: "CARD_NUMBER" }],
  },
};

describe("IframeCardForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSdkState = { sdkReady: true, sdkError: false };
    // eslint-disable-next-line functional/immutable-data
    Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
  });

  it("renders the fields and the buttons after npgSessionsFields = Some", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(fullSession));

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(
        screen.getByTestId("iframe-field-CARD_NUMBER")
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("iframe-field-EXPIRATION_DATE")
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("iframe-field-SECURITY_CODE")
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("iframe-field-CARDHOLDER_NAME")
      ).toBeInTheDocument();
    });

    expect(screen.getByTestId("form-buttons")).toBeInTheDocument();
  });

  it("sets orderId/correlationId in session and on submit redirects outcome=0", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(simpleSession));

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(
        screen.getByTestId("iframe-field-CARD_NUMBER")
      ).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByTestId("iframe-field-CARD_NUMBER")).toHaveAttribute(
        "data-loaded",
        "true"
      );
    });

    act(() => {
      Object.values(IdFields).forEach((id) => {
        capturedCfg.onChange(id, {
          isValid: true,
          errorCode: null,
          errorMessage: null,
        });
      });
    });

    // Submit
    fireEvent.click(screen.getByTestId("submit-button"));

    await waitFor(() => {
      expect(clearNavigationEvents).toHaveBeenCalled();
      expect(window.location.replace).toHaveBeenCalledWith(
        `/done?outcome=0&orderId=${simpleSession.orderId}&correlationId=${simpleSession.correlationId}`
      );
    });
  });

  it("if npgSessionsFields = Left ⇒ onError ⇒ redirect outcome=1 with reason", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(
      E.left(ErrorReason.SESSION_HTTP_ERROR)
    );

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(
        "/done?outcome=1&reason=SESSION_HTTP_ERROR"
      );
    });
  });

  it("on session error does not report a stale correlationId but reports rptId", async () => {
    memoryStore.correlationId = "stale-corr";
    memoryStore.orderId = "stale-order";
    memoryStore.rptId = "77777777777302012387654312384";
    (npgSessionsFields as jest.Mock).mockResolvedValue(
      E.left(ErrorReason.SESSION_TIMEOUT_OR_NETWORK)
    );

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(
        "/done?outcome=1&reason=SESSION_TIMEOUT_OR_NETWORK&rptId=77777777777302012387654312384"
      );
    });
    expect(memoryStore.orderId).toBeUndefined();
    expect(memoryStore.correlationId).toBeUndefined();
  });

  it("onPaymentRedirect of the SDK leads to an error and redirects with outcome=1", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(simpleSession));

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(
        screen.getByTestId("iframe-field-CARD_NUMBER")
      ).toBeInTheDocument();
    });

    act(() => {
      capturedCfg.onPaymentRedirect("https://example.com/redirect");
    });

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(
        "/done?outcome=1&reason=SDK_UNEXPECTED_REDIRECT&correlationId=corr123"
      );
    });
  });

  it.each([
    [
      "correlationId",
      { correlationId: "" },
      "/done?outcome=1&reason=MISSING_CORRELATION_ID",
    ],
    [
      "orderId",
      { orderId: "" },
      "/done?outcome=1&reason=MISSING_ORDER_ID&correlationId=corr123",
    ],
    [
      "both orderId and correlationId",
      { orderId: "", correlationId: "" },
      "/done?outcome=1&reason=MISSING_ORDER_ID%2CMISSING_CORRELATION_ID",
    ],
  ])(
    "onReadyForPayment with %s missing in the session response redirects outcome=1 with the specific reason",
    async (_label, missingData, expectedUrl) => {
      (npgSessionsFields as jest.Mock).mockResolvedValue(
        E.right({ ...simpleSession, ...missingData })
      );

      render(<IframeCardForm />);

      await waitFor(() => {
        expect(buildSdkMock).toHaveBeenCalled();
      });

      act(() => {
        capturedCfg.onReadyForPayment();
      });

      expect(window.location.replace).toHaveBeenCalledWith(expectedUrl);
    }
  );

  it("onReadyForPayment redirects outcome=0 even if sessionStorage has been cleared", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(simpleSession));
    // The SDK keeps the callbacks received when it is built, not the latest ones
    // eslint-disable-next-line functional/no-let
    let builtCfg: any;
    buildSdkMock.mockImplementationOnce(() => {
      builtCfg = capturedCfg;
      return { confirmData: jest.fn() };
    });

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(builtCfg).toBeDefined();
    });

    Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
    act(() => {
      builtCfg.onReadyForPayment();
    });

    expect(window.location.replace).toHaveBeenCalledTimes(1);
    expect(window.location.replace).toHaveBeenCalledWith(
      "/done?outcome=0&orderId=order123&correlationId=corr123"
    );
  });

  it("if buildSdk throws an error ⇒ onBuildError ⇒ onError ⇒ redirect outcome=1", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(simpleSession));

    (buildSdkMock as jest.Mock).mockImplementationOnce(() => {
      throw new Error("build failed");
    });

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(
        "/done?outcome=1&reason=SDK_BUILD_ERROR&correlationId=corr123"
      );
    });
  });

  it("if the SDK fails to load or fails SRI ⇒ hook calls onBuildError ⇒ onError ⇒ redirect outcome=1", async () => {
    (npgSessionsFields as jest.Mock).mockResolvedValue(E.right(simpleSession));
    mockSdkState = { sdkReady: false, sdkError: true };

    render(<IframeCardForm />);

    await waitFor(() => {
      expect(memoryStore.correlationId).toBe("corr123");
    });
    // the component does not watch sdkError: the hook reports it via onBuildError
    expect(window.location.replace).not.toHaveBeenCalled();

    act(() => {
      capturedCfg.onBuildError(ErrorReason.SDK_LOAD_ERROR);
    });

    await waitFor(() => {
      expect(window.location.replace).toHaveBeenCalledWith(
        "/done?outcome=1&reason=SDK_LOAD_ERROR&correlationId=corr123"
      );
    });
    expect(buildSdkMock).not.toHaveBeenCalled();
  });
});
