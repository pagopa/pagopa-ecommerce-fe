import * as E from "fp-ts/Either";
import { pipe } from "fp-ts/function";
import React, { useEffect } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { t } from "i18next";
import { pollingConfig } from "../utils/api/client";
import {
  ecommerceIOGetTransactionOutcomeInfo,
  ecommerceCHECKOUTGetTransactionOutcomeInfo,
} from "../utils/api/transactions/getTransactionInfo";
import { ViewOutcomeEnum } from "../utils/api/transactions/types";
import { ErrorReason, getMissingParamsReason } from "../models/errorReason";
import PageContainer from "../components/PageContainer";
import {
  getSessionItem,
  removeSessionItem,
  SessionItems,
} from "../utils/storage/sessionStorage";
import {
  getFragmentsOrSessionStorageValue,
  OutcomeErrorDetails,
  redirectToClient,
} from "../utils/urlUtilities";
import { getConfigOrThrow } from "../utils/config/config";
import { TransactionOutcomeInfo } from "../../generated/definitions/payment-ecommerce-webview-v1/TransactionOutcomeInfo";
import { AmountEuroCents } from "../../generated/definitions/payment-ecommerce-webview-v1/AmountEuroCents";
import { CLIENT_TYPE, ROUTE_FRAGMENT } from "./models/routeModel";

export default function PaymentResponsePage() {
  const { clientId, transactionId, sessionToken } =
    getFragmentsOrSessionStorageValue(
      {
        route: ROUTE_FRAGMENT.SESSION_TOKEN,
        sessionItem: SessionItems.sessionToken,
      },
      { route: ROUTE_FRAGMENT.CLIENT_ID, sessionItem: SessionItems.clientId },
      {
        route: ROUTE_FRAGMENT.TRANSACTION_ID,
        sessionItem: SessionItems.transactionId,
      }
    );

  const [outcomeState, setOutcomeState] =
    React.useState<ViewOutcomeEnum | null>(null);

  const errorDetailsRef = React.useRef<OutcomeErrorDetails | undefined>(
    undefined
  );
  const config = getConfigOrThrow();

  const setErrorDetails = (reason: string) => {
    // eslint-disable-next-line functional/immutable-data
    errorDetailsRef.current = {
      reason,
      correlationId: getSessionItem(SessionItems.correlationId),
      rptId: getSessionItem(SessionItems.rptId),
    };
  };

  const redirectWithError = (reason: string) => {
    setErrorDetails(reason);
    performRedirectToTouchpoint(ViewOutcomeEnum.GENERIC_ERROR);
  };

  const consumeStoredErrorReason = () => {
    const storedReason = getSessionItem(SessionItems.errorReason);
    removeSessionItem(SessionItems.errorReason);
    return storedReason;
  };

  const performRedirectToTouchpoint = (
    newOutcome?: ViewOutcomeEnum,
    totalAmount?: AmountEuroCents,
    fees?: AmountEuroCents
  ) => {
    pollingConfig.counter.reset();
    // if not present new outcome use old one
    const outcome = newOutcome || outcomeState || ViewOutcomeEnum.GENERIC_ERROR;
    redirectToClient({
      transactionId,
      outcome,
      clientId,
      totalAmount,
      fees,
      errorDetails: errorDetailsRef.current,
    });
    // if is new outcome, update state after timeout
    if (newOutcome) {
      setTimeout(
        () => setOutcomeState(outcome),
        config.ECOMMERCE_SHOW_CONTINUE_IO_BTN_DELAY_MILLIS
      );
    }
  };

  const getTransactionOutcome = (token: string) => {
    const manageResp = E.match(redirectWithError, (transactionInfo) => {
      const outcomeInfo = transactionInfo as TransactionOutcomeInfo;
      const outcome = outcomeInfo.outcome.toString() as ViewOutcomeEnum;
      const storedReason = consumeStoredErrorReason();
      if (storedReason && outcome !== ViewOutcomeEnum.SUCCESS) {
        setErrorDetails(storedReason);
      }
      performRedirectToTouchpoint(
        outcome,
        outcomeInfo.totalAmount,
        outcomeInfo.fees
      );
    });

    void (async () => {
      if (clientId === CLIENT_TYPE.IO) {
        return pipe(
          await ecommerceIOGetTransactionOutcomeInfo(transactionId, token),
          manageResp
        );
      }
      if (clientId === CLIENT_TYPE.CHECKOUT) {
        return pipe(
          await ecommerceCHECKOUTGetTransactionOutcomeInfo(
            transactionId,
            token
          ),
          manageResp
        );
      }
      redirectWithError(ErrorReason.UNKNOWN_CLIENT_ID);
    })();
  };

  useEffect(() => {
    const maxRetriesReached =
      pollingConfig.counter.getValue() >= pollingConfig.retries - 1;
    if (maxRetriesReached) {
      return redirectWithError(ErrorReason.MAX_RETRIES_REACHED);
    }
    const missingParamsReason = getMissingParamsReason([
      [sessionToken, ErrorReason.MISSING_SESSION_TOKEN],
      [clientId, ErrorReason.MISSING_CLIENT_ID],
      [transactionId, ErrorReason.MISSING_TRANSACTION_ID],
    ]);
    if (missingParamsReason) {
      return redirectWithError(missingParamsReason);
    }
    getTransactionOutcome(sessionToken);
  }, [clientId, transactionId, sessionToken]);

  return (
    <PageContainer>
      <Box
        sx={{
          position: "fixed",
          width: "100vw",
          height: "100vh",
          display: "flex",
          pb: 20,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress />
        {clientId === CLIENT_TYPE.IO && outcomeState && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "center",
              maxWidth: "400px",
              textAlign: "center",
              p: 3,
              gap: 2,
            }}
          >
            <Typography variant="h5" fontWeight={700}>
              {t("resultPage.justFewMoments")}
            </Typography>
            <Typography variant="body2">
              {t("resultPage.completeOperationMsg")}
            </Typography>
            <Button
              sx={{
                mt: 2,
              }}
              variant="outlined"
              onClick={() => performRedirectToTouchpoint()}
              id="continueToIOBtn"
            >
              {t("resultPage.continueToIO")}
            </Button>
          </Box>
        )}
      </Box>
    </PageContainer>
  );
}
