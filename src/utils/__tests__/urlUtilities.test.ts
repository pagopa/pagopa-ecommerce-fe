jest.mock("../../routes/models/routeModel", () => ({
  IO_CLIENT_REDIRECT_PATH: "/io",
  CHECKOUT_CLIENT_REDIRECT_OUTCOME_PATH: "/co",
  ROUTE_FRAGMENT: { PARAM1: "param1", PARAM2: "param2" },
  CLIENT_TYPE: { IO: "IO", CHECKOUT: "CHECKOUT" },
  EcommerceRoutes: {
    ROOT: "ecommerce-fe",
  },
}));

const originalLocation = window.location;
const mockLocation: Partial<Location> = {
  search: "",
  href: "",
  replace: jest.fn(),
};

beforeAll(() => {
  // eslint-disable-next-line functional/immutable-data
  Object.defineProperty(window, "location", {
    value: mockLocation,
    writable: true,
  });
});

afterAll(() => {
  // eslint-disable-next-line functional/immutable-data
  Object.defineProperty(window, "location", {
    value: originalLocation,
    writable: true,
  });
});

import { getSessionItem } from "../../utils/storage/sessionStorage";
import {
  getUrlParameter,
  getBase64Fragment,
  getFragmentParameter,
  getFragments,
  redirectToClient,
  getFragmentsOrSessionStorageValue,
  buildCardDataKoUrl,
} from "../urlUtilities";
import { ViewOutcomeEnum } from "../api/transactions/types";
import { AmountEuroCents } from "../../../generated/definitions/payment-ecommerce-webview-v1/AmountEuroCents";

jest.mock("../../utils/storage/sessionStorage", () => ({
  getSessionItem: jest.fn(),
}));

describe("getUrlParameter", () => {
  it("returns empty string when parameter not present", () => {
    // eslint-disable-next-line functional/immutable-data
    mockLocation.search = "?foo=bar";
    expect(getUrlParameter("baz")).toBe("");
  });

  it("returns decoded value when present", () => {
    const val = encodeURIComponent("hello world");
    // eslint-disable-next-line functional/immutable-data
    mockLocation.search = `?param=${val}`;
    expect(getUrlParameter("param")).toBe("hello world");
  });

  it("handles multiple parameters", () => {
    // eslint-disable-next-line functional/immutable-data
    mockLocation.search = "?foo=1&bar=2";
    expect(getUrlParameter("bar")).toBe("2");
  });
});

describe("getFragmentParameter", () => {
  it("returns empty on invalid URI", () => {
    expect(getFragmentParameter("not a url", "x")).toBe("");
  });

  it("returns empty when fragment missing", () => {
    const uri = "http://example.com#";
    expect(getFragmentParameter(uri, "a")).toBe("");
  });

  it("returns fragment value when exists", () => {
    const uri = "http://example.com#foo=bar&baz=qux";
    expect(getFragmentParameter(uri, "foo")).toBe("bar");
    expect(getFragmentParameter(uri, "baz")).toBe("qux");
  });

  it("returns empty for nonexistent fragment", () => {
    const uri = "http://example.com#foo=bar";
    expect(getFragmentParameter(uri, "missing")).toBe("");
  });
});

describe("getBase64Fragment", () => {
  const encoded = Buffer.from("hello", "ascii").toString("base64");

  it("decodes base64 fragment", () => {
    const uri = `http://example.com#data=${encoded}`;
    expect(getBase64Fragment(uri, "data")).toBe("hello");
  });
});

