import * as E from "fp-ts/Either";
import { pipe } from "fp-ts/lib/function";
import * as TE from "fp-ts/TaskEither";
import { ErrorReason } from "../../../models/errorReason";
import { CreateSessionResponse } from "../../../../generated/definitions/payment-ecommerce-webview-v1/CreateSessionResponse";
import { ecommerceIOClientV1 } from "../client";
import { SessionItems } from "../../storage/sessionStorage";

export const npgSessionsFields = async (): Promise<
  E.Either<ErrorReason, CreateSessionResponse>
> =>
  pipe(
    TE.tryCatch(
      () => {
        const sessionToken =
          sessionStorage.getItem(SessionItems.sessionToken) || "";
        const clientId = sessionStorage.getItem(SessionItems.clientId) || "";
        const paymentMethodId =
          sessionStorage.getItem(SessionItems.paymentMethodId) || "";
        return ecommerceIOClientV1.createSessionWebview({
          eCommerceSessionToken: sessionToken,
          "x-client-id": clientId,
          id: paymentMethodId,
        });
      },
      () => ErrorReason.SESSION_TIMEOUT_OR_NETWORK
    ),
    TE.chainEitherKW(E.mapLeft(() => ErrorReason.SESSION_DECODE_ERROR)),
    TE.chainW((res) =>
      res.status === 200
        ? TE.right(res.value)
        : TE.left(ErrorReason.SESSION_HTTP_ERROR)
    )
  )();
