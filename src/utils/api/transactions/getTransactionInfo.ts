import * as E from "fp-ts/Either";
import * as TE from "fp-ts/TaskEither";
import { pipe } from "fp-ts/function";
import { MaxRetries } from "@pagopa/ts-commons/lib/tasks";

import {
  ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1,
  ecommerceIOClientWithFinalStatusDecoderPollingV1,
} from "../client";
import { TransactionOutcomeInfo } from "../../../../generated/definitions/payment-ecommerce-webview-v1/TransactionOutcomeInfo";
import { ErrorReason } from "../../../models/errorReason";

const toOutcomeFetchError = (e: unknown): ErrorReason =>
  e === MaxRetries
    ? ErrorReason.MAX_RETRIES_REACHED
    : ErrorReason.OUTCOME_TIMEOUT_OR_NETWORK;

export const ecommerceIOGetTransactionOutcomeInfo = (
  transactionId: string,
  token: string
): Promise<E.Either<ErrorReason, TransactionOutcomeInfo>> =>
  pipe(
    TE.tryCatch(
      () =>
        ecommerceIOClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes(
          {
            eCommerceSessionToken: token,
            transactionId,
          }
        ),
      toOutcomeFetchError
    ),
    TE.chainEitherKW(E.mapLeft(() => ErrorReason.OUTCOME_DECODE_ERROR)),
    TE.chain((res) =>
      res.status === 200
        ? TE.right(res.value)
        : TE.left(ErrorReason.OUTCOME_HTTP_ERROR)
    )
  )();

export const ecommerceCHECKOUTGetTransactionOutcomeInfo = (
  transactionId: string,
  token: string
): Promise<E.Either<ErrorReason, TransactionOutcomeInfo>> =>
  pipe(
    TE.tryCatch(
      () =>
        ecommerceCHECKOUTClientWithFinalStatusDecoderPollingV1.getTransactionOutcomes(
          {
            bearerAuth: token,
            transactionId,
          }
        ),
      toOutcomeFetchError
    ),
    TE.chainEitherKW(E.mapLeft(() => ErrorReason.OUTCOME_DECODE_ERROR)),
    // eslint-disable-next-line sonarjs/no-identical-functions
    TE.chain((res) =>
      res.status === 200
        ? TE.right(res.value)
        : TE.left(ErrorReason.OUTCOME_HTTP_ERROR)
    )
  )();