describe("getFragmentsOrSessionStorage", () => {
  it("returns an object mapping fragments", () => {
    // eslint-disable-next-line functional/immutable-data
    mockLocation.href = "http://example.com#param1=one&param2=two";
    (getSessionItem as jest.Mock).mockImplementation((key) => {
      if (key === "item1") {
        return "itemValue1";
      }
      if (key === "item2") {
        return "itemValue2";
      }
      return null;
    });
    const fragments = getFragmentsOrSessionStorageValue(
      { route: "param1", sessionItem: "item1" } as any,
      { route: "param2", sessionItem: "item2" } as any
    );
    expect(fragments).toEqual({ param1: "one", param2: "two" });
  });

  it("returns an object mapping session item", () => {
    (getSessionItem as jest.Mock).mockImplementation((key) => {
      if (key === "item1") {
        return "value1";
      }
      if (key === "item2") {
        return "value2";
      }
      return null;
    });
    // eslint-disable-next-line functional/immutable-data
    mockLocation.href = "http://example.com";
    const fragments = getFragmentsOrSessionStorageValue(
      { route: "param1", sessionItem: "item1" } as any,
      { route: "param2", sessionItem: "item2" } as any
    );
    expect(fragments).toEqual({ param1: "value1", param2: "value2" });
  });
});

describe("getFragments", () => {
  it("returns an object mapping fragments", () => {
    // eslint-disable-next-line functional/immutable-data
    mockLocation.href = "http://example.com#param1=one&param2=two";
    const fragments = getFragments("param1" as any, "param2" as any);
    expect(fragments).toEqual({ param1: "one", param2: "two" });
  });
});

