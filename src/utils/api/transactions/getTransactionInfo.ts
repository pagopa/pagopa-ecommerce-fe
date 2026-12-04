import * as E from "fp-ts/Either";
import * as TE from "fp-ts/TaskEither";
import { pipe } from "fp-ts/function";

import {
  ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1,
  ecommerceIOClientWithFinalStatusDecoderPollingV1,
} from "../client";
import { TransactionOutcomeInfo } from "../../../../generated/definitions/payment-ecommerce-webview-v1/TransactionOutcomeInfo";
import { TransactionOutcomeErrorReason } from "./types";

export const ecommerceIOGetTransactionOutcomeInfo = (
  transactionId: string,
  token: string
): Promise<E.Either<TransactionOutcomeErrorReason, TransactionOutcomeInfo>> =>
  pipe(
    TE.tryCatch(
      () =>
        ecommerceIOClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes(
          {
            eCommerceSessionToken: token,
            transactionId,
          }
        ),
      () => TransactionOutcomeErrorReason.OUTCOME_TIMEOUT_OR_NETWORK
    ),
    TE.chainEitherKW(
      E.mapLeft(() => TransactionOutcomeErrorReason.OUTCOME_DECODE_ERROR)
    ),
    TE.chain((res) =>
      res.status === 200
        ? TE.right(res.value)
        : TE.left(TransactionOutcomeErrorReason.OUTCOME_HTTP_ERROR)
    )
  )();

export const ecommerceCHECKOUTGetTransactionOutcomeInfo = (
  transactionId: string,
  token: string
): Promise<E.Either<TransactionOutcomeErrorReason, TransactionOutcomeInfo>> =>
  pipe(
    TE.tryCatch(
      () =>
        ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes(
          {
            bearerAuth: token,
            transactionId,
          }
        ),
      () => TransactionOutcomeErrorReason.OUTCOME_TIMEOUT_OR_NETWORK
    ),
    TE.chainEitherKW(
      E.mapLeft(() => TransactionOutcomeErrorReason.OUTCOME_DECODE_ERROR)
    ),
    // eslint-disable-next-line sonarjs/no-identical-functions
    TE.chain((res) =>
      res.status === 200
        ? TE.right(res.value)
        : TE.left(TransactionOutcomeErrorReason.OUTCOME_HTTP_ERROR)
    )
  )();
