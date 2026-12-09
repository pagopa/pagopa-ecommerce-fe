import { ErrorReason, getMissingParamsReason } from "../errorReason";

describe("getMissingParamsReason", () => {
  it("returns an empty string when nothing is missing", () => {
    expect(
      getMissingParamsReason([
        ["order", ErrorReason.MISSING_ORDER_ID],
        ["corr", ErrorReason.MISSING_CORRELATION_ID],
      ])
    ).toBe("");
  });

  it("returns the single missing reason", () => {
    expect(
      getMissingParamsReason([
        ["order", ErrorReason.MISSING_ORDER_ID],
        [undefined, ErrorReason.MISSING_CORRELATION_ID],
      ])
    ).toBe(ErrorReason.MISSING_CORRELATION_ID);
  });

  it("joins all missing reasons with a comma, treating null and empty string as missing", () => {
    expect(
      getMissingParamsReason([
        ["", ErrorReason.MISSING_SESSION_TOKEN],
        ["IO", ErrorReason.MISSING_CLIENT_ID],
        [null, ErrorReason.MISSING_TRANSACTION_ID],
      ])
    ).toBe("MISSING_SESSION_TOKEN,MISSING_TRANSACTION_ID");
  });
});