describe("redirectToClient", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("redirects IO client with transactionId", () => {
    jest.spyOn(Date.prototype, "getTime").mockReturnValue(1234);
    redirectToClient({
      clientId: "IO",
      transactionId: "tx1",
      outcome: ViewOutcomeEnum.SUCCESS,
    });
    expect(mockLocation.replace).toHaveBeenCalledWith(
      "/io/tx1/outcomes?outcome=" + ViewOutcomeEnum.SUCCESS
    );
  });

  it("redirects IO client without transactionId", () => {
    jest.spyOn(Date.prototype, "getTime").mockReturnValue(1234);
    redirectToClient({
      clientId: "IO",
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
    });
    expect(mockLocation.replace).toHaveBeenCalledWith(
      "/io/outcomes?outcome=" + ViewOutcomeEnum.GENERIC_ERROR
    );
  });

  it("redirects CHECKOUT client", () => {
    jest.spyOn(Date.prototype, "getTime").mockReturnValue(5678);
    const transactionId = "testingId";
    redirectToClient({
      clientId: "CHECKOUT",
      outcome: ViewOutcomeEnum.SUCCESS,
      transactionId,
      totalAmount: 100 as AmountEuroCents,
      fees: 15 as AmountEuroCents,
    });
    expect(mockLocation.replace).toHaveBeenCalledWith(
      "/co?t=5678#transactionId=" +
        transactionId +
        "&outcome=" +
        ViewOutcomeEnum.SUCCESS +
        "&totalAmount=100&fees=15"
    );
  });

  it("defaults to CHECKOUT on unknown clientId", () => {
    jest.spyOn(Date.prototype, "getTime").mockReturnValue(9999);
    redirectToClient({
      clientId: "UNKNOWN",
      transactionId: "tx0",
      outcome: ViewOutcomeEnum.TIMEOUT,
    });
    expect(mockLocation.replace).toHaveBeenCalledWith(
      "/co?t=9999#outcome=" + ViewOutcomeEnum.TIMEOUT
    );
  });

  describe("with errorDetails", () => {
    const errorDetails = {
      reason: "OUTCOME_HTTP_ERROR",
      correlationId: "corr-1",
      rptId: "77777777777302012387654312384",
    };
    const serializedDetails =
      "&reason=OUTCOME_HTTP_ERROR&correlationId=corr-1&rptId=77777777777302012387654312384";

    it("appends error details to IO query string (with transactionId)", () => {
      redirectToClient({
        clientId: "IO",
        transactionId: "tx1",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/io/tx1/outcomes?outcome=1" + serializedDetails
      );
    });

    it("appends error details to IO query string (without transactionId)", () => {
      redirectToClient({
        clientId: "IO",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/io/outcomes?outcome=1" + serializedDetails
      );
    });

    it("appends error details to CHECKOUT query string, not to the fragment (without totalAmount)", () => {
      jest.spyOn(Date.prototype, "getTime").mockReturnValue(1111);
      redirectToClient({
        clientId: "CHECKOUT",
        transactionId: "tx2",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/co?t=1111" + serializedDetails + "#transactionId=tx2&outcome=1"
      );
    });

    it("appends error details to CHECKOUT query string, not to the fragment (with totalAmount)", () => {
      jest.spyOn(Date.prototype, "getTime").mockReturnValue(2222);
      redirectToClient({
        clientId: "CHECKOUT",
        transactionId: "tx3",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        totalAmount: 100 as AmountEuroCents,
        fees: 15 as AmountEuroCents,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/co?t=2222" +
          serializedDetails +
          "#transactionId=tx3&outcome=1&totalAmount=100&fees=15"
      );
    });

    it("appends error details to default client query string, not to the fragment", () => {
      jest.spyOn(Date.prototype, "getTime").mockReturnValue(3333);
      redirectToClient({
        clientId: "UNKNOWN",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/co?t=3333" + serializedDetails + "#outcome=1"
      );
    });

    it("adds transactionId to default client query string (not in fragment)", () => {
      jest.spyOn(Date.prototype, "getTime").mockReturnValue(4444);
      redirectToClient({
        clientId: "UNKNOWN",
        transactionId: "tx5",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/co?t=4444" + serializedDetails + "&transactionId=tx5#outcome=1"
      );
    });

    it("does not add transactionId to IO and CHECKOUT query string (already in path/fragment)", () => {
      jest.spyOn(Date.prototype, "getTime").mockReturnValue(5555);
      redirectToClient({
        clientId: "IO",
        transactionId: "tx6",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      redirectToClient({
        clientId: "CHECKOUT",
        transactionId: "tx6",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails,
      });
      expect(mockLocation.replace).toHaveBeenNthCalledWith(
        1,
        "/io/tx6/outcomes?outcome=1" + serializedDetails
      );
      expect(mockLocation.replace).toHaveBeenNthCalledWith(
        2,
        "/co?t=5555" + serializedDetails + "#transactionId=tx6&outcome=1"
      );
    });

    it("skips undefined correlationId/rptId and never duplicates outcome", () => {
      redirectToClient({
        clientId: "IO",
        transactionId: "tx4",
        outcome: ViewOutcomeEnum.GENERIC_ERROR,
        errorDetails: { reason: "MISSING_PARAMS" },
      });
      expect(mockLocation.replace).toHaveBeenCalledWith(
        "/io/tx4/outcomes?outcome=1&reason=MISSING_PARAMS"
      );
    });
  });
});

describe("buildCardDataKoUrl", () => {
  it("builds the KO url with reason, correlationId and rptId", () => {
    expect(
      buildCardDataKoUrl("/done", {
        reason: "SDK_BUILD_ERROR",
        correlationId: "corr-1",
        rptId: "77777777777302012387654312384",
      })
    ).toEqual(
      "/done?outcome=1&reason=SDK_BUILD_ERROR&correlationId=corr-1&rptId=77777777777302012387654312384"
    );
  });

  it("omits optional params when undefined or empty", () => {
    expect(
      buildCardDataKoUrl("/done", {
        reason: "SESSION_HTTP_ERROR",
        correlationId: undefined,
        rptId: "",
      })
    ).toEqual("/done?outcome=1&reason=SESSION_HTTP_ERROR");
  });

  it("encodes param values", () => {
    expect(
      buildCardDataKoUrl("/done", {
        reason: "A B&C",
        correlationId: "x=y",
      })
    ).toEqual("/done?outcome=1&reason=A+B%26C&correlationId=x%3Dy");
  });
});

describe("getRootPath", () => {
  it("should return root path '/' ", () => {
    // reset modules to change parameter value
    jest.resetModules();
    // eslint-disable-next-line functional/immutable-data
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const reloadedUrlUtilities = require("../urlUtilities");
    // and then perform test against the reloaded module with updated parameter value
    expect(reloadedUrlUtilities.getRootPath()).toEqual("/");
  });
});
