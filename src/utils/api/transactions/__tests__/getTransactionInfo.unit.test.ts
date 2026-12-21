import * as E from "fp-ts/Either";
import { MaxRetries } from "@pagopa/ts-commons/lib/tasks";
import {
  ecommerceIOGetTransactionOutcomeInfo,
  ecommerceCHECKOUTGetTransactionOutcomeInfo,
} from "../getTransactionInfo";
import {
  ecommerceIOClientWithFinalStatusDecoderPollingV1,
  ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1,
} from "../../client";
import { ErrorReason } from "../../../../models/errorReason";

jest.mock("../../client", () => ({
  ecommerceIOClientWithFinalStatusDecoderPollingV1: {
    getTransactionOutcomes: jest.fn(),
  },
  ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1: {
    getTransactionOutcomes: jest.fn(),
  },
}));

describe("ecommerceIOGetTransactionInfo", () => {
  const mockResponse = { outcome: 0, isFinalStatus: true };
  const getTransactionOutcomes =
    ecommerceIOClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes as jest.Mock;

  it("returns Right(value) when client returns Right with status 200", async () => {
    getTransactionOutcomes.mockResolvedValue(
      E.right({ status: 200, value: mockResponse })
    );
    const result = await ecommerceIOGetTransactionOutcomeInfo("tx123", "token");
    expect(result).toEqual(E.right(mockResponse));
    expect(getTransactionOutcomes).toHaveBeenCalledWith({
      eCommerceSessionToken: "token",
      transactionId: "tx123",
    });
  });

  it("returns Left(OUTCOME_HTTP_ERROR) when client returns Right with non-200 status", async () => {
    getTransactionOutcomes.mockResolvedValue(
      E.right({ status: 404, value: mockResponse })
    );
    const result = await ecommerceIOGetTransactionOutcomeInfo("tx123", "token");
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_HTTP_ERROR));
  });

  it("returns Left(OUTCOME_DECODE_ERROR) when client returns Left", async () => {
    getTransactionOutcomes.mockResolvedValue(E.left([]));
    const result = await ecommerceIOGetTransactionOutcomeInfo("tx123", "token");
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_DECODE_ERROR));
  });

  it("returns Left(OUTCOME_TIMEOUT_OR_NETWORK) when client throws an error", async () => {
    getTransactionOutcomes.mockRejectedValue(new Error("network error"));
    const result = await ecommerceIOGetTransactionOutcomeInfo("tx123", "token");
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_TIMEOUT_OR_NETWORK));
  });

  it("returns Left(MAX_RETRIES_REACHED) when polling exhausts its retries", async () => {
    getTransactionOutcomes.mockRejectedValue(MaxRetries);
    const result = await ecommerceIOGetTransactionOutcomeInfo("tx123", "token");
    expect(result).toEqual(E.left(ErrorReason.MAX_RETRIES_REACHED));
  });
});

describe("ecommerceCHECKOUTGetTransaction", () => {
  const mockResponse = { outcome: 0, isFinalStatus: true };
  const getTransactionOutcomes =
    ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes as jest.Mock;

  it("returns Right(value) when client returns Right with status 200", async () => {
    getTransactionOutcomes.mockResolvedValue(
      E.right({ status: 200, value: mockResponse })
    );
    const result = await ecommerceCHECKOUTGetTransactionOutcomeInfo(
      "tx456",
      "token"
    );
    expect(result).toEqual(E.right(mockResponse));
    expect(getTransactionOutcomes).toHaveBeenCalledWith({
      bearerAuth: "token",
      transactionId: "tx456",
    });
  });

  it("returns Left(OUTCOME_HTTP_ERROR) when client returns Right with non-200 status", async () => {
    getTransactionOutcomes.mockResolvedValue(
      E.right({ status: 500, value: mockResponse })
    );
    const result = await ecommerceCHECKOUTGetTransactionOutcomeInfo(
      "tx456",
      "token"
    );
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_HTTP_ERROR));
  });

  it("returns Left(OUTCOME_DECODE_ERROR) when client returns Left", async () => {
    getTransactionOutcomes.mockResolvedValue(E.left([]));
    const result = await ecommerceCHECKOUTGetTransactionOutcomeInfo(
      "tx456",
      "token"
    );
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_DECODE_ERROR));
  });

  it("returns Left(OUTCOME_TIMEOUT_OR_NETWORK) when client throws an error", async () => {
    getTransactionOutcomes.mockRejectedValue(new Error("timeout"));
    const result = await ecommerceCHECKOUTGetTransactionOutcomeInfo(
      "tx456",
      "token"
    );
    expect(result).toEqual(E.left(ErrorReason.OUTCOME_TIMEOUT_OR_NETWORK));
  });

  it("returns Left(MAX_RETRIES_REACHED) when polling exhausts its retries", async () => {
    getTransactionOutcomes.mockRejectedValue(MaxRetries);
    const result = await ecommerceCHECKOUTGetTransactionOutcomeInfo(
      "tx456",
      "token"
    );
    expect(result).toEqual(E.left(ErrorReason.MAX_RETRIES_REACHED));
  });
});
